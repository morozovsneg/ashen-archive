const { chromium } = require("playwright"),
  { AxeBuilder } = require("@axe-core/playwright"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({ channel: "msedge" }),
    rows = [];
  for (const w of [390, 1479]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 1000 } }),
      p = await ctx.newPage();
    await p.goto("http://127.0.0.1:18820/design/table-lab/index.html?v=5.2");
    await p.waitForFunction(() => window.TableLab);
    for (const name of ["table", "atlas", "mastery", "world", "settings"]) {
      if (name === "atlas") await p.locator("#nav-atlas").click();
      if (name === "mastery") await p.locator("[data-mastery]").click();
      if (name === "world") {
        await p.keyboard.press("Escape");
        await p.locator("#nav-world").click();
      }
      if (name === "settings") {
        await p.keyboard.press("Escape");
        await p.locator("#settings-open").click();
      }
      const r = await new AxeBuilder({ page: p }).analyze();
      rows.push({
        width: w,
        surface: name,
        violations: r.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          description: v.description,
          nodes: v.nodes.map((n) => ({
            target: n.target,
            summary: n.failureSummary,
          })),
        })),
        incomplete: r.incomplete.map((v) => v.id),
      });
    }
    await ctx.close();
  }
  await b.close();
  fs.writeFileSync(
    "audit/2026-11-30-release/ACCESSIBILITY.json",
    JSON.stringify(rows, null, 2),
  );
  require("node:assert/strict").equal(
    rows.flatMap((r) => r.violations).length,
    0,
    "Accessibility violations remain",
  );
  console.log(
    rows.map((r) => ({
      w: r.width,
      s: r.surface,
      issues: r.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        count: v.nodes.length,
      })),
    })),
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
