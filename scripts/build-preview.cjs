const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm"),
  crypto = require("node:crypto");
const root = path.resolve(__dirname, "..");
const lab = "design/table-lab";
function readGlobal(file, name) {
  const c = {};
  c.window = c;
  vm.runInNewContext(
    fs.readFileSync(path.join(root, "next/narrative.js"), "utf8"),
    c,
    { timeout: 1000 },
  );
  if (file.endsWith("catalog.js"))
    vm.runInNewContext(
      fs.readFileSync(path.join(root, "next/content.js"), "utf8"),
      c,
      { timeout: 1000 },
    );
  vm.runInNewContext(fs.readFileSync(path.join(root, file), "utf8"), c, {
    timeout: 1000,
  });
  return c.window[name];
}
function validateArt(art, catalog) {
  if (![1, 2].includes(art.version))
    throw Error("Unsupported art manifest version");
  const ids = Object.keys(catalog.names),
    files = [];
  if (Object.keys(art.cards).length !== ids.length)
    throw Error("Art IDs must match catalog");
  for (const id of ids) {
    const entry = art.cards[id];
    const input =
      typeof entry === "object" && entry !== null ? entry.sheet : entry;
    if (typeof entry === "object" && entry !== null) {
      if (
        !Array.isArray(entry.size) ||
        entry.size.length !== 2 ||
        entry.size.some((v) => !Number.isFinite(v) || v <= 0) ||
        !Array.isArray(entry.rect) ||
        entry.rect.length !== 4 ||
        entry.rect.some((v) => !Number.isFinite(v)) ||
        entry.rect[0] < 0 ||
        entry.rect[1] < 0 ||
        entry.rect[2] <= 0 ||
        entry.rect[3] <= 0 ||
        entry.rect[0] + entry.rect[2] > entry.size[0] + 0.01 ||
        entry.rect[1] + entry.rect[3] > entry.size[1] + 0.01
      )
        throw Error(`Invalid art crop: ${id}`);
      if (
        !entry.camera ||
        ![
          entry.camera.zoom,
          entry.camera.x,
          entry.camera.y,
          entry.camera.brightness,
        ].every(Number.isFinite) ||
        entry.camera.zoom < 1 ||
        entry.camera.zoom > 2
      )
        throw Error(`Invalid art camera: ${id}`);
    }
    if (typeof input !== "string") throw Error(`Missing art: ${id}`);
    const p = path.resolve(root, lab, input),
      base = path.resolve(root, "assets");
    if (
      !p.startsWith(base + path.sep) ||
      !fs.existsSync(p) ||
      !/^\.(webp|png|jpe?g)$/i.test(path.extname(p))
    )
      throw Error(`Invalid or missing local art: ${id}`);
    files.push(path.relative(root, p).replaceAll("\\", "/"));
  }
  return files;
}
function build() {
  const catalog = readGlobal(lab + "/catalog.js", "LabCatalog"),
    art = readGlobal(lab + "/art-manifest.js", "LabArt");
  // Keep the two deployed entry points as the dependency roots. E4's data
  // reader is still needed for migration, but no older UI is distributed.
  const files = new Set([
    "index.html",
    "game.html",
    ".nojekyll",
    "ASSET_SOURCES.txt",
    "THIRD_PARTY_NOTICES.txt",
    ...["Cormorant-Garamond", "Cormorant-SC", "Golos-Text", "PT-Root-UI"]
      .map((font) => "assets/fonts/" + font + "-OFL.txt"),
    "assets/audio/forest.mp3",
    ...["stone", "bronze", "silver", "gold"].map((tone) => "assets/audio/card-" + tone + ".wav"),
    // The play surface and the Veil use the compact first encounter pair.
    ...validateArt(art, catalog).filter(f=>!["assets/art/lava.webp","assets/art/golem.webp"].includes(f)),
  ]);
  const relative = (p) => path.relative(root, p).replaceAll("\\", "/");
  function include(source, ref) {
    if (ref.startsWith("#") || ref.startsWith("data:")) return;
    const link = ref.split(/[?#]/)[0];
    const resolved = path.resolve(root, path.dirname(source), link);
    if (!resolved.startsWith(root + path.sep) || !fs.existsSync(resolved) ||
        !fs.statSync(resolved).isFile() ||
        !fs.realpathSync(resolved).startsWith(fs.realpathSync(root) + path.sep)) {
      throw Error("Invalid or missing dependency in " + source + ": " + link);
    }
    const file = relative(resolved);
    if (file.endsWith(".html") && !["index.html", "game.html"].includes(file))
      throw Error("Unexpected entry point: " + file);
    files.add(file);
  }
  for (const asset of ["lava.webp","golem.webp"])include(lab+"/table.js",asset);
  for (const page of ["index.html", "game.html"]) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    for (const m of html.matchAll(/<(?:link|script|img|a|source|audio)\b[^>]*?\s(?:href|src)=["']([^"']+)["']/gi))
      include(page, m[1]);
  }
  for (const file of files) {
    if (!file.endsWith(".css")) continue;
    const css = fs.readFileSync(path.join(root, file), "utf8");
    for (const m of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g))
      include(file, m[1]);
  }
  for (const asset of ["trade.css", "world.js", "world.css", "vellum.webp", "showcase.webp",
      "cloister.webp", "autumn.css", "rim.webp", "lava.webp", "golem.webp", "verso.webp", "spring.webp", "story.js", "folio.js", "folio.css", "veil.js", "veil.css", "table.js"])
    if (!files.has(lab + "/" + asset))
      throw Error("Required release dependency not referenced: " + asset);
  const entries = [...files].sort().map((file) => {
    const data = fs.readFileSync(path.join(root, file));
    return {
      file,
      bytes: data.length,
      sha256: crypto.createHash("sha256").update(data).digest("hex"),
    };
  });
  const hash = crypto
    .createHash("sha256")
    .update(JSON.stringify(entries))
    .digest("hex")
    .slice(0, 12);
  const output = path.join(root, "build", "preview-" + hash);
  fs.mkdirSync(output, { recursive: true });
  for (const e of entries) {
    const dest = path.join(output, e.file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(root, e.file), dest);
  }
  const info = {
    kind: "public-site-and-game",
    version: require("../package.json").version,
    hash,
    entry: "index.html",
    game: "game.html",
    practice: "game.html?learn=1",
    persistentSave: true,
    totalBytes: entries.reduce((n, e) => n + e.bytes, 0),
    artIDs: Object.keys(catalog.names),
    sourceFiles: entries,
  };
  fs.writeFileSync(
    path.join(output, "build-info.json"),
    JSON.stringify(info, null, 2) + "\n",
  );
  console.log(
    JSON.stringify(
      {
        output,
        hash,
        files: entries.length,
        bytes: info.totalBytes,
      },
      null,
      2,
    ),
  );
  return { output, info };
}
module.exports = { build, validateArt, readGlobal };
if (require.main === module) build();
