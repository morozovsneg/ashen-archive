const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http");
const { onboard, ready } = require("../audit/2026-12-07-ranks/flow-check.cjs");
const { build, validateArt, readGlobal } = require("./build-preview.cjs");
(async () => {
  const { output, info } = build();
  const cat = readGlobal("design/table-lab/catalog.js", "LabCatalog"),
    art = readGlobal("design/table-lab/art-manifest.js", "LabArt");
  assert.throws(() =>
    validateArt(
      { ...art, cards: { ...art.cards, fire: "../../assets/../missing.webp" } },
      cat,
    ),
  );
  assert.throws(() =>
    validateArt(
      { ...art, cards: { ...art.cards, fire: "../../package.json" } },
      cat,
    ),
  );
  const server = http.createServer((req, res) => {
    const route = decodeURIComponent(req.url.split("?")[0]);
    if (!route.startsWith("/patch-preview/")) {
      res.writeHead(404).end();
      return;
    }
    let target = path.resolve(
      output,
      route.slice("/patch-preview/".length) || "index.html",
    );
    if (
      !target.startsWith(output + path.sep) ||
      !fs.existsSync(target) ||
      !fs.statSync(target).isFile()
    ) {
      res.writeHead(404).end();
      return;
    }
    const type = {
      ".js": "text/javascript",
      ".html": "text/html",
      ".css": "text/css",
      ".png": "image/png",
      ".webp": "image/webp",
      ".ttf": "font/ttf",
      ".mp3": "audio/mpeg",
    }[path.extname(target)];
    res.setHeader("Content-Type", type || "application/octet-stream");
    res.end(fs.readFileSync(target));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ channel: process.env.CHANNEL || "msedge" }),
    p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url() + ":" + r.status());
  });
  try {
    await p.goto(
      `http://127.0.0.1:${server.address().port}/patch-preview/design/table-lab/index.html`,
    );
    await p.waitForFunction(() => !!window.TableLab);
    await p.locator("#collect").click();
    for (const id of ["fire", "earth"])
      await p.locator(`[data-hand="${id}"]`).dblclick({ delay: 80 });
    await p.locator("#craft").click();
    await p.locator(".inspector").waitFor();
    await p.locator(".inspector .panel-actions [data-close]").click();
    await p.locator('[data-hand="water"]').focus();
    await p.keyboard.press("Shift+Enter");
    await p.locator('[data-key-place][data-index="0"]').click();
    if (await p.locator("[data-collect-replace]").count())
      await p.locator("[data-collect-replace]").click();
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().sources[0].id),
      "water",
    );
    await p.locator("#settings-open").click();
    await p.locator(".tester-controls summary").click();
    await p.locator("[data-rich]").click();
    await p.locator("#nav-atlas").click();
    await p.locator('[data-atlas-page="life"]').click();
    await p
      .locator(".atlas-entry img")
      .evaluateAll((imgs) => Promise.all(imgs.map((im) => im.decode())));
    await p.locator(".close").click();
    await p.locator("#nav-world").click();
    await p.locator(".site-hero").evaluate((im) => im.decode());
    await p.goto(`http://127.0.0.1:${server.address().port}/patch-preview/`);
    await p.locator('.grid [data-a="choose:fire"]').click();
    await p.locator('.grid [data-a="choose:earth"]').click();
    await p.locator('.ritual [data-a="play"]').click();
    await p.reload();
    await p.getByRole("heading", { name: "Немой мост" }).waitFor();
    await p.locator('footer a[href="legacy.html"]').click();
    await p.locator("#main-play").click();
    await p.waitForFunction(() => !!window.TableLab);
    await ready(p);
    await onboard(p);
    const savedFire = await p.evaluate(() => TableLab.snapshot().stock.fire[0]);
    await p.reload();
    await p.waitForFunction(() => !!window.TableLab);
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().stock.fire[0]),
      savedFire,
    );
    assert.equal(await p.locator("#save-notice").isVisible(), false);
    assert.deepEqual(errors, []);
    assert.equal(
      await p.evaluate(
        () => document.querySelector(".source img").naturalWidth > 0,
      ),
      true,
    );
    const report = {
      hash: info.hash,
      files: info.sourceFiles.length,
      passed: [
        "asset IDs/path validation",
        "missing asset fails closed",
        "subdirectory hosting",
        "craft/discovery",
        "keyboard forge placement",
        "Life artwork decode",
        "world artwork decode",
        "no JS or HTTP errors",
        "v2 → first site → reload → legacy homepage → legacy game → save/reload",
      ],
      productionReady: false,
    };
    fs.mkdirSync(path.resolve(__dirname, "../audit/v2"), {
      recursive: true,
    });
    fs.writeFileSync(
      path.resolve(__dirname, "../audit/v2/build.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
    console.log(report);
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
