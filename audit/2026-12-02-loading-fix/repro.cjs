const { chromium } = require("playwright"),
  fs = require("fs");
const E = require("../../next/engine.js"),
  S = require("../../next/storage.js");
const s = E.create();
for (const id of Object.keys(E.content.names)) {
  s.seen.add(id);
  s.awake.add(id);
  s.stock[id] = [200, 30, 10, 5];
  s.records[id] = 3;
}
s.tutorial = null;
s.lifeGuideSeen = true;
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }),
      p = await c.newPage();
    await c.addInitScript(
      ({ key, raw }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
      },
      { key: S.key, raw: S.encode(s, {}) },
    );
    await p.route(/\/assets\/(art|runtime\/chapter-one)\//, async (r) => {
      if (!/\/(fire|earth|water|air)\.webp/.test(r.request().url()))
        await new Promise((resolve) => setTimeout(resolve, 900));
      await r.continue();
    });
    const previous = require("node:child_process").execFileSync("git", ["show", "871b690:ui/assets.js"], {cwd:require("node:path").resolve(__dirname, "../..")});
    await p.route("**/ui/assets.js*", r=>r.fulfill({status:200,body:previous,contentType:"text/javascript"}));
    await p.goto("http://127.0.0.1:18820/game.html");
    await p.waitForFunction(
      () =>
        window.TableLab && !document.body.classList.contains("assets-pending"),
    );
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    await p.evaluate(() => {
      window.blocks = 0;
      window.readyEvents = 0;
      addEventListener("archive-assets-ready", () => readyEvents++);
      new MutationObserver(() => {
        if (
          document.body.classList.contains("assets-pending") ||
          !document.querySelector("#asset-loader").hidden
        )
          blocks++;
      }).observe(document.body, {
        attributes: true,
        attributeFilter: ["class"],
      });
    });
    for (const x of [0.2, 0.4, 0.6, 0.8, 1, 0]) {
      await p
        .locator("#hand-rail")
        .evaluate(
          (e, x) => (e.scrollLeft = (e.scrollWidth - e.clientWidth) * x),
          x,
        );
      await p.waitForTimeout(100);
    }
    await p.waitForTimeout(1800);
    const result = await p.evaluate(() => ({
      fullscreenObservations: blocks,
      readyEvents,
      body: document.body.className,
    }));
    fs.writeFileSync(
      __dirname + "/REPRO.json",
      JSON.stringify(result, null, 2),
    );
    console.log(result);
    await c.close();
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
