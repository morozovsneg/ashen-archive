const { chromium } = require("playwright"),
  fs = require("fs"),
  { execFileSync } = require("child_process");
const E = require("../../next/engine.js"),
  S = require("../../next/storage.js");
const root = require("path").resolve(__dirname, "../..");
const originals = [
  "game.html",
  "ui/kit.js",
  "ui/assets.js",
  "design/table-lab/table.js",
  "design/table-lab/art-manifest.js",
  ...["table", "release", "polish", "atlas54"].map(
    (n) => "design/table-lab/" + n + ".css",
  ),
];
const old = Object.fromEntries(
  originals.map((f) => [
    f,
    execFileSync("git", ["show", "635fec3:" + f], { cwd: root }),
  ]),
);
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
  return s;
}
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    for (const tag of ["reference", "optimized"]) {
      const c = await b.newContext({ viewport: { width: 1280, height: 800 } }),
        p = await c.newPage();
      await c.addInitScript(
        ({ key, raw }) => {
          if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
        },
        { key: S.key, raw: S.encode(fixture(), { still: true }) },
      );
      if (tag === "reference")
        await p.route("http://127.0.0.1:18820/**", (r) => {
          const file = new URL(r.request().url()).pathname.slice(1);
          return old[file]
            ? r.fulfill({
                status: 200,
                body: old[file],
                contentType: file.endsWith(".html")
                  ? "text/html"
                  : file.endsWith(".css")
                    ? "text/css"
                    : "text/javascript",
              })
            : r.continue();
        });
      await p.goto("http://127.0.0.1:18820/game.html");
      await p.waitForFunction(
        () =>
          window.TableLab &&
          !document.body.classList.contains("assets-pending"),
      );
      await p.locator("#progress-open").click();
      await p.waitForFunction(
        () => !document.body.classList.contains("assets-pending"),
      );
      await p.evaluate(async () => {
        await document.fonts.ready;
        const images = [
          ...document.querySelectorAll(".atlas-set-v2:first-of-type img"),
        ];
        if (images.length < 4) throw Error("Missing reference images");
        await Promise.all(images.map((i) => i.decode()));
      });
      await p.screenshot({
        path: __dirname + "/evidence/stable-" + tag + "-atlas.png",
      });
      await c.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
