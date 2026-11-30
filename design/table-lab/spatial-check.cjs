const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path");
const out = path.join(__dirname, "evidence");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  const results = [];
  for (const [w, h] of [
    [390, 706],
    [320, 568],
    [1440, 900],
  ]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto("http://127.0.0.1:18820/design/table-lab/index.html?v=3");
    await p.evaluate(() => document.fonts.ready);
    const art = async () => {
      await p.locator("img").evaluateAll((imgs) =>
        Promise.all(
          imgs.map((img) =>
            img.complete
              ? Promise.resolve()
              : new Promise((resolve) => {
                  img.addEventListener("load", resolve, { once: true });
                  img.addEventListener("error", resolve, { once: true });
                }),
          ),
        ),
      );
      const broken = await p
        .locator("img")
        .evaluateAll((imgs) =>
          imgs.filter((img) => !img.naturalWidth).map((img) => img.src),
        );
      if (broken.length) throw Error("Missing artwork " + broken.join(","));
    };
    const sizes = await p.evaluate(() =>
      Object.fromEntries(
        [".source .card", ".ingredient", ".hand .card"].map((s) => {
          const r = document.querySelector(s).getBoundingClientRect();
          return [s, { width: r.width, height: r.height }];
        }),
      ),
    );
    results.push({ viewport: [w, h], sizes });
    await art();
    await p.screenshot({ path: `${out}/v3-space-table-${w}.png` });
    await p.locator("#nav-atlas").click();
    await art();
    await p.screenshot({ path: `${out}/v3-space-atlas-${w}.png` });
    await p
      .locator(".atlas-panel")
      .evaluate((e) => (e.scrollTop = e.scrollHeight));
    const close = await p.locator(".atlas-panel .close").evaluate((e) => {
      const r = e.getBoundingClientRect();
      return (
        r.top >= 0 &&
        r.bottom <= innerHeight &&
        e.contains(
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
        )
      );
    });
    if (!close) throw Error("Atlas sticky close missing " + w);
    await p.keyboard.press("Escape");
    await p.locator("#nav-atlas").click();
    await p.locator("[data-atlas-card=fire]").click();
    await art();
    await p.screenshot({ path: `${out}/v3-space-inspect-${w}.png` });
    const visual = await p.locator(".inspect-stage").boundingBox();
    if (visual.height < 250) throw Error("Inspector card too small " + w);
    await p.keyboard.press("Escape");
    await p.locator("#nav-world").click();
    await art();
    await p.screenshot({ path: `${out}/v3-space-world-${w}.png` });
    await p.keyboard.press("Escape");
    const a = await p.locator("[data-hand=water]").boundingBox(),
      z = await p.locator('[data-source="0"]').boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await p.mouse.down();
    await p.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 15 });
    await p.mouse.up();
    await art();
    await p.screenshot({ path: `${out}/v3-space-replace-${w}.png` });
    if (!(await p.locator(".action-summary .card").count()))
      throw Error("Card-led replacement missing");
    await p.close();
  }
  await b.close();
  fs.writeFileSync(
    path.join(__dirname, "SPATIAL-CHECKS.json"),
    JSON.stringify(
      {
        date: "2026-11-30",
        scope:
          "v3 spatial review: actual card dimensions, Atlas sticky close, inspector and action card, Edge emulation",
        results,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(JSON.stringify(results));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
