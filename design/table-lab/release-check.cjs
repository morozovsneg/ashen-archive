const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path");
const base = "http://127.0.0.1:18820/design/table-lab/index.html?v=4",
  dir = path.join(__dirname, "evidence");
fs.mkdirSync(dir, { recursive: true });
const results = [],
  errors = [];
async function test(name, f) {
  try {
    await f();
    results.push({ name, status: "pass" });
  } catch (e) {
    results.push({ name, status: "fail", error: e.message });
  }
  console.log(JSON.stringify(results.at(-1)));
}
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  async function setup(w = 1108, h = 1253, touch = false) {
    const c = await browser.newContext({
        viewport: { width: w, height: h },
        isMobile: touch,
        hasTouch: touch,
      }),
      p = await c.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(base);
    await p.waitForFunction(() => window.TableLab);
    await p.evaluate(() => document.fonts.ready);
    return { p, c };
  }
  async function rich(p) {
    await p.locator("#settings-open").click();
    await p.locator(".tester-controls summary").click();
    await p.locator("[data-rich]").click();
  }
  async function drag(p, from, to) {
    await p.locator(from).scrollIntoViewIfNeeded();
    const a = await p.locator(from).boundingBox(),
      b = await p.locator(to).boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await p.mouse.down();
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 18 });
    await p.mouse.up();
  }
  for (const [w, h] of [
    [1509, 1253],
    [1108, 1253],
    [963, 1253],
    [845, 1253],
    [605, 1253],
    [1718, 1253],
    [1307, 1253],
    [320, 568],
    [390, 706],
  ])
    await test(`annotated viewport ${w}x${h}`, async () => {
      const { p, c } = await setup(w, h);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      const ranks = await p
        .locator(".source .rank-mark,.hand-rail .rank-mark")
        .evaluateAll((es) =>
          es.map((e) => ({ w: e.offsetWidth, h: e.offsetHeight })),
        );
      for (const r of ranks)
        assert(Math.abs(r.w - r.h) <= 1, JSON.stringify(r));
      assert.equal(await p.locator("#scroll-lane").innerText(), "");
      assert.equal(
        await p.locator("#goal").evaluate((e) => getComputedStyle(e).clipPath),
        "inset(50%)",
      );
      const nav = await p.locator(".navigation").boundingBox();
      assert(
        w >= 1000 ? nav.width < 100 : nav.height < 100,
        JSON.stringify(nav),
      );
      assert(await p.locator("#settings-open .icon").count());
      await p.screenshot({ path: path.join(dir, `release-table-${w}.png`) });
      await c.close();
    });
  await test("atlas sets4/6/6, arc progress, once-only hint coach and Life page", async () => {
    const { p, c } = await setup();
    await p.locator("#nav-atlas").click();
    assert.deepEqual(
      await p
        .locator(".album-set")
        .evaluateAll((es) =>
          es.map((e) => e.querySelectorAll(".atlas-entry").length),
        ),
      [4, 6, 6],
    );
    assert.equal(await p.locator(".set-progress .arc-progress").count(), 3);
    assert.equal(await p.locator(".atlas-coach").count(), 1);
    await p.locator("[data-dismiss-coach]").click();
    await p.keyboard.press("Escape");
    await p.locator("#nav-atlas").click();
    assert.equal(await p.locator(".atlas-coach").count(), 0);
    await p.locator('[data-atlas-page="life"]').click();
    assert.equal(await p.locator(".atlas-entry").count(), 9);
    await p.screenshot({ path: path.join(dir, "release-life-locked.png") });
    await c.close();
  });
  await test("listen and return share primary emphasis, printed shape matches all layers", async () => {
    const { p, c } = await setup(1509, 1253);
    await p.locator('[data-hand="fire"]').click();
    await p.locator('[data-hand="earth"]').click();
    await p.locator("#craft").click();
    await p.waitForTimeout(1400);
    assert(await p.locator("[data-listen].primary").count());
    assert(await p.locator(".inspector .primary[data-close]").count());
    const shapes = await p
      .locator(".front,.face.back,.edge")
      .evaluateAll((es) =>
        es.map((e) => ({
          w: e.offsetWidth,
          h: e.offsetHeight,
          r: getComputedStyle(e).borderRadius,
        })),
      );
    assert(
      shapes.every(
        (e) =>
          Math.abs(e.w - shapes[0].w) < 1 && Math.abs(e.h - shapes[0].h) < 1,
      ),
      JSON.stringify(shapes),
    );
    await p.locator(".inspect-stage").focus();
    for (let i = 0; i < 7; i++) {
      await p.keyboard.press("ArrowRight");
      if (i < 3) await p.keyboard.press("ArrowUp");
      await p.waitForTimeout(300);
      const within = await p.locator(".front").evaluate((e) => {
        const r = e.getBoundingClientRect(),
          p = e.closest(".panel").getBoundingClientRect();
        return (
          r.left >= p.left &&
          r.right <= p.right &&
          r.top >= p.top &&
          r.bottom <= p.bottom
        );
      });
      assert(within, "Rotated front outside inspector");
    }
    await p.screenshot({
      path: path.join(dir, "release-inspection-tilted.png"),
    });
    await c.close();
  });
  await test("low stock uses amber/red background halos, counts stay white", async () => {
    const { p, c } = await setup();
    await p.locator("#settings-open").click();
    await p.locator(".tester-controls summary").click();
    await p.locator("[data-debug-low]").click();
    for (const id of ["fire", "earth"]) {
      const style = await p
        .locator(`[data-hand="${id}"]`)
        .evaluate((e) => ({
          bg: getComputedStyle(e.parentElement.querySelector(".stock-aura"))
            .backgroundImage,
          display: getComputedStyle(
            e.parentElement.querySelector(".stock-aura"),
          ).display,
          count: getComputedStyle(e.parentElement.querySelector(".quantity"))
            .color,
        }));
      assert.notEqual(style.display, "none");
      assert.match(style.bg, /gradient/);
      assert.equal(style.count, "rgb(241, 238, 229)");
    }
    await p.screenshot({ path: path.join(dir, "release-low-stock.png") });
    await c.close();
  });
  await test("all25 cards, third source and three-ingredient Life formula", async () => {
    const { p, c } = await setup();
    await rich(p);
    assert.equal((await p.evaluate(() => TableLab.snapshot())).seen.length, 25);
    await drag(p, '[data-hand="water"]', '[data-source="2"]');
    assert.equal(
      (await p.evaluate(() => TableLab.snapshot())).sources.length,
      3,
    );
    await p.locator("#formula-size").click();
    assert.equal(await p.locator("[data-slot]").count(), 3);
    for (const id of ["water", "moss", "energy"]) {
      await p.locator(`[data-hand="${id}"]`).scrollIntoViewIfNeeded();
      await p.locator(`[data-hand="${id}"]`).click();
    }
    await p.locator("#craft").click();
    await p.waitForTimeout(1400);
    assert(
      (await p.evaluate(() => TableLab.events())).some(
        (e) => e.type === "craft-end" && e.id === "life",
      ),
    );
    await c.close();
  });
  await test("catalyst reserves card, adds warehouse capacity and returns on removal", async () => {
    const { p, c } = await setup();
    await rich(p);
    const before = await p.evaluate(() => TableLab.snapshot().stock.golem[0]);
    await p.locator('[data-hand="golem"]').scrollIntoViewIfNeeded();
    await p.locator('[data-hand="golem"]').click();
    assert.equal(await p.locator("[data-catalyst] .card").count(), 1);
    assert.equal(
      (await p.evaluate(() => TableLab.snapshot())).stock.golem[0],
      before - 1,
    );
    assert.match(
      await p.locator('[data-source="0"]').getAttribute("aria-label"),
      /20 карт/,
    );
    await p.locator("[data-dismiss-catalyst]").click();
    assert.equal(
      (await p.evaluate(() => TableLab.snapshot())).stock.golem[0],
      before,
    );
    await c.close();
  });
  await test("Phoenix source mode produces Fire and Earth with independent cargo", async () => {
    const { p, c } = await setup();
    await rich(p);
    await p.locator('[data-hand="phoenix"]').scrollIntoViewIfNeeded();
    await p.locator('[data-hand="phoenix"]').click();
    await drag(p, '[data-hand="lava"]', '[data-source="0"]');
    if (await p.locator("[data-collect-replace]").count())
      await p.locator("[data-collect-replace]").click();
    await p.locator('[data-source-mode="0"]').click();
    await p.locator('[data-output-mode="origins"]').click();
    await p.waitForTimeout(4300);
    const cargo = await p.evaluate(() => TableLab.snapshot().sources[0].cargo);
    assert(
      cargo["fire:0"] >= 1 && cargo["earth:0"] >= 1,
      JSON.stringify(cargo),
    );
    const before = await p.evaluate(() => TableLab.snapshot().stock.fire[0]);
    await p.locator("#collect").click();
    assert(
      (await p.evaluate(() => TableLab.snapshot())).stock.fire[0] > before,
    );
    await c.close();
  });
  await test("chapter pagination has next/previous without losing the first chapter", async () => {
    const { p, c } = await setup(605, 1253);
    await p.locator("#nav-world").click();
    await p.locator("[data-chapter-next]").click();
    assert.match(
      await p.locator(".chapter-navigation").innerText(),
      /Глава II/,
    );
    assert.equal(await p.locator(".quest-node").count(), 4);
    await p.locator("[data-chapter-prev]").click();
    assert.match(await p.locator(".chapter-navigation").innerText(), /Глава I/);
    assert(await p.locator('[data-world-start="hearth"]').count());
    await p.screenshot({ path: path.join(dir, "release-world-605.png") });
    await c.close();
  });
  await test("late economy sells physical cards, contracts pay gold, no card buying", async () => {
    const { p, c } = await setup();
    assert(await p.locator("#nav-business").isHidden());
    await rich(p);
    assert(await p.locator("#nav-business").isVisible());
    await p.locator("#nav-business").click();
    const gold = await p.evaluate(() => TableLab.snapshot().gold);
    await p.locator("[data-deliver-offer]").first().click();
    assert((await p.evaluate(() => TableLab.snapshot())).gold > gold);
    await p.locator("[data-sale-open]").click();
    await p.locator('[data-sell-card="fire"]').click();
    const n = await p.evaluate(() => TableLab.snapshot().stock.fire[0]);
    await p.locator("[data-sell-confirm]").click();
    assert.equal(
      (await p.evaluate(() => TableLab.snapshot())).stock.fire[0],
      n - 1,
    );
    await c.close();
  });
  await test("journal repeats real formula; UI font changes", async () => {
    const { p, c } = await setup();
    await p.locator('[data-hand="fire"]').click();
    await p.locator('[data-hand="earth"]').click();
    await p.locator("#craft").click();
    await p.waitForTimeout(1400);
    await p.keyboard.press("Escape");
    await p.locator("#journal-open").click();
    assert((await p.locator(".experiment-formula .card").count()) === 3);
    await p.locator("[data-replay-experiment]").click();
    assert.equal(
      (await p.evaluate(() => TableLab.snapshot())).inputs.filter(Boolean)
        .length,
      2,
    );
    await p.locator("#settings-open").click();
    await p.locator('[data-font="Golos"]').click();
    assert.match(
      await p.locator("body").evaluate((e) => getComputedStyle(e).fontFamily),
      /Golos/,
    );
    await c.close();
  });
  await browser.close();
  const report = {
    date: "2026-11-30",
    scope:
      "v4 release-preview surfaces, not final economy or human UX approval",
    passed: results.filter((x) => x.status === "pass").length,
    total: results.length,
    results,
    errors,
  };
  fs.writeFileSync(
    path.join(__dirname, "RELEASE-CHECKS.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  if (errors.length || results.some((x) => x.status === "fail"))
    process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
