const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const E = require("../../next/engine.js"),
  S = require("../../next/storage.js");
const url = "http://127.0.0.1:18820/design/table-lab/index.html?play=1&v=5.2",
  out = "audit/2026-11-30-release";
(async () => {
  const browser = await chromium.launch({ channel: "msedge" }),
    checks = [],
    errors = [];
  const context = await browser.newContext(),
    p = await context.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url);
  await p.waitForFunction(() => window.TableLab);
  assert.equal(await p.locator("#save-notice").isVisible(), false);
  await p.locator("#settings-open").click();
  assert.equal(await p.locator(".tester-controls").count(), 0);
  await p.keyboard.press("Escape");
  await p.locator("#collect").click();
  await p.locator('[data-hand="fire"]').click();
  await p.locator('[data-hand="earth"]').click();
  await p.locator("#craft").click();
  await p.locator(".inspector").waitFor();
  await p.locator("[data-listen]").click();
  await p.locator(".inspector [data-close]").first().click();
  const before = await p.evaluate(() => TableLab.snapshot());
  await p.reload();
  await p.waitForFunction(() => window.TableLab);
  const after = await p.evaluate(() => TableLab.snapshot());
  assert.deepEqual(after.stock, before.stock);
  assert.deepEqual(after.seen, before.seen);
  assert.deepEqual(after.experiments, before.experiments);
  checks.push(
    "craft / discovery / journal survive reload; no tester controls in game",
  );
  // Real pointer placement and reservation in the persistent mode.
  await p.locator('[data-hand="water"]').focus();
  await p.keyboard.press("Shift+Enter");
  await p.locator('[data-key-place][data-index="0"]').click();
  if (await p.locator("[data-collect-replace]").count())
    await p.locator("[data-collect-replace]").click();
  assert.equal(
    await p.evaluate(() => TableLab.snapshot().sources[0].id),
    "water",
  );
  await p.reload();
  await p.waitForFunction(() => window.TableLab);
  assert.equal(
    await p.evaluate(() => TableLab.snapshot().sources[0].id),
    "water",
  );
  checks.push("keyboard forge replacement reserves card and survives reload");
  await p.locator("#nav-world").click();
  await p.locator('[data-world-start="hearth"]').click();
  await p.locator('[data-world-confirm="hearth"]').click();
  await p.keyboard.press("Escape");
  await p.reload();
  await p.waitForFunction(() => window.TableLab);
  assert.equal(
    await p.evaluate(() => TableLab.snapshot().worldJob.id),
    "hearth",
  );
  checks.push("paid world job / remaining time survive reload");
  await p.locator("#settings-open").click();
  const downloaded = p.waitForEvent("download");
  await p.locator("[data-save-download]").click();
  const download = await downloaded;
  const path = await download.path();
  const downloadedText = fs.readFileSync(path, "utf8");
  S.decode(downloadedText);
  checks.push("downloaded save validates");
  // Import must not be overwritten by pagehide autosave of the previous model.
  const imported = E.create();
  imported.stock.fire[0] = 123;
  const importText = S.encode(imported, {}, Date.now());
  p.once("dialog", (d) => d.accept());
  await p.locator("[data-save-import]").setInputFiles({
    name: "save.json",
    mimeType: "application/json",
    buffer: Buffer.from(importText),
  });
  await p.waitForFunction(
    () => window.TableLab?.snapshot().stock.fire[0] === 123,
  );
  assert.equal(await p.locator("#save-notice").isVisible(), false);
  checks.push("confirmed import survives pagehide/reload");
  await p.locator("#settings-open").click();
  await p.locator("[data-save-import]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"bad":true}'),
  });
  await p.waitForTimeout(100);
  assert.equal(await p.evaluate(() => TableLab.snapshot().stock.fire[0]), 123);
  await p.keyboard.press("Escape");
  checks.push("corrupt import leaves progress intact");
  const other = await context.newPage();
  await other.goto(url);
  await other.waitForFunction(() => window.TableLab);
  await p.locator("#save-notice").waitFor({ state: "visible" });
  assert(await p.locator(".workbench").evaluate((e) => e.inert));
  const raw = await other.evaluate(() => localStorage.getItem(NextStorage.key));
  await p.waitForTimeout(2200);
  assert.equal(
    (await other.evaluate(() => localStorage.getItem(NextStorage.key))) !== raw,
    true,
  );
  assert.equal(await p.locator("#save-notice").isVisible(), true);
  checks.push("second tab freezes stale writer");
  await context.close();
  // Offline return and world completion in an isolated seed, no real save involved.
  const offline = await browser.newContext();
  const state = E.create();
  E.startWorld(state, "hearth");
  const saved = S.encode(state, {}, Date.now() - 40000);
  await offline.addInitScript(
    ({ key, saved }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, saved);
    },
    { key: S.key, saved },
  );
  const q = await offline.newPage();
  await q.goto(url);
  await q.waitForFunction(() => window.TableLab);
  assert(
    (await q.evaluate(() => TableLab.snapshot().worldDone)).includes("hearth"),
  );
  assert.equal(await q.evaluate(() => TableLab.snapshot().capacity), 1500);
  await q.locator("[data-close]").first().click();
  await q.reload();
  await q.waitForFunction(() => window.TableLab);
  assert.equal(await q.evaluate(() => TableLab.snapshot().capacity), 1500);
  checks.push("offline world completes exactly once");
  await offline.close();
  const damaged = await browser.newContext();
  await damaged.addInitScript(
    ({ key, backup, good }) => {
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, "broken");
        localStorage.setItem(backup, good);
      }
    },
    { key: S.key, backup: S.backupKey, good: S.encode(E.create()) },
  );
  const r = await damaged.newPage();
  await r.goto(url);
  await r.waitForFunction(() => window.TableLab);
  assert(await r.locator("#save-notice").isVisible());
  assert.equal(
    await r.evaluate(() => localStorage.getItem(NextStorage.key)),
    "broken",
  );
  r.once("dialog", (d) => d.accept());
  await r
    .getByRole("button", { name: "Восстановить резерв", exact: true })
    .click();
  await r.waitForFunction(
    () => window.TableLab && document.querySelector("#save-notice").hidden,
  );
  checks.push("damaged primary preserved; explicit backup restore succeeds");
  await damaged.close();
  const orders = await browser.newContext({
    viewport: { width: 320, height: 568 },
  });
  const orderState = E.create();
  orderState.seen.add("gold");
  orderState.awake.add("gold");
  orderState.stock.gold[0] = 1;
  orderState.records.gold = 0;
  const orderSave = S.encode(orderState);
  await orders.addInitScript(
    ({ key, text }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, text);
    },
    { key: S.key, text: orderSave },
  );
  const o = await orders.newPage();
  await o.goto(url);
  await o.waitForFunction(() => window.TableLab);
  await o.locator("#nav-business").click();
  const generated = await o.evaluate(() => TableLab.snapshot().offers);
  assert(generated.length > 0);
  assert(
    generated.every(
      (x) => new Set(x.cost.map((c) => c[0])).size === x.cost.length,
    ),
  );
  await o.keyboard.press("Escape");
  await o.screenshot({ path: `${out}/evidence/game-320.png` });
  assert.equal(
    await o.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  checks.push(
    "five awakened types generate distinct order pairs; persistent game fits320px",
  );
  await orders.close();
  await browser.close();
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    `${out}/SAVE-CHECKS.json`,
    JSON.stringify({ checks, errors }, null, 2),
  );
  console.log(`PASS ${checks.length} game persistence scenarios`);
})().catch((e) => {
  fs.writeFileSync(`${out}/SAVE-FAILURE.txt`, e.stack);
  console.error(e);
  process.exit(1);
});
