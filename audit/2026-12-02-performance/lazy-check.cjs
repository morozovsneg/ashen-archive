const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const E = require("../../next/engine.js"),
  S = require("../../next/storage.js");
const url = process.env.ASHEN_URL || "http://127.0.0.1:18820/game.html?v=5.4.4",
  dir = __dirname;
async function ready(p) {
  await p.waitForFunction(
    () =>
      window.TableLab && !document.body.classList.contains("assets-pending"),
    null,
    { timeout: 60000 },
  );
  await p.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
}
function fixture() {
  const s = E.create();
  for (const id of Object.keys(E.content.names)) {
    s.seen.add(id);
    s.awake.add(id);
    s.stock[id] = [200, 30, 10, 5];
    s.records[id] = 3;
  }
  s.worldDone = E.content.world.map((p) => p.id);
  s.thirdUnlocked = true;
  s.lifeGuideSeen = true;
  s.tutorial = null;
  s.sources = [
    { id: "fire", q: 0, bank: 2, progress: 0 },
    { id: "earth", q: 0, bank: 2, progress: 0 },
  ];
  return s;
}
async function artVisible(p, selector) {
  await p.waitForFunction((sel) => {
    const el = document.querySelector(sel);
    if (!el) return false;
    return [...el.querySelectorAll(".art img,.art image")].every((n) =>
      n instanceof HTMLImageElement
        ? n.complete && n.naturalWidth > 0
        : !!n.getAttribute("href"),
    );
  }, selector);
}
(async () => {
  const browser = await chromium.launch({ channel: "msedge" }),
    checks = [],
    errors = [];
  try {
    for (const [w, h] of [
      [1280, 800],
      [390, 844],
    ]) {
      const c = await browser.newContext({ viewport: { width: w, height: h } }),
        p = await c.newPage(),
        requested = [];
      p.on("pageerror", (e) => errors.push(String(e)));
      p.on("request", (r) => requested.push(r.url()));
      p.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.status() + " " + r.url());
      });
      await c.addInitScript(
        ({ key, raw }) => {
          if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
        },
        { key: S.key, raw: S.encode(fixture(), {}) },
      );
      await p.goto(url);
      await ready(p);
      assert(
        !requested.some((u) => u.includes("/chapter-one/")),
        "offscreen new sheets not requested at startup",
      );
      await artVisible(p, "[data-hand=fire]");
      const rail = p.locator("#hand-rail");
      for (const ratio of [0.25, 0.5, 0.75, 1, 0]) {
        await rail.evaluate(
          (e, r) => (e.scrollLeft = (e.scrollWidth - e.clientWidth) * r),
          ratio,
        );
        await p.waitForTimeout(150);
        await ready(p);
      }
      await rail.evaluate((e) => (e.scrollLeft = 0));
      await p.locator("[data-hand=fire]").scrollIntoViewIfNeeded();
      const card = await p.locator("[data-hand=fire]").boundingBox();
      await p.mouse.move(card.x + card.width / 2, card.y + card.height / 2);
      await p.mouse.down();
      await p.waitForTimeout(600);
      await p.mouse.up();
      await p.locator(".inspector").waitFor();
      await ready(p);
      const stage = p.locator(".inspect-stage"),
        r = await stage.boundingBox(),
        before = await p.locator(".rotor").getAttribute("style");
      await p.mouse.move(r.x + r.width * 0.5, r.y + r.height * 0.5);
      await p.mouse.down();
      await p.mouse.move(r.x + r.width * 0.7, r.y + r.height * 0.6, {
        steps: 10,
      });
      await p.mouse.up();
      await p.waitForTimeout(700);
      assert.notEqual(
        await p.locator(".rotor").getAttribute("style"),
        before,
        "rotation still works",
      );
      await p.evaluate(() => {
        window.rotorWrites = 0;
        window.rotorObserver = new MutationObserver(
          (a) => (rotorWrites += a.length),
        );
        rotorObserver.observe(document.querySelector(".rotor"), {
          attributes: true,
        });
      });
      await p.waitForTimeout(600);
      assert.equal(
        await p.evaluate(() => rotorWrites),
        0,
        "settled rotor has no repeated style writes",
      );
      const banks = await p.evaluate(() =>
        TableLab.snapshot().sources.map((s) => s.bank),
      );
      await p.waitForTimeout(5100);
      const produced = await p.evaluate(() =>
        TableLab.snapshot().sources.map((s) => s.bank),
      );
      assert(
        produced.every((n, i) => n > banks[i]),
        "production continues behind inspector",
      );
      await p.locator(".inspector>.close").click();
      await ready(p);
      for (let i = 0; i < 2; i++)
        assert.equal(
          +(await p.locator(`[data-bank="${i}"]`).innerText()),
          produced[i],
        );
      await p.locator("#progress-open").click();
      await ready(p);
      await p.locator('[data-atlas-leaf="1"]').click();
      await ready(p);
      const crystal = p.locator("[data-atlas-card=crystal]");
      await crystal.scrollIntoViewIfNeeded();
      await ready(p);
      await artVisible(p, "[data-atlas-card=crystal]");
      assert((await crystal.locator("image[href]").count()) > 0);
      await p.screenshot({ path: dir + `/evidence/new-art-${w}.png` });
      const a = await crystal.boundingBox();
      await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await p.mouse.down();
      await p.waitForTimeout(600);
      await p.mouse.up();
      await p.locator(".inspector").waitFor();
      await ready(p);
      await p.setViewportSize({ width: w, height: h - 50 });
      await p.waitForTimeout(200);
      assert(await stage.isVisible());
      await p.locator(".inspector>.close").click();
      await p.locator(".atlas-panel-v2").waitFor();
      await ready(p);
      await p.locator(".atlas-panel-v2 [data-close]").click();
      await ready(p);
      await p.reload();
      await ready(p);
      assert.equal(
        (await p.evaluate(() => TableLab.snapshot())).seen.length,
        55,
      );
      checks.push({
        viewport: [w, h],
        offscreenDeferred: true,
        scrollBothWays: true,
        rotation: true,
        noIdleRotorWrites: true,
        productionBehindModal: true,
        svgArtwork: true,
        resize: true,
        atlasReturn: true,
        reload: true,
      });
      await c.close();
    }
    const c = await browser.newContext(),
      p = await c.newPage();
    let blocked = false;
    await p.route("**/art/fire.webp", (r) => {
      if (!blocked) {
        blocked = true;
        return r.abort();
      }
      return r.continue();
    });
    await p.goto(url);
    await p.locator("#asset-loader button:not([hidden])").waitFor();
    assert(await p.locator("#asset-loader").isVisible());
    await p.locator("#asset-loader button").click();
    await ready(p);
    await artVisible(p, "[data-hand=fire]");
    assert.equal((await p.evaluate(() => TableLab.snapshot())).seen.length, 4);
    await c.close();
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      dir + (process.env.ASHEN_URL ? "/LIVE_UI.json" : "/LAZY_UI.json"),
      JSON.stringify({ url, checks, retryAfterFailure: true, errors }, null, 2),
    );
    console.log({ viewports: checks.length, retryAfterFailure: true, errors });
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
