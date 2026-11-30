const { chromium } = require("E:/-ashen-archive/node_modules/playwright"),
  fs = require("fs");
const dir = "E:/-ashen-archive/audit/2026-11-30-ui";
(async () => {
  const b = await chromium.launch({ channel: "msedge" }),
    rows = [];
  for (const [w, h] of [
    [320, 568],
    [789, 911],
    [1479, 1253],
  ]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto("http://127.0.0.1:18820/design/table-lab/index.html?v=4.3");
    const shot = async (name) => {
      await p.screenshot({ path: `${dir}/evidence/surface-${name}-${w}.png` });
      rows.push({
        name,
        viewport: [w, h],
        unlabelled: await p
          .locator("button:visible,input:visible")
          .evaluateAll((es) =>
            es
              .filter(
                (e) =>
                  !(
                    e.getAttribute("aria-label") ||
                    e.textContent.trim() ||
                    e.title
                  ),
              )
              .map((e) => e.outerHTML.slice(0, 160)),
          ),
      });
    };
    const close = () => p.keyboard.press("Escape");
    await p.locator("#help").click();
    await shot("help");
    await close();
    await p.locator("#settings-open").click();
    await p.locator(".tester-controls summary").click();
    await p.locator("[data-rich]").click();
    await p.locator("#nav-atlas").click();
    await p.locator("[data-mastery]").click();
    await shot("mastery");
    await close();
    await p.locator("#journal-open").click();
    await shot("journal-empty");
    await close();
    await p.locator("#nav-business").click();
    await p.locator("[data-sale-open]").click();
    await shot("sale");
    await p.locator("[data-sell-card]").first().click();
    await shot("sale-confirm");
    await close();
    await p.locator("#nav-world").click();
    await shot("world");
    await p.locator("[data-world-start]").click();
    await shot("world-confirm");
    await close();
    await p.locator("[data-catalyst-help]").click();
    await shot("catalysts");
    await close();
    await p.locator("#settings-open").click();
    await p.locator("[data-table-motion]").click();
    if (
      !(await p
        .locator("body")
        .evaluate((e) => e.classList.contains("still-table")))
    )
      throw Error("pause failed");
    await shot("settings-paused");
    await close();
    await p.close();
  }
  await b.close();
  fs.writeFileSync(dir + "/SURFACES.json", JSON.stringify(rows, null, 2));
  console.log({
    surfaces: rows.length,
    unlabelled: rows.filter((x) => x.unlabelled.length),
  });
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
