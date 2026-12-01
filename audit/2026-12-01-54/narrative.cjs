const { chromium } = require("playwright"),
  fs = require("fs"),
  assert = require("assert/strict"),
  os = require("os"),
  path = require("path");
const root = path.resolve(__dirname, "../.."),
  E = require(root + "/next/engine.js"),
  S = require(root + "/next/storage.js");
const rich = E.create();
for (const id of Object.keys(E.content.names)) {
  rich.stock[id] = [2000, 20, 10, 5];
  rich.seen.add(id);
  rich.awake.add(id);
  rich.records[id] = 3;
}
rich.worldDone = E.content.world.map((p) => p.id);
rich.world = true;
rich.thirdUnlocked = true;
rich.tutorial = { step: 14, inputs: [null, null], batch: 1 };
rich.sources = [
  { id: "fire", q: 0, bank: 12, progress: 0 },
  { id: "earth", q: 0, bank: 12, progress: 0 },
];
(async () => {
  const b = await chromium.launch({ channel: "msedge" }),
    errors = [],
    checks = [];
  try {
    for (const w of [1440, 390]) {
      let c = await b.newContext({ viewport: { width: w, height: 1000 } }),
        p = await c.newPage();
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.status() + " " + r.url());
      });
      await p.goto("http://127.0.0.1:18820/game.html");
      await p.evaluate(
        (t) => localStorage.setItem("ashen-archive.next.v1", t),
        S.encode(rich, { audioVersion: 1, sound: false }),
      );
      await p.reload();
      await p.waitForFunction(
        () =>
          window.TableLab &&
          !document.body.classList.contains("assets-pending"),
      );
      await p.locator("#nav-world").click();
      for (let chapter = 2; chapter >= 0; chapter--) {
        await p.waitForFunction(
          () => !document.body.classList.contains("assets-pending"),
        );
        assert.equal(await p.locator(".quest-node").count(), 4);
        for (const site of E.content.world.slice(
          chapter * 4,
          chapter * 4 + 4,
        )) {
          await p.locator(`[data-site="${site.id}"]`).click();
          await p.waitForFunction(
            () => !document.body.classList.contains("assets-pending"),
          );
          assert.equal(
            await p.locator(".site-detail h3").textContent(),
            site.name,
          );
          assert(await p.locator(".site-reward").textContent());
        const layout=await p.evaluate(()=>{const box=document.querySelector('.site-recipe').getBoundingClientRect();return [...document.querySelectorAll('.site-recipe .recipe-card')].every(e=>{const r=e.getBoundingClientRect();return r.left>=box.left-1&&r.right<=box.right+1})});assert(layout,'recipe fits viewport');

          await p.locator(`[data-site-story="${site.id}"]`).click();
          assert.equal(
            await p.locator(".story-panel .lore").textContent(),
            site.story,
          );
          await p.locator("[data-world-return]").click();
        }
        await p.screenshot({
          path:
            root +
            `/audit/2026-12-01-54/evidence/chapter-${chapter + 1}-${w}.png`,
        });
        if (chapter > 0) await p.locator("[data-chapter-prev]").click();
      }
      await p.locator(".world-map-panel [data-close]").click();
      if (w === 1440) {
        for (const page of E.content.pages) {
          for (const id of page.cards) {
            await p.locator("#progress-open").click();
            await p.locator(`[data-atlas-page="${page.id}"]`).click();
            await p.waitForFunction(
              () => !document.body.classList.contains("assets-pending"),
            );
            await p.locator(`[data-atlas-card="${id}"]`).click();
            await p.waitForFunction(
              () => !document.body.classList.contains("assets-pending"),
            );
            await p.locator("[data-listen]").click();
            assert.equal(
              await p.locator(".inspector .lore").textContent(),
              E.content.stories[id],
            );
            await p.locator(".inspector .panel-actions [data-close]").click();
          }
        }
        checks.push({ storiesOpened: 55 });
      }
      checks.push({ viewport: w, chapters: 3, places: 12, stories: 12 });
      await c.close();
    }
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      root + "/audit/2026-12-01-54/NARRATIVE.json",
      JSON.stringify({ checks, errors }, null, 2),
    );
    console.log(checks);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
