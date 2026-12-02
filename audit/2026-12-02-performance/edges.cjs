const { chromium } = require("playwright"),
  assert = require("assert/strict"),
  fs = require("fs");
const E = require("../../next/engine.js"),
  S = require("../../next/storage.js");
const ready = async (p) => {
  await p.waitForFunction(
    () =>
      window.TableLab && !document.body.classList.contains("assets-pending"),
    null,
    { timeout: 15000 },
  );
  await p.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
};
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const c = await b.newContext(),
      p = await c.newPage();
    const s = E.create();
    s.worldDone = ["hearth"];
    s.worldJob = { id: "bridge", remaining: 2 };
    s.tutorial = null;
    s.collected = s.replaced = s.crafted = true;
    await c.addInitScript(
      ({ key, raw }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
      },
      { key: S.key, raw: S.encode(s, {}) },
    );
    await p.goto("http://127.0.0.1:18820/game.html");
    await ready(p);
    await p.locator("#settings-open").click();
    await p.waitForTimeout(2500);
    assert((await p.evaluate(() => TableLab.snapshot())).thirdUnlocked);
    assert.equal(await p.locator('[data-source="2"]').count(), 1);
    await c.close();
    const d = await b.newContext(),
      q = await d.newPage();
    const rich = E.create();
    for (const id of Object.keys(E.content.names)) {
      rich.seen.add(id);
      rich.stock[id] = [200, 30, 10, 5];
      rich.records[id] = 3;
    }
    rich.lifeGuideSeen = true;
    rich.tutorial = null;
    await d.addInitScript(
      ({ key, raw }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
      },
      { key: S.key, raw: S.encode(rich, {}) },
    );
    let abort = true;
    await q.route("**/runtime/chapter-one/matter.webp", (r) =>
      abort ? r.abort() : r.continue(),
    );
    await q.goto("http://127.0.0.1:18820/game.html");
    await ready(q);
    await q.locator("#progress-open").click();
    await ready(q);
    await q.locator('[data-atlas-leaf="1"]').click();
    await q.locator("#asset-loader button:not([hidden])").waitFor();
    abort = false;
    await q.locator("#asset-loader button").click();
    await ready(q);
    assert.equal(
      await q.locator("[data-atlas-card=crystal] image[href]").count(),
      2,
    );
    await d.close();
    fs.writeFileSync(
      "audit/2026-12-02-performance/EDGES.json",
      JSON.stringify(
        {
          worldCompletionBehindSettings: true,
          thirdSlotRefresh: true,
          svgRetry: true,
        },
        null,
        2,
      ),
    );
    console.log("world completion and SVG retry passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
