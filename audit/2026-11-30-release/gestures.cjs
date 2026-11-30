const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({ channel: "msedge" }),
    checks = [];
  const ctx = await b.newContext({ viewport: { width: 1479, height: 1253 } }),
    p = await ctx.newPage();
  await p.goto("http://127.0.0.1:18820/design/table-lab/index.html?v=5.2");
  await p.waitForFunction(() => window.TableLab);
  await p.evaluate(() => {
    window.travel = { px: 0, downs: 0, last: null };
    document.addEventListener("pointermove", (e) => {
      const t = travel;
      if (t.last)
        t.px += Math.hypot(e.clientX - t.last[0], e.clientY - t.last[1]);
      t.last = [e.clientX, e.clientY];
    });
    document.addEventListener("pointerdown", () => travel.downs++);
  });
  const box = async (s) => {
    const r = await p.locator(s).boundingBox();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  };
  const drag = async (from, to, cancel = false) => {
    const a = await box(from),
      z = await box(to);
    await p.mouse.move(a.x, a.y);
    await p.mouse.down();
    await p.mouse.move(z.x, z.y, { steps: 12 });
    if (cancel) await p.keyboard.press("Escape");
    await p.mouse.up();
  };
  const base = await p.evaluate(() => TableLab.snapshot().stock);
  await drag('[data-hand="water"]', '[data-slot="0"]', true);
  assert.deepEqual(await p.evaluate(() => TableLab.snapshot().stock), base);
  assert.equal(await p.locator(".drag-ghost").count(), 0);
  checks.push("Escape cancels drag without spending");
  await drag('[data-hand="water"]', '[data-source="0"]');
  assert(await p.locator("[data-collect-replace]").isVisible());
  await p.keyboard.press("Escape");
  assert.deepEqual(await p.evaluate(() => TableLab.snapshot().stock), base);
  assert.equal(
    await p.evaluate(() => TableLab.snapshot().sources[0].id),
    "fire",
  );
  checks.push("replacement warning cancelled atomically");
  await drag('[data-hand="water"]', '[data-source="0"]');
  await p.locator("[data-collect-replace]").click();
  assert.equal(
    await p.evaluate(() => TableLab.snapshot().sources[0].id),
    "water",
  );
  assert.equal(await p.evaluate(() => TableLab.snapshot().stock.water[0]), 7);
  checks.push("drag collect-and-replace reserves one card");
  await p.locator('[data-hand="fire"]').click();
  await p.locator('[data-hand="earth"]').click();
  await p.locator("#craft").click();
  await p.locator(".inspector").waitFor();
  await p.locator("[data-listen]").click();
  await p.locator(".inspector [data-close]").first().click();
  await p.locator("#journal-open").click();
  await p.locator("[data-replay-experiment]").first().click();
  assert.equal((await p.evaluate(() => TableLab.snapshot().inputs)).length, 2);
  checks.push("real craft / lore / journal replay");
  const movement = await p.evaluate(() => ({
    pixels: Math.round(travel.px),
    pointerDowns: travel.downs,
  }));
  await ctx.close();
  const touch = await b.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    }),
    q = await touch.newPage();
  await q.goto("http://127.0.0.1:18820/design/table-lab/index.html?v=5.2");
  await q.waitForFunction(() => window.TableLab);
  await q.locator('[data-hand="fire"]').tap();
  await q.locator('[data-hand="earth"]').tap();
  assert.deepEqual(
    (await q.evaluate(() => TableLab.snapshot().inputs)).map((x) => x?.id),
    ["fire", "earth"],
  );
  checks.push("native touch taps enter exactly one ingredient each");
  await q.locator("#craft").tap();
  await q.locator(".inspector").waitFor();
  await q.locator(".inspector [data-close]").first().tap();
  const r = await q.locator('[data-hand="fire"]').boundingBox(),
    cdp = await touch.newCDPSession(q);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }],
  });
  await q.waitForTimeout(600);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  assert(await q.locator(".inspector").isVisible());
  await q.keyboard.press("Escape");
  assert(
    (await q.evaluate(() => TableLab.snapshot().inputs)).every(
      (x) => x === null,
    ),
  );
  checks.push(
    "stationary touch hold opens inspector without formula insertion",
  );
  await touch.close();
  await b.close();
  fs.writeFileSync(
    "audit/2026-11-30-release/GESTURES.json",
    JSON.stringify(
      {
        checks,
        movement,
        method:
          "Controlled Edge mouse path at1479x1253, includes two cancelled operations; not human efficiency or comparable to the prior29-click route. Touch is CDP emulation, not physical hardware.",
      },
      null,
      2,
    ),
  );
  console.log({ checks: checks.length, movement });
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
