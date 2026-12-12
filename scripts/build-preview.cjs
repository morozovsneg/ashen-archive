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
    if (input === null && catalog.newIDs?.includes(id)) continue;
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
  const files = new Set([
    lab + "/index.html",
    lab + "/table.css",
    lab + "/release.css",
    lab + "/polish.css",
    lab + "/catalog.js",
    lab + "/art-manifest.js",
    lab + "/table.js",
    "ui/kit.js",
    "ui/audio.js",
    "ui/assets.js",
    lab + "/atlas54.css",
    "next/content.js",
    "next/narrative.js",
    "next/engine.js",
    "next/storage.js",
    "next/legacy.js",
    "index.html",
    "legacy.html",
    "v2/ui.js",
    "v2/game.js",
    "v2/style.css",
    "ASSET_SOURCES.txt",
    "THIRD_PARTY_NOTICES.txt",
    "assets/fonts/Cormorant-Garamond-OFL.txt",
    "assets/fonts/Cormorant-SC-OFL.txt",
    "assets/fonts/Golos-Text-OFL.txt",
    "assets/fonts/IBM-Plex-Mono-OFL.txt",
    "assets/fonts/JetBrains-Mono-OFL.txt",
    "assets/fonts/PT-Root-UI-OFL.txt",
    "assets/fonts/Russo-One-OFL.txt",
    "assets/fonts/Unbounded-OFL.txt",
    "game.html",
    "legacy-game.html",
    "website.css",
    "website.js",
    "content.js",
    "engine.js",
    "storage.js",
    "client.js",
    "client.css",
    "ui/theme.css",
    "assets/frames/neutral.png",
    "assets/audio/forest.mp3",
    ...validateArt(art, catalog),
    ...Object.keys(catalog.names)
      .filter((id) => !catalog.newIDs.includes(id))
      .map((id) => "assets/art/" + id + ".webp"),
  ]);
  for (const style of ["table.css", "release.css", "polish.css"]) {
    const css = fs.readFileSync(path.join(root, lab, style), "utf8");
    for (const m of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
      if (m[1].startsWith("data:")) continue;
      const p = path.resolve(root, lab, m[1]);
      if (!p.startsWith(root + path.sep))
        throw Error("Asset outside repository");
      files.add(path.relative(root, p).replaceAll("\\", "/"));
    }
  }
  function assetsIn(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) assetsIn(abs);
      else if (
        /\.(png|webp|jpe?g|svg|mp3|wav|ogg|ttf|woff2?)$/i.test(entry.name)
      )
        files.add(path.relative(root, abs).replaceAll("\\", "/"));
    }
  }
  assetsIn(path.join(root, "assets"));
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
  const html = path.join(output, lab, "index.html");
  fs.writeFileSync(
    html,
    fs.readFileSync(html, "utf8").replaceAll(/build=[\w.]+/g, "build=" + hash),
  );
  const info = {
    kind: "public-site-and-game",
    version: "2.0.0",
    hash,
    entry: "index.html",
    game: "index.html",
    legacy: "game.html",
    persistentSave: true,
    productionReady: false,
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
        productionReady: false,
      },
      null,
      2,
    ),
  );
  return { output, info };
}
module.exports = { build, validateArt, readGlobal };
if (require.main === module) build();
