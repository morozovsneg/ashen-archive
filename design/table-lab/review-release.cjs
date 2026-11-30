const { chromium } = require("playwright"),
  path = require("path"),
  fs = require("fs");
const dir = path.join(__dirname, "evidence");
(async () => {
  const b = await chromium.launch({ channel: "msedge" }),
    checks = [];
  for (const [w, h] of [
    [1718, 1253],
    [605, 1253],
    [845, 1253],
    [390, 706],
    [320, 568],
  ]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto("http://127.0.0.1:18820/design/table-lab/index.html?v=4");
    await p.evaluate(() => document.fonts.ready);
    async function shot(name) {
      await p.locator("img").evaluateAll((imgs) =>
        Promise.all(
          imgs.map((i) =>
            i.complete
              ? null
              : new Promise((r) => {
                  i.onload = r;
                  i.onerror = r;
                }),
          ),
        ),
      );
      await p.screenshot({ path: path.join(dir, `v4-${name}-${w}.png`) });
    }
    await p.locator("#nav-atlas").click();
    await shot("atlas-start");
    await p.keyboard.press("Escape");
    await p.locator("#settings-open").click();
    await p.locator(".tester-controls summary").click();
    await p.locator("[data-rich]").click();
    await p.locator("#nav-atlas").click();
    await shot("atlas-full");
    await p.locator('[data-atlas-page="life"]').click();
    await shot("life");
    await p.locator('[data-atlas-card="golem"]').click();
    await shot("golem-inspect");
    await p.keyboard.press("Escape");
    await p.locator("#nav-world").click();
    await p.locator("[data-chapter-next]").click();
    await shot("chapter-two");
    await p.keyboard.press("Escape");
    await p.locator("#nav-business").click();
    await shot("business");
    await p.keyboard.press("Escape");
    await p.locator("#settings-open").click();
    await shot("settings");
    checks.push({ viewport: [w, h], screens: 7 });
    await p.close();
  }
  await b.close();
  fs.writeFileSync(
    path.join(__dirname, "VISUAL-REVIEW.json"),
    JSON.stringify(
      {
        date: "2026-11-30",
        scope: "Edge viewport screenshots captured; manual visual review separate; not physical phone",
        checks,
      },
      null,
      2,
    ),
  );
  console.log(checks);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
