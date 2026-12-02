const { chromium } = require("playwright");
const root = require("node:path").resolve(__dirname, "../..");
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const E = require(root + "/next/engine.js"),
  S = require(root + "/next/storage.js");
const dir = __dirname;
const url = process.env.ASHEN_URL || "http://127.0.0.1:18820/game.html?v=5.4.4";
const password = process.env.ASHEN_DEV_PASSWORD;
assert(password, "Provide test password through environment");
fs.mkdirSync(dir + "/evidence", { recursive: true });
const backupKey = S.key + ".developer-backup";
async function ready(p) {
  await p.waitForFunction(
    () =>
      window.TableLab && !document.body.classList.contains("assets-pending"),
    null,
    { timeout: process.env.ASHEN_URL ? 90000 : 30000 },
  );
  await p.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
}
async function snap(p) {
  return p.evaluate(() => TableLab.snapshot());
}
async function developer(p) {
  await p.locator("#settings-open").click();
  await p.locator("[data-developer-open]").click();
}
async function unlock(p) {
  await developer(p);
  if (await p.locator("#developer-password").count()) {
    await p.locator("#developer-password").fill(password);
    await p.locator("#developer-login [type=submit]").click();
  }
  await p.locator("[data-developer-action=cards]").waitFor();
}
async function action(p, id) {
  await p.locator(`[data-developer-action=${id}]`).click();
  await p.locator("[data-developer-confirm]").click();
  try {
    await ready(p);
  } catch (e) {
    await p.screenshot({ path: dir + "/evidence/loading-failure.png" });
    fs.writeFileSync(
      dir + "/LOADING_FAILURE.json",
      JSON.stringify(
        await p.evaluate(() => ({
          loader: document.querySelector("#asset-loader")?.innerText,
          images: [...document.images]
            .filter((i) => !i.complete || !i.naturalWidth)
            .map((i) => ({ src: i.src, complete: i.complete })),
          seen: TableLab.snapshot().seen.length,
        })),
        null,
        2,
      ),
    );
    throw e;
  }
}
async function pulse(p) {
  return p.locator("#formula-size").evaluate((e) => ({
    hidden: e.hidden,
    active: e.classList.contains("needs-introduction"),
    animation: getComputedStyle(e, "::after").animationName,
    opacity: getComputedStyle(e, "::after").opacity,
  }));
}
async function seed(c, state) {
  await c.addInitScript(
    ({ key, raw }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
    },
    { key: S.key, raw: S.encode(state, {}) },
  );
}
const errors = [],
  checks = [];
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    for (const [w, h] of process.env.ASHEN_URL
      ? [[1280, 800]]
      : [
          [1280, 800],
          [390, 844],
          [320, 568],
        ]) {
      const c = await browser.newContext({
        viewport: { width: w, height: h },
        acceptDownloads: true,
      });
      const p = await c.newPage();
      p.on("pageerror", (e) => errors.push(String(e)));
      p.on("requestfailed", (r) =>
        fs.appendFileSync(
          dir + "/network.log",
          r.url() + " " + r.failure()?.errorText + "\n",
        ),
      );
      p.on("response", (r) => {
        if (r.status() >= 400)
          fs.appendFileSync(
            dir + "/network.log",
            r.status() + " " + r.url() + "\n",
          );
      });
      await p.goto(url);
      await ready(p);
      assert.equal((await pulse(p)).hidden, true);
      await developer(p);
      assert.equal(
        await p.locator(".coach-box").count(),
        0,
        "coach suspended while settings are open",
      );
      await p.locator("#developer-password").fill("incorrect");
      await p.locator("#developer-login [type=submit]").click();
      await p
        .locator("#developer-error")
        .filter({ hasText: "Неверный пароль" })
        .waitFor();
      assert.equal((await snap(p)).seen.length, 4);
      assert.equal(
        await p.evaluate((k) => localStorage.getItem(k), backupKey),
        null,
      );
      assert.equal(await p.locator("#developer-password").inputValue(), "");
      await p.locator("#developer-password").fill(password);
      await p.locator("#developer-password").press("Enter");
      await p.locator("[data-developer-action=cards]").waitFor();
      await p.screenshot({ path: dir + `/evidence/developer-${w}.png` });
      assert(
        await p
          .locator(".developer-panel")
          .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
        "panel has no horizontal overflow",
      );
      await p.locator("[data-developer-action=cards]").click();
      await p.locator("[data-developer-open]").click();
      assert.equal((await snap(p)).seen.length, 4, "cancel keeps cards");
      assert.equal((await snap(p)).tutorial.step, 0);
      await action(p, "tutorial");
      assert.equal((await snap(p)).tutorial, null);
      const initialBackup = S.decode(
        await p.evaluate((k) => localStorage.getItem(k), backupKey),
      );
      assert.equal(initialBackup.ui.tutorial.step, 0);
      assert.equal(initialBackup.state.stock.fire[0], 4);
      await unlock(p);
      await action(p, "cards");
      const all = await snap(p);
      assert.equal(all.seen.length, 55);
      assert(Object.values(all.records).every((q) => q === 3));
      assert.equal(all.stock.fire[0], 200);
      assert.equal(all.worldDone.length, 0, "opening cards preserves world");
      const before = await pulse(p);
      assert.equal(before.hidden, false);
      assert.equal(before.active, true);
      assert.equal(before.animation, "formula-size-attention");
      await p.waitForTimeout(380);
      assert.notEqual(
        (await pulse(p)).opacity,
        before.opacity,
        "glow changes opacity",
      );
      await p.locator("#formula-size").click();
      assert.equal((await snap(p)).inputs.length, 3);
      assert.equal((await pulse(p)).active, false);
      await p.locator("#formula-size").click();
      assert.equal((await snap(p)).inputs.length, 2);
      assert.equal((await pulse(p)).active, false);
      await p.reload();
      await ready(p);
      assert.equal(
        (await pulse(p)).active,
        false,
        "first click survives reload",
      );
      await developer(p);
      await p.locator("#developer-password").waitFor();
      await p.locator("#developer-password").fill(password);
      await p.locator("#developer-login [type=submit]").click();
      await p.locator("[data-developer-action=low]").waitFor();
      await action(p, "low");
      assert.equal((await snap(p)).stock.fire[0], 2);
      assert.equal((await snap(p)).stock.earth[0], 1);
      const lowBackup = await p.evaluate(
        (k) => localStorage.getItem(k),
        backupKey,
      );
      assert.equal(S.decode(lowBackup).state.stock.fire[0], 200);
      await p.waitForTimeout(2200);
      assert.equal(
        await p.evaluate((k) => localStorage.getItem(k), backupKey),
        lowBackup,
        "autosave preserves developer backup",
      );
      await unlock(p);
      await p.locator("[data-developer-action=restore]").click();
      await p.locator("[data-developer-open]").click();
      assert.equal((await snap(p)).stock.fire[0], 2);
      const download = p.waitForEvent("download"),
        reload = p.waitForEvent("load");
      await p.locator("[data-developer-action=restore]").click();
      await p.locator("[data-developer-confirm]").click();
      await download;
      await reload;
      await ready(p);
      assert.equal((await snap(p)).stock.fire[0], 200);
      assert.equal((await pulse(p)).active, false);
      await unlock(p);
      await action(p, "world");
      const world = await snap(p);
      assert.equal(world.worldDone.length, 4);
      assert.equal(world.thirdUnlocked, true);
      await unlock(p);
      await p.locator("[data-developer-lock]").click();
      await p.locator("[data-developer-open]").click();
      await p.locator("#developer-password").waitFor();
      const stored = await p.evaluate(() => JSON.stringify(localStorage));
      assert(!stored.includes(password), "password is never persisted");
      checks.push({
        viewport: [w, h],
        wrongPassword: true,
        cancel: true,
        allCards: true,
        skipTutorial: true,
        worldChapter: true,
        lowStock: true,
        backupRestore: true,
        backupSurvivesAutosave: true,
        reloadLocks: true,
        pulseFirstClickAndReload: true,
      });
      await c.close();
    }
    const c = await browser.newContext({
        viewport: { width: 731, height: 1253 },
        reducedMotion: "reduce",
      }),
      p = await c.newPage();
    const state = E.create();
    for (const id of E.content.elements.slice(0, 16)) {
      state.seen.add(id);
      state.records[id] = 0;
      state.stock[id][0] = 10;
    }
    state.tutorial = null;
    await seed(c, state);
    await p.goto(url);
    await ready(p);
    assert.equal((await pulse(p)).active, true);
    assert.equal((await pulse(p)).animation, "none");
    await p.screenshot({ path: dir + "/evidence/reduced-motion.png" });
    await c.close();
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      dir + (process.env.ASHEN_URL ? "/DEV_UI.json" : "/DEV_UI.json"),
      JSON.stringify({ url, checks, reducedMotion: true, errors }, null, 2),
    );
    console.log(
      JSON.stringify({ checks: checks.length, reducedMotion: true, errors }),
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
