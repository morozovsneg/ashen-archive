const { chromium } = require("E:/-ashen-archive/node_modules/playwright");
const fs = require("node:fs"),
  cp = require("node:child_process"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = "E:/-ashen-archive",
  dir = root + "/audit/2026-11-30-ui";
fs.mkdirSync(dir + "/evidence", { recursive: true });
const base = {};
for (const f of [
  "index.html",
  "table.css",
  "release.css",
  "table.js",
  "catalog.js",
])
  base[f] = cp.execFileSync("git", ["show", "858d963:design/table-lab/" + f], {
    cwd: root,
    encoding: "utf8",
  });
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const report = {
    method:
      "Controlled Edge cursor paths in CSS pixels; not human travel/time or physical phone",
    geometry: [],
    routes: [],
    screens: [],
    issues: [],
  };
  async function page(w, h, baseline = false) {
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    if (baseline)
      await p.route("**/design/table-lab/*", (route) => {
        const f = new URL(route.request().url()).pathname.split("/").pop();
        return base[f]
          ? route.fulfill({
              body: base[f],
              contentType: f.endsWith(".js")
                ? "text/javascript"
                : f.endsWith(".css")
                  ? "text/css"
                  : "text/html",
            })
          : route.continue();
      });
    await p.goto("http://127.0.0.1:18820/design/table-lab/index.html?v=4.3");
    await p.evaluate(() => document.fonts.ready);
    return p;
  }
  for (const [w, h] of [
    [320, 568],
    [509, 645],
    [789, 911],
    [907, 1253],
    [1203, 1253],
    [1479, 1253],
    [1920, 1080],
  ]) {
    const p = await page(w, h);
    for (const count of [2, 3]) {
      if (count === 3) {
        await p.locator("#settings-open").click();
        await p.locator(".tester-controls summary").click();
        await p.locator("[data-rich]").click();
        await p.locator("#formula-size").click();
      }
      const g = await p.evaluate(() => {
        const slots = [...document.querySelectorAll("[data-slot]")].map((e) =>
            e.getBoundingClientRect(),
          ),
          r = document.querySelector(".ritual").getBoundingClientRect(),
          aux =
            innerWidth > 700
              ? parseFloat(
                  getComputedStyle(document.querySelector(".production"))
                    .paddingRight,
                )
              : 0;
        return {
          center: (slots[0].left + slots.at(-1).right) / 2,
          expected: r.left + (r.width - aux) / 2,
          aux,
          slots: slots.map((s) => ({ left: s.left, right: s.right })),
          cat: document
            .querySelector("#catalyst-mount")
            .getBoundingClientRect()
            .toJSON(),
        };
      });
      assert(
        Math.abs(g.center - g.expected) < 2,
        JSON.stringify({ w, count, g }),
      );
      assert(
        g.cat.left >= g.slots.at(-1).right - 1,
        JSON.stringify({ w, count, g }),
      );
      report.geometry.push({ viewport: [w, h], count, ...g });
      await p.screenshot({ path: dir + `/evidence/table-${w}-${count}.png` });
    }
    await p.close();
  }
  for (const baseline of [true, false]) {
    const p = await page(1479, 1253, baseline);
    await p.addInitScript(() => {});
    await p.evaluate(() => {
      window.cursor = {
        moves: [],
        downs: [],
        distance: 0,
        last: { x: 739, y: 626 },
      };
      document.addEventListener(
        "pointermove",
        (e) => {
          const q = window.cursor;
          q.distance += Math.hypot(e.clientX - q.last.x, e.clientY - q.last.y);
          q.last = { x: e.clientX, y: e.clientY };
          q.moves.push([e.clientX, e.clientY]);
        },
        true,
      );
      document.addEventListener(
        "pointerdown",
        (e) =>
          window.cursor.downs.push({
            x: e.clientX,
            y: e.clientY,
            target:
              e.target.closest("button")?.getAttribute("aria-label") ||
              e.target.textContent.slice(0, 40),
          }),
        true,
      );
    });
    await p.mouse.move(739, 626);
    const steps = [];
    const click = async (s) => {
      const l = p.locator(s).last();
      await l.scrollIntoViewIfNeeded();
      const r = await l.boundingBox();
      await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 12 });
      await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
      steps.push(s);
    };
    await click("#collect");
    const a = await p.locator('[data-hand="water"]').boundingBox(),
      z = await p.locator('[data-source="0"]').boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2, { steps: 12 });
    await p.mouse.down();
    await p.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 20 });
    await p.mouse.up();
    if (await p.locator("[data-collect-replace]").count())
      await click("[data-collect-replace]");
    for (const ids of [
      ["fire", "earth"],
      ["fire", "water"],
      ["water", "earth"],
      ["earth", "air"],
      ["water", "air"],
    ]) {
      for (const id of ids) await click(`[data-hand="${id}"]`);
      await click("#craft");
      await p.locator(".inspector").waitFor();
      await click(".inspector .panel-actions [data-close]");
    }
    await click("#nav-atlas");
    await click('[data-atlas-card="fire"]');
    await click("[data-promote]");
    await click(".inspector .panel-actions [data-close]");
    await click("#nav-world");
    await click('[data-world-start="hearth"]');
    await click("[data-world-confirm]");
    await p.waitForTimeout(4300);
    const state = await p.evaluate(() => TableLab.snapshot());
    const metrics = await p.evaluate(() => window.cursor);
    report.routes.push({
      version: baseline ? "858d963" : "candidate",
      steps,
      ...metrics,
      final: {
        seen: state.seen,
        worldDone: state.worldDone,
        fire: state.stock.fire,
      },
    });
    await p.screenshot({
      path: dir + `/evidence/route-${baseline ? "before" : "after"}.png`,
    });
    await p.close();
  }
  const p = await page(1479, 1253);
  await p.locator("#settings-open").click();
  await p.locator(".tester-controls summary").click();
  await p.locator("[data-debug-low]").click();
  await p.screenshot({ path: dir + "/evidence/low-stock.png" });
  const animation = p;
  await animation.evaluate(() =>
    document.getAnimations().forEach((a) => {
      a.pause();
      a.currentTime = 0;
    }),
  );
  const phase0 = await p.screenshot();
  await animation.evaluate(() =>
    document.getAnimations().forEach((a) => {
      if (a.animationName === "table-ornament-breathe") a.currentTime = 7000;
    }),
  );
  const phase1 = await p.screenshot();
  fs.writeFileSync(dir + "/evidence/background-dim.png", phase0);
  fs.writeFileSync(dir + "/evidence/background-bright.png", phase1);
  report.background = await p.evaluate(
    async ([a, b]) => {
      const imgs = await Promise.all(
        [a, b].map(
          (src) =>
            new Promise((res) => {
              const im = new Image();
              im.onload = () => res(im);
              im.src = "data:image/png;base64," + src;
            }),
        ),
      );
      const c = document.createElement("canvas");
      c.width = imgs[0].width;
      c.height = imgs[0].height;
      const x = c.getContext("2d");
      x.drawImage(imgs[0], 0, 0);
      const first = x.getImageData(0, 0, c.width, c.height).data;
      x.drawImage(imgs[1], 0, 0);
      const last = x.getImageData(0, 0, c.width, c.height).data;
      let sum = 0,
        n = 0,
        max = 0;
      for (let y = 120; y < c.height - 50; y += 3)
        for (let xx = 85; xx < 200; xx += 3) {
          const k = (y * c.width + xx) * 4;
          for (let j = 0; j < 3; j++) {
            const d = Math.abs(first[k + j] - last[k + j]);
            sum += d;
            max = Math.max(max, d);
            n++;
          }
        }
      return {
        sample: "left table ornament region excluding cards",
        meanChannelDifference: sum / n,
        maxChannelDifference: max,
      };
    },
    [phase0.toString("base64"), phase1.toString("base64")],
  );
  assert(report.background.maxChannelDifference > 5);
  await p.emulateMedia({ reducedMotion: "reduce" });
  report.background.reducedMotion = await p
    .locator(".workbench")
    .evaluate((e) => getComputedStyle(e, "::before").animationName);
  assert.equal(report.background.reducedMotion, "none");
  await p.close();
  fs.writeFileSync(dir + "/MEASUREMENTS.json", JSON.stringify(report, null, 2));
  await browser.close();
  console.log({
    routes: report.routes.map((r) => ({
      version: r.version,
      pixels: r.distance,
      clicks: r.downs.length,
      seen: r.final.seen.length,
      world: r.final.worldDone,
    })),
    background: report.background,
  });
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
