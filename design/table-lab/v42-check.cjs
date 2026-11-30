const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const b = await chromium.launch({ channel: "msedge", headless: true });
  const results = [];
  for (const [w, h] of [
    [469, 603],
    [451, 647],
    [509, 645],
    [390, 844],
    [320, 568],
    [789, 911],
    [1203, 1253],
    [1800, 1165],
  ]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto("http://127.0.0.1:18820/design/table-lab/index.html?v=4.2");
    const g = await p.evaluate(() => {
      const rect = (s) => {
        const r = document.querySelector(s).getBoundingClientRect();
        return {
          x: r.x,
          y: r.y,
          w: r.width,
          h: r.height,
          cx: r.x + r.width / 2,
          cy: r.y + r.height / 2,
        };
      };
      return {
        source: rect(".source .card"),
        slot: rect(".ingredient"),
        hand: rect(".stack>.card"),
        ingredients: rect("#ingredients"),
        cat: rect("#catalyst-mount"),
        table: rect("#table"),
        collect: rect("#collect"),
        ritual: rect(".ritual"),
        bottom: rect(".craft-bottom"),
      };
    });
    if (w <= 700) {
      assert(Math.abs(g.source.h - g.hand.h) < 2);
      assert(Math.abs(g.slot.h - g.hand.h) < 2);
      assert(Math.abs(g.ingredients.cx - g.ritual.cx) < 2);
      assert(Math.abs(g.cat.cy - g.ingredients.cy) < 8);
    }
    if (w >= 1000) {
      assert(Math.abs(g.source.h / g.slot.h - 0.7) < 0.02);
      assert(Math.abs(g.hand.h - g.slot.h) < 2);
    }
    const motion = await p
      .locator(".workbench")
      .evaluate((e) => ({
        animation: getComputedStyle(e, "::before").animationName,
        opacity: getComputedStyle(e, "::before").opacity,
      }));
    assert.equal(motion.animation, "table-ornament-breathe");
    await p.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(
      await p
        .locator(".workbench")
        .evaluate((e) => getComputedStyle(e, "::before").animationName),
      "none",
    );
    await p.emulateMedia({ reducedMotion: "no-preference" });
    assert(g.collect.x + g.collect.w <= w);
    assert(g.hand.y + g.hand.h < h);
    assert.equal(await p.locator(".forge-mark").textContent(), "Кузня");
    await p.screenshot({ path: `${__dirname}/evidence/v42-table-${w}.png` });
    await p.locator(".source .card").first().click();
    const text = await p.locator(".inspector").innerText();
    assert(!/Цикл|Склад|Источник|Новое начало/.test(text));
    assert.match(text, /Стоимость: 4 × Огонь I/);
    await p.screenshot({ path: `${__dirname}/evidence/v42-inspect-${w}.png` });
    await p.locator(".inspector [data-close]").last().click();
    await p.locator("#nav-atlas").click();
    const sizes = await p
      .locator(".atlas-panel .panel-header .arc-progress")
      .evaluate((e) => [
        getComputedStyle(e.querySelector("b")).fontSize,
        getComputedStyle(e.querySelector("small")).fontSize,
      ]);
    assert.equal(sizes[0], sizes[1]);
    await p.screenshot({ path: `${__dirname}/evidence/v42-atlas-${w}.png` });
    await p.locator(".close").click();
    await p.locator("#settings-open").click();
    await p.locator(".tester-controls summary").click();
    await p.locator("[data-rich]").click();
    await p.locator("#formula-size").click();
    if (w <= 700) {
      const boxes = await p.evaluate(() => {
        const c = document
          .querySelector("#catalyst-mount")
          .getBoundingClientRect();
        const s = document
          .querySelector('[data-slot="2"]')
          .getBoundingClientRect();
        return { cat: c.x, slot: s.right };
      });
      assert(boxes.cat >= boxes.slot - 1, JSON.stringify(boxes));
    }
    results.push({ viewport: [w, h], status: "pass", geometry: g });
    await p.close();
  }
  await b.close();
  fs.writeFileSync(
    `${__dirname}/V42-CHECKS.json`,
    JSON.stringify(
      {
        scope: "Edge geometry and inspector regressions; not physical phone",
        results,
      },
      null,
      2,
    ),
  );
  console.log(results.map((r) => ({ viewport: r.viewport, status: r.status })));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
