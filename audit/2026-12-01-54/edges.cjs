const { chromium } = require("playwright"),
  assert = require("assert/strict"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  let out = {};
  try {
    let c = await b.newContext(),
      p = await c.newPage();
    await p.goto("http://127.0.0.1:18820/game.html");
    await p.waitForFunction(
      () =>
        window.TableLab && !document.body.classList.contains("assets-pending"),
    );
    await p.keyboard.press("Tab");
    assert.equal(
      await p.evaluate(() =>
        document.activeElement.hasAttribute("data-coach-next"),
      ),
      true,
    );
    async function advance(step) {
      await p.waitForFunction(() => {
        const sel = [
          "[data-coach-next]",
          '[data-hand="fire"]',
          '[data-hand="earth"]',
          "#plus",
          "#craft",
          "[data-listen]",
          ".inspector .panel-actions [data-close]",
          "[data-coach-next]",
          '[data-hand="fire"]',
          '[data-hand="earth"]',
          "#progress-open",
          ".atlas-panel-v2 [data-close]",
          "#collect",
        ][TableLab.snapshot().tutorial.step];
        return (
          !document.body.classList.contains("assets-pending") &&
          document.activeElement.matches(sel)
        );
      });
      await p.keyboard.press("Enter");
      await p.waitForFunction(
        (n) => TableLab.snapshot().tutorial.step === n,
        step,
      );
    }
    for (const st of [1, 2, 3, 4, 5]) await advance(st);
    await p.locator("[data-listen]").waitFor();
    for (const st of [6, 7, 8, 9, 10, 11]) await advance(st);
    await p.locator(".atlas-panel-v2").waitFor();
    await p.reload();
    await p.waitForFunction(
      () =>
        document.querySelector(".atlas-panel-v2") &&
        !document.body.classList.contains("assets-pending"),
    );
    await p.keyboard.press("Escape");
    assert.equal(await p.evaluate(() => TableLab.snapshot().tutorial.step), 12);
    await p.waitForFunction(() => !document.querySelector("#collect").disabled);
    await p.locator("#collect").focus();
    await p.keyboard.press("Enter");
    await p.waitForTimeout(70);
    assert.equal(await p.evaluate(() => TableLab.snapshot().tutorial.step), 14);
    out.keyboardAndAtlasReload = true;
    await c.close();
    // First-frame image failure must offer a working retry even while tutorial is locked.
    c = await b.newContext();
    p = await c.newPage();
    let fail = true;
    await p.route("**/frames/neutral.png", (route) =>
      fail ? route.abort() : route.continue(),
    );
    await p.goto("http://127.0.0.1:18820/game.html", {
      waitUntil: "domcontentloaded",
    });
    await p.locator("#asset-loader button:not([hidden])").waitFor();
    fail = false;
    await p.locator("#asset-loader button").click();
    await p.waitForFunction(
      () => !document.body.classList.contains("assets-pending"),
    );
    out.failedImageRetry = true;
    await p.locator("[data-coach-next]").click();
    await p.locator('[data-hand="fire"]').focus();
    await p.keyboard.press("Enter");
    await p.waitForTimeout(70);
    await p.locator('[data-hand="earth"]').focus();
    await p.keyboard.press("Enter");
    await p.waitForTimeout(70);
    await p.locator("#plus").click();
    await p.locator("#craft").click();
    await p.reload();
    await p.waitForFunction(
      () =>
        window.TableLab?.snapshot().tutorial.step === 5 &&
        !document.body.classList.contains("assets-pending"),
    );
    await p.locator("[data-listen]").waitFor();
    assert.equal(await p.evaluate(() => TableLab.snapshot().stock.lava[0]), 2);
    assert.equal(await p.evaluate(() => TableLab.snapshot().stock.fire[0]), 2);
    out.reloadDuringCreation = true;
    out.decodedAudio = await p.evaluate(() => ArchiveAudio.status());
    await p.locator("[data-listen]").click();
    await p.waitForTimeout(200);
    out.decodedAudio = await p.evaluate(() => ArchiveAudio.status());
    assert.equal(out.decodedAudio.decoded, 4);
    await c.close();
    fs.writeFileSync(
      require("path").join(__dirname, "EDGES.json"),
      JSON.stringify(out, null, 2),
    );
    console.log(out);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
