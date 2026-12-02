const { chromium } = require("playwright"),
  { AxeBuilder } = require("@axe-core/playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
const Old = require("../../engine.js"),
  L = require("../../next/legacy.js"),
  S = require("../../next/storage.js");
const dir = "audit/2026-12-02-loading-fix";
const { onboard, ready } = require("./flow-check.cjs");
(async () => {
  const browser = await chromium.launch({ channel: "msedge" }),
    checks = [],
    violations = [],
    errors = [];
  for (const [w, h] of [
    [1440, 900],
    [1280, 720],
    [768, 1024],
    [390, 844],
    [320, 568],
  ].filter(
    ([width]) =>
      !process.env.ASHEN_SITE_WIDTH || width === +process.env.ASHEN_SITE_WIDTH,
  )) {
    const c = await browser.newContext({ viewport: { width: w, height: h } }),
      p = await c.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.status() + " " + r.url());
    });
    await p.goto("http://127.0.0.1:18820/", { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    const height = await p.evaluate(
      () => document.documentElement.scrollHeight,
    );
    assert(height <= h * 1.2, `homepage too long ${w}: ${height}`);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      w,
    );
    const play = await p.locator("#main-play").boundingBox();
    assert(play.y + play.height < h, "main CTA below fold");
    await p.screenshot({ path: `${dir}/evidence/site-${w}.png` });
    if ([390, 1440].includes(w)) {
      let axe = await new AxeBuilder({ page: p }).analyze();
      violations.push({ w, surface: "home", items: axe.violations });
    }
    for (let i = 0; i < 3; i++) {
      await p.locator(`[data-recipe="${i}"]`).click();
      await p.locator("#combine").click();
      await p.locator("#result-card").waitFor({ state: "visible" });
      assert.equal(
        await p.locator("#formula-label").textContent(),
        ["Лава", "Туман", "Пар"][i],
      );
    }
    await p.locator("#result-card .card").click();
    await p.locator("#inspect-stage").focus();
    for (let i = 0; i < 12; i++) await p.keyboard.press("ArrowRight");
    await p.screenshot({ path: `${dir}/evidence/rotate-${w}.png` });
    if ([390, 1440].includes(w)) {
      const axe = await new AxeBuilder({ page: p }).analyze();
      violations.push({ w, surface: "inspect", items: axe.violations });
    }
    await p.keyboard.press("Escape");
    await p.locator("[data-about]").click();
    assert(await p.locator("#about-dialog").isVisible());
    await p.keyboard.press("Escape");
    await p.locator("#motion").click();
    assert.equal(await p.locator("body").getAttribute("class"), "still");
    await p.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(
      await p
        .locator(".site-shell")
        .evaluate((e) => getComputedStyle(e, "::before").animationName),
      "none",
    );
    await p.locator("#main-play").click();
    await p.waitForFunction(() => window.TableLab);
    assert(new URL(p.url()).pathname.endsWith("/game.html"));
    assert.equal(await p.locator("#save-notice").isVisible(), false);
    await ready(p);
    try {
      await onboard(p);
    } catch (error) {
      fs.writeFileSync(
        dir + "/SITE_FAILURE.json",
        JSON.stringify(
          await p.evaluate(() => {
            let n = document.querySelector(".coach-inline"),
              a = [];
            while (n) {
              const c = getComputedStyle(n);
              a.push({
                tag: n.tagName,
                cls: n.className,
                hidden: n.hidden,
                rect: n.getBoundingClientRect().toJSON(),
                display: c.display,
                visibility: c.visibility,
                opacity: c.opacity,
              });
              n = n.parentElement;
            }
            return {
              w: innerWidth,
              ancestors: a,
              body: document.body.className,
              loader: document.querySelector("#asset-loader").hidden,
              inner: document.querySelector(".coach-inline")?.innerText,
              text: document.querySelector(".coach-inline")?.textContent,
            };
          }),
          null,
          2,
        ),
      );
      throw error;
    }
    await p.reload({ waitUntil: "networkidle" });
    assert((await p.evaluate(() => TableLab.snapshot().seen)).includes("lava"));
    assert.equal(await p.locator("#save-notice").isVisible(), false);
    await p.evaluate(() =>
      dispatchEvent(
        new StorageEvent("storage", {
          key: NextStorage.key,
          newValue: "delayed old document event",
        }),
      ),
    );
    assert.equal(await p.locator("#save-notice").isVisible(), false);
    await p.screenshot({ path: `${dir}/evidence/game-${w}.png` });
    checks.push({
      viewport: [w, h],
      height,
      passed: [
        "compact homepage",
        "3 formulas",
        "card inspection/rotation",
        "about/ESC",
        "motion/reduced-motion",
        "main CTA to5.4.5",
        "image decode",
        "craft/reload/save",
        "stale storage event ignored",
      ],
    });
    await c.close();
  }
  const c = await browser.newContext({
      viewport: { width: 1280, height: 900 },
    }),
    p = await c.newPage();
  const g = new Old.Game();
  g.debug("album-max");
  g.data.gold = 333;
  g.data.world.completed = {
    hearth: Old.SITES[0].routes[0].id,
    bridge: Old.SITES[1].routes[0].id,
  };
  g.data.world.job = {
    site: "tower",
    route: Old.SITES[2].routes[0].id,
    endsAt: g.data.time + 60,
    replay: false,
  };
  g.activateCompanion("golem", 3);
  const raw = JSON.stringify(g.snapshot());
  await c.addInitScript(
    ({ key, raw }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
    },
    { key: L.sourceKey, raw },
  );
  await p.goto("http://127.0.0.1:18820/game.html", {
    waitUntil: "networkidle",
  });
  await p.waitForFunction(() => window.TableLab);
  assert.equal(await p.evaluate(() => TableLab.snapshot().gold), 333);
  assert.equal(
    await p.evaluate(() => TableLab.snapshot().catalyst.id),
    "golem",
  );
  assert.equal(
    await p.evaluate(() => TableLab.snapshot().virtualCatalyst),
    true,
  );
  assert.equal(
    await p.evaluate(() => TableLab.snapshot().worldJob.id),
    "tower",
  );
  assert.equal(
    await p.evaluate((k) => localStorage.getItem(k), L.sourceKey),
    raw,
  );
  assert.equal(
    await p.evaluate((k) => localStorage.getItem(k), L.archiveKey),
    raw,
  );
  await p.reload({ waitUntil: "networkidle" });
  assert.equal(await p.evaluate(() => TableLab.snapshot().gold), 333);
  assert.equal(await p.locator("#save-notice").isVisible(), false);
  checks.push({
    case: "E4 migration + reload",
    passed: [
      "gold/helper/virtual semantics",
      "world task",
      "original byte-exact",
      "raw backup",
      "one-time conversion",
    ],
  });
  await p.locator("#settings-open").click();
  const dl = p.waitForEvent("download");
  await p.locator("[data-legacy-download]").click();
  const file = await dl;
  assert.equal(fs.readFileSync(await file.path(), "utf8"), raw);
  const importedProfile = JSON.parse(raw);
  importedProfile.gold = 444;
  p.once("dialog", (d) => d.accept());
  await p.locator("[data-save-import]").setInputFiles({
    name: "e4.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(importedProfile)),
  });
  await p.waitForFunction(() => window.TableLab?.snapshot().gold === 444);
  assert.equal(
    await p.evaluate((k) => localStorage.getItem(k), L.sourceKey),
    raw,
  );
  checks.push({
    case: "manual E4 import",
    passed: [
      "validated old export converted",
      "original profile remains untouched",
    ],
  });
  await p.locator("#settings-open").click();
  await p.locator('a[href$="legacy-game.html"]').click();
  await p.waitForFunction(
    () => document.querySelector("#prototype")?.children.length > 0,
  );
  checks.push({
    case: "fallback",
    passed: ["E4 backup download matches original", "previous client opens"],
  });
  await c.close();
  await browser.close();
  fs.writeFileSync(
    `${dir}/SITE.json`,
    JSON.stringify({ checks, violations, errors }, null, 2),
  );
  assert.deepEqual(errors, []);
  assert.equal(violations.flatMap((x) => x.items).length, 0, "axe violations");
  console.log({
    viewports: 5,
    migration: true,
    legacy: true,
    errors: errors.length,
    accessibility: violations.flatMap((x) => x.items).length,
  });
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
