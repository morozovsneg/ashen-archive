const { chromium } = require("playwright"),
  fs = require("fs"),
  assert = require("assert/strict");
const root = require("path").resolve(__dirname, "../.."),
  E = require(root + "/next/engine.js"),
  S = require(root + "/next/storage.js"),
  dir = root + "/audit/2026-12-02-loading-fix";
fs.mkdirSync(dir + "/evidence", { recursive: true });
async function ready(p) {
  await p.waitForFunction(
    () =>
      window.TableLab && !document.body.classList.contains("assets-pending"),
  );
  await p.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
}
async function point(p, loc) {
  await p.waitForFunction((selector) => {
    const e = document.querySelector(selector);
    if (!e) return false;
    const r = e.getBoundingClientRect();
    return e.contains(
      document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
    );
  }, loc);
  await p.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );

  const diag = await p.locator(loc).evaluate((e) => {
    const r = e.getBoundingClientRect(),
      at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return {
      r: r.toJSON(),
      hit: at?.outerHTML.slice(0, 200),
      anc: [...e.parentElement.parentElement.children].map((n) => ({
        tag: n.className,
        r: n.getBoundingClientRect().toJSON(),
      })),
      pending: document.body.className,
    };
  });
  if (
    !(await p.locator(loc).evaluate((e) => {
      const r = e.getBoundingClientRect();
      return e.contains(
        document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
      );
    }))
  ) {
    console.log(JSON.stringify(diag));
    await p.screenshot({ path: dir + "/evidence/covered.png" });
  }

  const r = await p.locator(loc).boundingBox();
  assert(
    r &&
      r.x >= 0 &&
      r.y >= 0 &&
      r.x + r.width <= (await p.evaluate(() => innerWidth)) + 1 &&
      r.y + r.height <= (await p.evaluate(() => innerHeight)) + 1,
    loc + " fully fits",
  );
  assert(
    await p.locator(loc).evaluate((e) => {
      let r = e.getBoundingClientRect(),
        at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return e.contains(at);
    }),
    loc + " is not covered",
  );
}
async function drag(p, id, to) {
  await p.locator(`[data-hand="${id}"]`).scrollIntoViewIfNeeded();
  const a = await p.locator(`[data-hand="${id}"]`).boundingBox(),
    b = await p.locator(to).boundingBox();
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await p.mouse.down();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 18 });
  await p.mouse.up();
}
async function onboard(p, w = p.viewportSize().width) {
  await p.locator("[data-coach-next]").click();
  await drag(p, "fire", '[data-slot="0"]');
  await p.locator('[data-hand="earth"]').dblclick({ delay: 80 });
  await p.waitForFunction(
    () =>
      document.querySelector(".coach-box")?.textContent.includes("до 2") &&
      !!document.querySelector(".coach-ring"),
  );
  assert(!(await p.locator(".coach-box").innerText()).includes("Enter"));
  await ready(p);
  const ring = await p.locator(".coach-ring").boundingBox(),
    stepper = await p.locator(".stepper").boundingBox();
  assert(ring.width >= stepper.width);
  assert((await p.locator(".coach-box").innerText()).includes("до 2"));
  await p.locator("#plus").click();
  await p.locator("#craft").click();
  await p.locator("[data-listen]").waitFor();
  await ready(p);
  if (!(await p.locator(".coach-inline").innerText()).includes("вращать")) {
    await p.screenshot({ path: dir + "/evidence/flow-failure.png" });
    fs.writeFileSync(
      dir + "/FLOW_FAILURE.json",
      JSON.stringify(
        await p.evaluate(() => ({
          body: document.body.className,
          coach: document.querySelector(".coach-inline")?.outerHTML,
          tutorial: TableLab.snapshot().tutorial,
          loader: document.querySelector("#asset-loader")?.innerText,
        })),
        null,
        2,
      ),
    );
  }
  assert((await p.locator(".coach-inline").innerText()).includes("вращать"));
  await point(p, "[data-listen]");
  await p.screenshot({ path: dir + `/evidence/rotate-${w}.png` });
  await p.locator("[data-listen]").click();
  await p.waitForFunction(() =>
    document
      .querySelector(".coach-inline")
      ?.textContent.includes("История открыта"),
  );
  await point(p, ".inspector .panel-actions [data-close]");
  assert(
    await p
      .locator(".inspector .panel-actions [data-close]")
      .evaluate((e) => e.classList.contains("primary")),
  );
  await p.screenshot({ path: dir + `/evidence/story-${w}.png` });
  await p.locator(".inspector .panel-actions [data-close]").click();
  assert(
    (await p.locator(".coach-box").innerText()).includes("Осталось 2 карты"),
  );
  await p.locator("[data-coach-next]").click();
  await drag(p, "fire", '[data-source="0"]');
  await drag(p, "earth", '[data-source="1"]');
  await p.locator("#progress-open").click();
  await ready(p);
  await point(p, ".atlas-panel-v2 [data-close]");
  const initial = await p
    .locator(".atlas-panel-v2")
    .evaluate((e) => e.scrollTop);
  await p.mouse.move(w / 2, 300);
  await p.mouse.wheel(0, 600);
  await p.keyboard.press("PageDown");
  await p.waitForTimeout(100);
  assert.equal(
    await p.locator(".atlas-panel-v2").evaluate((e) => e.scrollTop),
    initial,
  );
  assert.equal(await p.evaluate(() => TableLab.snapshot().tutorial.step), 11);
  const r = await p.locator(".coach-ring").boundingBox();
  assert(r.width < 80 && r.height < 80, "only cross highlighted");
  await p.screenshot({ path: dir + `/evidence/atlas-coach-${w}.png` });
  await p.locator(".atlas-panel-v2 [data-close]").click();
  await p.locator("#collect").click({ timeout: 15000 });
  assert.equal(await p.evaluate(() => TableLab.snapshot().tutorial.step), 14);
}
function rich() {
  const s = E.create();
  for (const id of Object.keys(E.content.names)) {
    s.stock[id] = [200, 30, 10, 5];
    s.seen.add(id);
    s.awake.add(id);
    s.records[id] = 3;
  }
  s.worldDone = E.content.world.map((p) => p.id);
  s.thirdUnlocked = true;
  s.tutorial = { step: 14, inputs: [null, null], batch: 1 };
  s.sources = [
    { id: "fire", q: 0, bank: 2, progress: 0 },
    { id: "earth", q: 0, bank: 2, progress: 0 },
  ];
  return s;
}
if (require.main === module)
  (async () => {
    const browser = await chromium.launch({ channel: "msedge" }),
      checks = [],
      errors = [];
    try {
      for (const [w, h] of [
        [1280, 800],
        [731, 1253],
        [390, 844],
        [320, 568],
        [844, 390],
      ]) {
        let c = await browser.newContext({ viewport: { width: w, height: h } }),
          p = await c.newPage();
        await c.addInitScript(() => {
          const AudioOriginal = window.Audio;
          window.__music = [];
          window.Audio = function (...args) {
            const a = new AudioOriginal(...args);
            window.__music.push(a);
            return a;
          };
        });
        p.on("pageerror", (e) => errors.push(e.message));
        p.on("response", (r) => {
          if (r.status() >= 400) errors.push(r.status() + " " + r.url());
        });
        await p.goto("http://127.0.0.1:18820/game.html?v=5.4.5");
        await ready(p);
        await onboard(p, w);
        const audio = await p.evaluate(() => ({
          music: window.__music.map((a) => ({
            volume: a.volume,
            playing: !a.paused,
          })),
          effects: ArchiveAudio.status(),
        }));
        assert.equal(audio.music[0].volume, 0.3);
        assert(audio.music[0].playing);
        assert.equal(audio.effects.reverb.length, 4);
        await p
          .locator("#progress-open")
          .screenshot({ path: dir + `/evidence/book-${w}.png` });
        await p.evaluate(
          (t) => localStorage.setItem("ashen-archive.next.v1", t),
          S.encode(rich(), {
            audioVersion: 1,
            sound: false,
            musicVersion: 1,
            musicOn: false,
          }),
        );
        await p.reload();
        await ready(p);
        await p.locator("#progress-open").click();
        assert.equal(await p.locator(".atlas-entry").count(), 16);
        await p.locator('[data-atlas-leaf="1"]').click();
        await ready(p);
        assert.equal(await p.locator(".atlas-entry").count(), 14);
        await p.locator('[data-set-rank="matter"][data-q="2"]').click();
        assert(
          !(await p.locator(".set-effect").allTextContents())
            .join("")
            .includes("п.п."),
        );
        await p.locator('[data-atlas-card="crystal"]').scrollIntoViewIfNeeded();
        const saved = await p
          .locator(".atlas-panel-v2")
          .evaluate((e) => e.scrollTop);
        await p.locator('[data-atlas-card="crystal"]').click();
        await ready(p);
        assert.equal(
          await p
            .locator(".inspector .panel-actions [data-close]")
            .textContent(),
          "В Атлас",
        );
        await p.locator(".inspector>.close").click();
        await p.locator(".atlas-panel-v2").waitFor();
        assert.equal(
          await p.locator('[data-atlas-leaf="1"]').getAttribute("aria-pressed"),
          "true",
        );
        assert(
          Math.abs(
            (await p.locator(".atlas-panel-v2").evaluate((e) => e.scrollTop)) -
              saved,
          ) < 3,
        );
        await p.locator('[data-atlas-card="crystal"]').scrollIntoViewIfNeeded();
        const hold = await p
          .locator('[data-atlas-card="crystal"]')
          .boundingBox();
        await p.mouse.move(hold.x + hold.width / 2, hold.y + hold.height / 2);
        await p.mouse.down();
        await p.waitForTimeout(600);
        await p.mouse.up();
        await p.locator(".inspector").waitFor();
        await p.locator(".inspector>.close").click();
        await p.locator(".atlas-panel-v2").waitFor();
        await p.locator('[data-atlas-leaf="0"]').click();
        await p.locator('[data-set-rank="origins"][data-q="3"]').click();
        await p.locator('[data-set-rank="unions"][data-q="1"]').click();
        await p.screenshot({ path: dir + `/evidence/rose-gold-${w}.png` });
        checks.push({
          viewport: [w, h],
          onboarding: true,
          crossScrollLock: true,
          atlasReturn: true,
          hold: true,
          first16: true,
          music: audio.music[0],
          reverb: audio.effects.reverb,
        });
        await c.close();
      }
      assert.deepEqual(errors, []);
      fs.writeFileSync(
        dir + "/UI.json",
        JSON.stringify({ checks, errors }, null, 2),
      );
      console.log(checks);
    } finally {
      await browser.close();
    }
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
module.exports = { onboard, ready, rich };
