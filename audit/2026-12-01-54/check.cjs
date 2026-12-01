const { chromium } = require("playwright");
const fs = require("fs"),
  assert = require("assert/strict");
const root = require("path").resolve(__dirname, "../..");
fs.mkdirSync(root + "/audit/2026-12-01-54/evidence", { recursive: true });
const base = process.env.ASHEN_URL || "http://127.0.0.1:18820/";
async function ready(p) {
  await p.waitForFunction(
    () =>
      window.TableLab && !document.body.classList.contains("assets-pending"),
  );
}
async function drag(p, from, to) {
  let a = await p.locator(from).boundingBox(),
    b = await p.locator(to).boundingBox();
  assert(a && b);
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await p.mouse.down();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 18 });
  await p.mouse.up();
  await p.waitForTimeout(140);
}
async function onboard(p, { reload = false } = {}) {
  await p.locator("[data-coach-next]").click();
  await drag(p, '[data-hand="fire"]', '[data-slot="0"]');
  assert.equal(await p.evaluate(() => TableLab.snapshot().tutorial.step), 2);
  if (reload) {
    await p.reload();
    await ready(p);
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().inputs[0].id),
      "fire",
    );
  }
  await p.locator('[data-hand="earth"]').dblclick({ delay: 80 });
  await p.locator("#plus").click();
  assert.equal(await p.evaluate(() => TableLab.snapshot().batch), 2);
  await p.locator("#craft").click();
  await p.locator("[data-listen]").waitFor();
  await ready(p);
  assert.equal(await p.evaluate(() => TableLab.snapshot().stock.lava[0]), 2);
  await p.locator("[data-listen]").click();
  await p.locator(".panel-actions [data-close]").click();
  assert(await p.locator('.stack.low [data-hand="fire"]').count());
  await p.locator("[data-coach-next]").click();
  await drag(p, '[data-hand="fire"]', '[data-source="0"]');
  await drag(p, '[data-hand="earth"]', '[data-source="1"]');
  assert(await p.locator('.stack.last [data-hand="fire"]').count());
  await p.locator("#progress-open").click();
  await ready(p);
  assert.equal(await p.locator(".arc-progress,input.set-scroll").count(), 0);
  await p.locator(".atlas-panel-v2 [data-close]").click();
  await p.locator("#collect").click({ timeout: 15000 });
  assert.equal(await p.evaluate(() => TableLab.snapshot().tutorial.step), 14);
}
if (require.main === module)
  (async () => {
    const b = await chromium.launch({ channel: "msedge" }),
      checks = [],
      errors = [];
    try {
      for (const [w, h] of [
        [1440, 1000],
        [731, 1253],
        [390, 844],
        [320, 568],
      ]) {
        const c = await b.newContext({ viewport: { width: w, height: h } }),
          p = await c.newPage();
        p.on("pageerror", (e) => errors.push(e.message));
        p.on("response", (r) => {
          if (r.status() >= 400) errors.push(r.status() + " " + r.url());
        });
        await p.goto(base + "game.html?v=5.4");
        await ready(p);
        assert.equal(
          await p.evaluate(() => TableLab.snapshot().sources.length),
          0,
        );
        await p.screenshot({
          path: root + `/audit/2026-12-01-54/evidence/intro-${w}.png`,
        });
        await onboard(p, { reload: w === 1440 });
        await p.reload();
        await ready(p);
        assert.equal(
          await p.evaluate(() => TableLab.snapshot().tutorial.step),
          14,
        );
        await p.evaluate(
          (text) => localStorage.setItem("ashen-archive.next.v1", text),
          fs.readFileSync(
            require("path").join(require("os").tmpdir(), "ashen-54-rich.json"),
            "utf8",
          ),
        );
        await p.reload();
        await ready(p);
        await p.locator("#progress-open").click();
        await ready(p);
        for (const page of ["elements", "life", "spirits", "plants"]) {
          await p.locator(`[data-atlas-page="${page}"]`).click();
          await ready(p);
          assert.equal(
            await p.locator(".atlas-entry").count(),
            { elements: 30, life: 9, spirits: 10, plants: 6 }[page],
          );
          await p.screenshot({
            path: root + `/audit/2026-12-01-54/evidence/${page}-${w}.png`,
          });
        }
        await p.locator('[data-atlas-page="elements"]').click();
        await p.locator('[data-set-rank="origins"][data-q="3"]').click();
        await ready(p);
        assert.equal(
          await p
            .locator('[data-set-rank="unions"][aria-pressed=true]')
            .getAttribute("data-q"),
          "0",
        );
        await p.screenshot({
          path: root + `/audit/2026-12-01-54/evidence/ranks-${w}.png`,
        });
        const geometry = await p.evaluate(() => ({
          overflow: document.documentElement.scrollWidth > innerWidth,
          bars: [...document.querySelectorAll(".linear-progress")].every(
            (e) => e.getBoundingClientRect().width > 0,
          ),
          heading: document.querySelector(".forge-mark").getBoundingClientRect()
            .height,
          ratio: [...document.querySelectorAll(".atlas-cards .card")].map(
            (e) => {
              let r = e.getBoundingClientRect();
              return Math.abs(r.width / r.height - 930 / 1692) < 0.01;
            },
          ),
        }));
        assert(!geometry.overflow);
        assert(geometry.bars);
        assert(geometry.ratio.every(Boolean));
        checks.push({
          viewport: [w, h],
          onboarding: true,
          reload: true,
          atlas4Pages: true,
          independentRanks: true,
          geometry,
        });
        await c.close();
      }
      assert.deepEqual(errors, []);
      fs.writeFileSync(
        root + "/audit/2026-12-01-54/UI.json",
        JSON.stringify({ checks, errors }, null, 2),
      );
      console.log(JSON.stringify(checks));
    } finally {
      await b.close();
    }
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
module.exports = { onboard, ready };
