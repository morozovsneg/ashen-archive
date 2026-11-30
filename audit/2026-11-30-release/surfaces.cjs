const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const out = "audit/2026-11-30-release",
  rows = [],
  errors = [];
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  const sizes = [
    [320, 568],
    [390, 844],
    [509, 645],
    [599, 1253],
    [731, 1253],
    [907, 1253],
    [1228, 1253],
    [1479, 1253],
    [1920, 1080],
    [844, 390],
  ];
  for (const [w, h] of sizes) {
    const p = await browser.newPage({ viewport: { width: w, height: h } }),
      done = [];
    p.on("pageerror", (e) =>
      errors.push({ viewport: [w, h], message: e.message }),
    );
    p.on("response", (r) => {
      if (r.status() >= 400)
        errors.push({ viewport: [w, h], url: r.url(), status: r.status() });
    });
    await p.goto("http://127.0.0.1:18820/design/table-lab/index.html?v=5.2");
    await p.waitForFunction(() => window.TableLab);
    await p.evaluate(() => document.fonts.ready);
    const capture = async (name) =>
      p.screenshot({ path: `${out}/evidence/${name}-${w}.png` });
    const geometry = async (phase) => {
      const g = await p.evaluate(() => {
        const b = (e) => {
          const r = e.getBoundingClientRect();
          return {
            x: r.x,
            y: r.y,
            w: r.width,
            h: r.height,
            right: r.right,
            bottom: r.bottom,
          };
        };
        const group = [...document.querySelectorAll(".ingredient")].map(b),
          rail = document.querySelector("#hand-rail");
        return {
          heading: b(document.querySelector(".forge-mark")),
          sources: b(document.querySelector("#sources")),
          production: b(document.querySelector(".production")),
          ritual: b(document.querySelector(".ritual")),
          ingredients: group,
          primary: b(document.querySelector("#ingredients")),
          cat: b(document.querySelector("#catalyst-mount")),
          craft: b(document.querySelector(".craft-bottom")),
          handHeading: b(document.querySelector(".hand-heading")),
          journal: b(document.querySelector("#journal-open")),
          help: b(document.querySelector("#help")),
          card: b(document.querySelector("#hand-rail .card")),
          stacks: [...rail.querySelectorAll(".stack")].slice(0, 2).map(b),
          pages: [
            document.documentElement.scrollWidth,
            document.documentElement.scrollHeight,
          ],
          rings: document.querySelectorAll(".ritual-rings").length,
        };
      });
      fs.writeFileSync(
        `${out}/last-geometry.json`,
        JSON.stringify({ w, h, phase, g }, null, 2),
      );
      assert.equal(g.rings, 0);
      assert(g.pages[0] <= w && g.pages[1] <= h, `page overflow ${w}`);
      assert(g.heading.bottom <= g.sources.y + 1, "forge title overlaps cards");
      assert(
        g.sources.bottom <= g.production.bottom + 1,
        `forge outside its row ${w}`,
      );
      assert(Math.abs(g.card.w / g.card.h - 930 / 1692) < 0.002, "card aspect");
      assert(g.stacks[1].x - g.stacks[0].right >= 23, "hand gap");
      for (const c of g.ingredients) {
        assert(
          c.y >= g.ritual.y - 1 && c.bottom <= g.craft.y + 1,
          `ingredient overlaps commands/forge ${w}`,
        );
        assert(
          c.x >= g.primary.x - 1 && c.right <= g.primary.right + 1,
          `ingredient outside primary ${w}`,
        );
        assert(
          !(
            c.x < g.cat.right &&
            c.right > g.cat.x &&
            c.y < g.cat.bottom &&
            c.bottom > g.cat.y
          ),
          `catalyst overlap ${w}`,
        );
      }
      assert(
        Math.abs(
          (g.ingredients[0].x + g.ingredients.at(-1).right) / 2 -
            (g.primary.x + g.primary.w / 2),
        ) < 2,
        "ingredient group not centered",
      );
      assert(
        g.journal.y >= g.handHeading.y - 1 &&
          g.journal.bottom <= g.handHeading.bottom + 1,
        "journal outside heading",
      );
      done.push(phase + " geometry");
    };
    await geometry("two");
    await capture("table");
    await p.locator("#nav-atlas").click();
    assert(await p.locator(".atlas-coach").isVisible());
    await p.locator(".mystery-card").first().click();
    assert(await p.locator(".hint-panel").isVisible());
    await p.keyboard.press("Escape");
    await p.locator("#settings-open").click();
    await p.locator(".tester-controls summary").click();
    await p.locator("[data-rich]").click();
    await p.locator("#formula-size").click();
    await geometry("three");
    await capture("three");
    await p.locator("#formula-size").click();
    await p.locator("#nav-atlas").click();
    for (const name of ["elements", "life", "spirits", "plants"]) {
      await p.locator(`[data-atlas-page="${name}"]`).click();
      await capture(name);
      const arcs = await p.locator(".arc-progress").evaluateAll((a) =>
        a.map((e) => {
          const t = e.querySelector("b").getBoundingClientRect(),
            s = e.querySelector("svg").getBoundingClientRect();
          return [
            Math.abs(t.x + t.width / 2 - s.x - s.width / 2),
            Math.abs(t.y + t.height / 2 - s.y - s.height / 2),
          ];
        }),
      );
      assert(
        arcs.every((d) => d.every((n) => n < 1)),
        "arc alignment",
      );
    }
    done.push("four Atlas pages / hints / aligned arcs");
    await p.locator("[data-mastery]").click();
    await capture("mastery");
    assert(await p.locator(".mastery-summary").isVisible());
    await p.locator("[data-back-atlas]").click();
    await p.locator('[data-atlas-page="elements"]').click();
    await p.locator('[data-atlas-card="fire"]').click();
    await capture("inspect");
    assert(
      (await p.locator(".promotion-price").textContent()).includes(
        "Стоимость:",
      ),
    );
    await p.locator('[data-promote="fire"]').click();
    assert.equal(await p.evaluate(() => TableLab.snapshot().q.fire), 1);
    await p.locator(".inspect-stage").focus();
    await p.keyboard.press("ArrowRight");
    await p.waitForTimeout(150);
    await capture("rotated");
    await p.keyboard.press("Escape");
    done.push("inspector / keyboard rotation / promotion");
    await p.locator("#nav-atlas").click();
    await p.locator('[data-atlas-page="plants"]').click();
    await p.locator('[data-atlas-card="ivy"]').click();
    await p.locator('[data-use-catalyst="ivy"]').click();
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().catalyst.id),
      "ivy",
    );
    await p.locator("[data-dismiss-catalyst]").click();
    assert.equal(await p.evaluate(() => TableLab.snapshot().catalyst), null);
    done.push("helper equip / return");
    await p.locator("#journal-open").click();
    await capture("journal");
    await p.keyboard.press("Escape");
    await p.locator("#nav-world").click();
    await capture("world");
    await p.locator('[data-world-start="hearth"]').click();
    await capture("world-confirm");
    await p.locator("[data-world-return]").click();
    await p.locator('[data-world-start="hearth"]').click();
    const before = await p.evaluate(() => TableLab.snapshot().stock.fire[0]);
    await p.locator('[data-world-confirm="hearth"]').click();
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().stock.fire[0]),
      before - 3,
    );
    await capture("world-timer");
    await p.keyboard.press("Escape");
    done.push("world map / confirmation / once-only cost");
    await p.locator("#nav-business").click();
    await capture("orders");
    await p.locator("[data-sale-open]").click();
    await capture("sale");
    await p.locator('[data-sell-card="earth"]').first().click();
    await capture("sale-confirm");
    await p.locator('[data-sell-confirm="earth"]').click();
    await p.keyboard.press("Escape");
    done.push("orders / sale confirmation");
    await p.locator("#settings-open").click();
    await capture("settings");
    await p.locator("[data-table-motion]").click();
    assert(await p.locator("body.still-table").count());
    await p.keyboard.press("Escape");
    await p.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(
      await p
        .locator(".workbench")
        .evaluate((e) => getComputedStyle(e, "::before").animationName),
      "none",
    );
    done.push("settings / reduced motion");
    rows.push({ viewport: [w, h], passed: done });
    await p.close();
  }
  await browser.close();
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    `${out}/SURFACES.json`,
    JSON.stringify({ rows, errors }, null, 2),
  );
  console.log(
    `PASS ${rows.length} viewports; 2/3 formula geometry, all panels, rank/helper/world/sale controls`,
  );
})().catch((e) => {
  fs.writeFileSync(`${out}/SURFACES-FAILURE.txt`, e.stack);
  console.error(e);
  process.exit(1);
});
