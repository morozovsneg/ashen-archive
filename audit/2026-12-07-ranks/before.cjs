const { chromium } = require("playwright"),
  fs = require("fs");
const E = require("../../next/engine.js"),
  S = require("../../next/storage.js");
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const results = [];
    for (const [w, h] of [
      [393, 873],
      [360, 780],
      [320, 568],
    ]) {
      const c = await b.newContext({
          viewport: { width: w, height: h },
          isMobile: true,
          hasTouch: true,
          deviceScaleFactor: 2.75,
        }),
        p = await c.newPage(),
        s = E.create();
      for (const id of Object.keys(E.content.names)) {
        s.seen.add(id);
        s.awake.add(id);
        s.stock[id] = [100, 100, 1476, 20];
        s.records[id] = 3;
      }
      s.worldDone = E.content.world.slice(0, 4).map((x) => x.id);
      s.thirdUnlocked = true;
      s.tutorial = null;
      s.lifeGuideSeen = true;
      await c.addInitScript(
        ({ key, raw }) => {
          if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
        },
        { key: S.key, raw: S.encode(s, {}) },
      );
      if (!process.argv.includes("--after")) {
        const { execFileSync } = require("node:child_process"),
          root = require("node:path").resolve(__dirname, "../..");
        for (const file of [
          "design/table-lab/atlas54.css",
          "design/table-lab/table.js",
        ]) {
          const body = execFileSync("git", ["show", "cdeeb6a:" + file], {
            cwd: root,
          });
          await p.route("**/" + file + "*", (r) =>
            r.fulfill({
              status: 200,
              body,
              contentType: file.endsWith(".css")
                ? "text/css"
                : "text/javascript",
            }),
          );
        }
      }
      await p.goto("http://127.0.0.1:18820/game.html");
      await p.waitForFunction(
        () =>
          window.TableLab &&
          !document.body.classList.contains("assets-pending"),
      );
      await p.locator("[data-hand=fire]").scrollIntoViewIfNeeded();
      const row = await p
        .locator('[data-rank=fire][data-q="3"]')
        .evaluate((e) => {
          const r = e.getBoundingClientRect(),
            rail = e.closest(".hand-rail").getBoundingClientRect();
          return {
            rank: r.toJSON(),
            rail: rail.toJSON(),
            inside: r.top >= rail.top && r.bottom <= rail.bottom,
            hit: e.contains(
              document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
            ),
          };
        });
      results.push({ viewport: [w, h], ...row });
      await c.close();
    }
    fs.writeFileSync(
      __dirname +
        (process.argv.includes("--after") ? "/AFTER.json" : "/BEFORE.json"),
      JSON.stringify(results, null, 2),
    );
    console.log(
      results.map((x) => ({
        viewport: x.viewport,
        inside: x.inside,
        hit: x.hit,
        rankBottom: x.rank.bottom,
        railBottom: x.rail.bottom,
      })),
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
