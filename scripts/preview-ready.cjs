const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http"),
  crypto = require("node:crypto");
const { build, validateArt, readGlobal } = require("./build-preview.cjs");
const prefix = "/patch-preview/";

function validateBundle(output, info) {
  const cat = readGlobal("design/table-lab/catalog.js", "LabCatalog"),
    art = readGlobal("design/table-lab/art-manifest.js", "LabArt");
  for (const fire of [null, "../../assets/../missing.webp", "../../package.json"])
    assert.throws(() => validateArt({ ...art, cards: { ...art.cards, fire } }, cat));
  assert.throws(() => validateArt({ ...art, cards: {} }, cat));
  const files = info.sourceFiles.map((item) => item.file);
  assert.deepEqual(files.filter((file) => file.endsWith(".html")), ["game.html", "index.html"]);
  assert(!files.some((file) => file.startsWith("v2/")));
  for (const {file, bytes, sha256} of info.sourceFiles) {
    const data = fs.readFileSync(path.join(output, file));
    assert.equal(data.length, bytes, file);
    assert.equal(crypto.createHash("sha256").update(data).digest("hex"), sha256, file);
  }
  return files;
}

function serveBundle(output, prefix = "/patch-preview/") {
  const types = {
    ".js": "text/javascript",
    ".html": "text/html",
    ".css": "text/css",
    ".png": "image/png",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".ttf": "font/ttf",
    ".woff2": "font/woff2",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
  };
  return http.createServer((req, res) => {
    const route = decodeURIComponent(req.url.split("?")[0]);
    const target = path.resolve(output, route.slice(prefix.length) || "index.html");
    if (!route.startsWith(prefix) || !target.startsWith(output + path.sep) ||
        !fs.existsSync(target) || !fs.statSync(target).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.setHeader("Content-Type", types[path.extname(target)] || "application/octet-stream");
    res.end(fs.readFileSync(target));
  });
}

module.exports={serveBundle,validateBundle};
if(require.main===module) (async () => {
  const { output, info } = build();
  const files = validateBundle(output, info);
  const server = serveBundle(output);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + server.address().port + prefix;
  let browser;
  const errors = [];
  try {
    browser = await chromium.launch({ channel: process.env.CHANNEL || "msedge" });
    const p = await browser.newPage({
      viewport: { width: 1280, height: 900 }, reducedMotion: "reduce",
    });
    p.setDefaultTimeout(7500);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url() + ":" + r.status());
    });
    p.on("requestfailed", (r) => {
      if (r.failure()?.errorText !== "net::ERR_ABORTED")
        errors.push(r.url() + ":" + r.failure()?.errorText);
    });
    const snap = () => p.evaluate(() => TableLab.snapshot());
    const ready = async () => {
      await p.waitForFunction(() => !!window.TableLab);
      await p.waitForSelector("body:not(.assets-pending)");
      assert.equal(await p.locator("#save-notice").isVisible(), false);
      assert.equal(await p.locator("dialog[open]").count(), 0);
    };
    const craft = async () => {
      await ready();
      for (const id of ["fire", "earth"]) await p.click("[data-hand=" + id + "]");
      await p.click("#craft");
      await p.waitForSelector(".inspector");
      assert.equal((await snap()).stock.lava[0], 1);
      await p.click(".inspector .close");
    };

    await p.goto(base);
    await p.click('button[data-slot="center"]');
    await p.waitForSelector(".card.flipped");
    await p.click(".practice");
    await p.waitForURL(base + info.practice + "&build=" + info.version);
    await craft();
    assert.equal(await p.evaluate(() => localStorage.getItem("ashen-archive.next.v1")), null);

    await p.goto(base);
    await p.click(".play");
    await p.waitForURL(base + info.game + "?build=" + info.version);
    await craft();
    await p.locator('[data-hand="water"]').focus();
    await p.keyboard.press("Shift+Enter");
    await p.click('[data-key-place][data-index="0"]');
    if (await p.locator("[data-collect-replace]").count()) await p.click("[data-collect-replace]");
    assert.equal((await snap()).sources[0].id, "water");
    await p.click("#nav-atlas");
    await p.waitForSelector(".d-shelf .b-spread");
    await p.click('[data-desk="book:index"]');
    await p.click('[data-desk="book:chapter:0"]');
    await p.click('[data-desk="nextPage"]');
    await p.click(".d-shelf .close");
    await p.click("#nav-world");
    await p.locator(".w-world img").first().evaluate((im) => im.decode());
    assert.equal(await p.locator(".w-path button").count(), 12);
    await p.click(".w-world .close");

    await p.click("#nav-table");
    await p.click("[data-veil=start]");
    await p.click('[data-veil="aim:0"]');
    await p.click("[data-veil=play]");
    const saved = await snap();
    assert.equal(saved.veil.run.turn, 1);
    await p.reload();
    await ready();
    const restored = await snap();
    assert.equal(restored.stock.fire[0], saved.stock.fire[0]);
    assert.equal(restored.veil.run.turn, saved.veil.run.turn);
    assert.equal(restored.sources[0].id, "water");

    // Exercise late-game assets even when the smoke test only reached the first guardian.
    const images = files.filter((file) => /\.(webp|png|jpe?g)$/i.test(file));
    await p.evaluate(async (urls) => {
      for (const url of urls) {
        const img = new Image();
        img.src = url;
        await img.decode().catch(() => { throw Error("Image failed to decode: " + url); });
      }
    }, images);
    assert.deepEqual(errors, []);
    console.log("PASS build integrity, subdirectory hosting, home, practice, crafting, keyboard forge, book, map, battle, save/reload,", images.length, "images decoded");
  } catch (e) {
    if (errors.length) console.error(errors);
    throw e;
  } finally {
    await browser?.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
