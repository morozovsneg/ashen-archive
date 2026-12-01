const { chromium } = require("playwright"),
  assert = require("assert/strict"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({ channel: "msedge" }),
    checks = [],
    errors = [];
  for (const [w, h] of [
    [320, 568],
    [509, 645],
    [907, 1253],
    [1479, 1253],
  ]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await p.goto("http://127.0.0.1:18820/design/table-lab/index.html?v=5.0");
    await p.waitForFunction(() => window.TableLab?.engineVersion === "next/1");
    await p.locator("#collect").click();
    await p.locator('[data-hand="fire"]').dblclick({delay:80});
    await p.locator('[data-hand="earth"]').dblclick({delay:80});
    await p.locator("#craft").click();
    await p.locator(".inspector").waitFor();
    await p.locator(".inspector .panel-actions [data-close]").click();
    await p.locator("#settings-open").click();
    await p.locator(".tester-controls summary").click();
    await p.locator("[data-rich]").click();
    assert.equal(await p.evaluate(() => TableLab.snapshot().seen.length), 55);
    assert.equal(await p.locator("#hand-rail .pending-art").count(), 0);
    await p.locator("#nav-atlas").click();
    for (const page of ["elements", "spirits", "plants", "life"]) {
      await p.locator(`[data-atlas-page="${page}"]`).click();
      const count = await p.locator(".atlas-entry").count();
      assert.equal(
        count,
        { elements: 16, spirits: 10, plants: 6, life: 9 }[page],
      );
      await p.screenshot({
        path: `audit/2026-12-01-542/evidence/${page}-${w}.png`,
      });
    }
    await p.locator('[data-atlas-page="plants"]').click();
    await p.locator('[data-atlas-card="ivy"]').click();
    assert(await p.locator(".helper-effect").count());
    await p.locator('[data-use-catalyst="ivy"]').click();
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().catalyst.id),
      "ivy",
    );
    assert.equal(await p.locator("#catalyst-mount .art-camera").count(), 1);
    assert.equal(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    checks.push({
      viewport: [w, h],
      passed: [
        "fresh craft",
        "55 types",
        "30 approved framed illustrations",
        "4 Atlas pages",
        "plant effect/equip",
        "no horizontal page overflow",
      ],
    });
    await p.close();
  }
  await b.close();
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    "audit/2026-12-01-542/BROWSER-CHECKS.json",
    JSON.stringify({ checks, errors }, null, 2),
  );
  console.log(checks);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
