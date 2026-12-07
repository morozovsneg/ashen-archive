const { chromium } = require("playwright"),
  { AxeBuilder } = require("@axe-core/playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
const E = require("../../next/engine.js"),
  S = require("../../next/storage.js"),
  url = process.env.ASHEN_URL || "http://127.0.0.1:18820/game.html?v=5.4.6";
function fixture() {
  const s = E.create();
  for (const id of Object.keys(E.content.names)) {
    s.seen.add(id);
    s.awake.add(id);
    s.stock[id] = [200, 30, 10, 5];
    s.records[id] = 3;
  }
  s.seen.delete("golem");
  s.awake.delete("golem");
  delete s.records.golem;
  s.stock.golem = [0, 0, 0, 0];
  s.stock.fire = [120, 0, 0, 0];
  s.stock.water = [100, 100, 1476, 50];
  s.worldDone = E.content.world.slice(0, 4).map((x) => x.id);
  s.thirdUnlocked = true;
  s.tutorial = null;
  s.lifeGuideSeen = true;
  s.gold = 1000;
  return s;
}
async function ready(p) {
  await p.waitForFunction(
    () =>
      window.TableLab && !document.body.classList.contains("assets-pending"),
  );
  await p.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
}
async function snap(p) {
  return p.evaluate(() => TableLab.snapshot());
}
async function hold(p, selector) {
  const el = p.locator(selector);
  await el.scrollIntoViewIfNeeded();
  const r = await el.boundingBox();
  await p.mouse.move(r.x + r.width * 0.5, r.y + r.height * 0.4);
  await p.mouse.down();
  await p.waitForTimeout(600);
  await p.mouse.up();
  await p.locator(".card-inspector").waitFor();
}
async function visibleHit(p, sel) {
  await p.locator(sel).scrollIntoViewIfNeeded();
  assert(
    await p.locator(sel).evaluate((e) => {
      const r = e.getBoundingClientRect();
      return e.contains(
        document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
      );
    }),
    sel + " hit target",
  );
}
async function tap(p, selector) {
  await visibleHit(p, selector);
  const b = await p.locator(selector).boundingBox();
  if (p.viewportSize().width < 600)
    await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  else await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
(async () => {
  const browser = await chromium.launch({ channel: "msedge" }),
    checks = [],
    errors = [];
  fs.mkdirSync(__dirname + "/evidence", { recursive: true });
  try {
    for (const [w, h, large] of [
      [1280, 800, false],
      [393, 873, false],
      [360, 780, false],
      [320, 568, true],
      [873, 393, false],
    ]) {
      const c = await browser.newContext({
          viewport: { width: w, height: h },
          isMobile: w < 600,
          hasTouch: true,
          deviceScaleFactor: 2.75,
        }),
        p = await c.newPage();
      await c.addInitScript(
        ({ key, raw }) => {
          if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
        },
        { key: S.key, raw: S.encode(fixture(), {}) },
      );
      p.on("pageerror", (e) => errors.push(String(e)));
      await p.goto(url);
      await ready(p);
      if (large)
        await p.addStyleTag({
          content: ":root{font-size:20px}.promotion-panel{font-size:18px}",
        });
      await p.evaluate(() => {
        window.overlays = 0;
        new MutationObserver(() => {
          if (document.body.classList.contains("assets-pending")) overlays++;
        }).observe(document.body, {
          attributes: true,
          attributeFilter: ["class"],
        });
      });
      await visibleHit(p, '[data-rank=fire][data-q="3"]');
      const empty = await p
        .locator('[data-rank=fire][data-q="3"]')
        .boundingBox();
      await tap(p, '[data-rank=fire][data-q="3"]');
      assert.equal(
        (await snap(p)).q.fire,
        0,
        "empty rank only explains, does not select",
      );
      await p.waitForFunction(
        () => !document.querySelector("#toast").classList.contains("visible"),
      );
      assert.equal(
        await p
          .locator(".stack")
          .first()
          .locator(".rank-switch button")
          .count(),
        4,
      );
      await visibleHit(p, '[data-rank=water][data-q="3"]');
      await tap(p, '[data-rank=water][data-q="3"]');
      assert.equal((await snap(p)).q.water, 3);
      await p.screenshot({ path: __dirname + `/evidence/rank-IV-${w}.png` });
      await hold(p, "[data-hand=fire]");
      await p.locator("[data-promote=fire]").click();
      await p.locator(".promotion-panel").waitFor();
      assert.equal(await p.locator(".promotion-row").count(), 3);
      await p.locator("#promotion-count-0").fill("1.5");
      assert(await p.locator('[data-promotion-submit="0"]').isDisabled());
      assert.equal((await snap(p)).gold, 1000);
      await p.locator('[data-promotion-max="0"]').click();
      assert.equal(await p.locator("#promotion-count-0").inputValue(), "30");
      assert(
        (await p.locator("#promotion-cost-0").innerText()).includes("120"),
      );
      assert(
        (await p.locator("#promotion-cost-0").innerText()).includes(
          "30 золота",
        ),
      );
      await visibleHit(p, '[data-promotion-submit="0"]');
      await p.screenshot({ path: __dirname + `/evidence/promotion-${w}.png` });
      const axe = await new AxeBuilder({ page: p })
        .include(".promotion-panel")
        .analyze();
      assert.deepEqual(
        axe.violations.map((v) => v.id),
        [],
        "promotion accessibility",
      );
      for (let q = 0; q < 3; q++) {
        await p.locator(`[data-promotion-max="${q}"]`).click();
        await tap(p, `[data-promotion-submit="${q}"]`);
        await p.waitForTimeout(80);
        assert(
          await p.locator(".promotion-panel").isVisible(),
          "all tiers remain in same window",
        );
      }
      const done = await snap(p);
      assert.deepEqual(done.stock.fire, [0, 0, 0, 1]);
      assert.equal(done.gold, 934);
      assert.equal(done.xp, 296);
      assert.equal(done.stock.gold[0], 200, "material gold untouched");
      await p.locator("[data-promotion-back]").click();
      await p.locator(".card-inspector").waitFor();
      await p.locator(".card-inspector>.close").click();
      await p.locator("#progress-open").click();
      await p.locator('[data-atlas-leaf="1"]').click();
      await hold(p, "[data-atlas-card=crystal]");
      await p.locator("[data-promote=crystal]").click();
      await p.locator("#promotion-count-0").fill("2");
      await tap(p, '[data-promotion-submit="0"]');
      await p.locator(".promotion-panel>.panel-header [data-close]").click();
      await p.locator(".atlas-panel-v2").waitFor();
      assert.equal(
        await p.locator('[data-atlas-leaf="1"]').getAttribute("aria-pressed"),
        "true",
        "conversion preserves Atlas return",
      );
      await p.locator("[data-atlas-page=life]").click();
      await p.locator("[data-hint=golem]").click();
      await p.locator(".hint-panel").waitFor();
      assert(
        (await p.locator(".hint-panel h2").innerText()).includes(
          "Подсказка к рецепту",
        ),
      );
      assert(
        (await p.locator(".hint-explanation").innerText()).includes(
          "3 подходящие карты",
        ),
      );
      await p.screenshot({ path: __dirname + `/evidence/hint-${w}.png` });
      const inventory = (await snap(p)).stock;
      await p.locator("[data-hint-table]").click();
      assert.equal(await p.locator("#overlay").isVisible(), false);
      assert.deepEqual(
        (await snap(p)).stock,
        inventory,
        "hint navigation does not spend or auto-craft",
      );
      assert.equal(await p.evaluate(() => overlays), 0);
      await p.reload();
      await ready(p);
      assert.deepEqual((await snap(p)).stock.fire, [0, 0, 0, 1]);
      assert.equal((await snap(p)).gold, 932);
      assert(await p.locator("#asset-loader").isHidden());
      checks.push({
        viewport: [w, h],
        largeText: large,
        rankIVHit: true,
        nativeTouchTap: w < 600,
        emptyRankExplained: true,
        batchAcrossThreeTiers: true,
        exactCosts: true,
        materialGoldPreserved: true,
        atlasReturn: true,
        explicitHint: true,
        reload: true,
        axe: 0,
      });
      await c.close();
    }
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      __dirname + (process.env.ASHEN_URL ? "/LIVE_UI.json" : "/UI.json"),
      JSON.stringify({ url, checks, errors }, null, 2),
    );
    console.log({ viewports: checks.length, errors });
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
