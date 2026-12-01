const { chromium } = require("playwright"),
  fs = require("fs"),
  assert = require("assert/strict");
const E = require("../../next/engine.js"),
  S = require("../../next/storage.js"),
  dir = __dirname;
async function ready(p) {
  await p.waitForFunction(
    () =>
      window.TableLab && !document.body.classList.contains("assets-pending"),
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
  const ring = await p.locator(".coach-ring").boundingBox(),
    stepper = await p.locator(".stepper").boundingBox();
  assert(ring.width >= stepper.width);
  assert((await p.locator(".coach-box").innerText()).includes("до 2"));
  await p.locator("#plus").click();
  await p.locator("#craft").click();
  await p.locator("[data-listen]").waitFor();
  await ready(p);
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

(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const c = await browser.newContext({
        viewport: { width: 1280, height: 800 },
      }),
      p = await c.newPage();
    await p.goto("http://127.0.0.1:18820/game.html?v=5.4.3");
    await ready(p);
    await p.locator("#settings-open").click();
    await p.locator(".settings-panel [data-close]").click();
    assert.equal(
      (await p.evaluate(() => TableLab.snapshot())).tutorial.step,
      0,
    );
    await onboard(p);
    await c.close();
    const d = await browser.newContext(),
      q = await d.newPage();
    const state = E.create();
    state.tutorial = null;
    await d.addInitScript(
      ({ key, raw }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
      },
      { key: S.key, raw: S.encode(state, {}) },
    );
    await q.goto("http://127.0.0.1:18820/game.html?v=5.4.3");
    await ready(q);
    await q.locator("#settings-open").click();
    await q.locator("[data-developer-open]").click();
    await q.locator("#developer-password").fill(process.env.ASHEN_DEV_PASSWORD);
    await q.locator("#developer-login [type=submit]").click();
    await q.locator("[data-developer-action=cards]").waitFor();
    await q.evaluate(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key.endsWith(".developer-backup"))
          throw new DOMException("Quota", "QuotaExceededError");
        return original.call(this, key, value);
      };
    });
    await q.locator("[data-developer-action=cards]").click();
    await q.locator("[data-developer-confirm]").click();
    assert.equal((await q.evaluate(() => TableLab.snapshot())).seen.length, 4);
    assert.equal(
      await q.evaluate(() =>
        localStorage.getItem("ashen-archive.next.v1.developer-backup"),
      ),
      null,
    );
    await q
      .locator("#toast")
      .filter({ hasText: "Команда не выполнена" })
      .waitFor();
    await d.close();
    fs.writeFileSync(
      dir + "/INTEGRATION.json",
      JSON.stringify(
        {
          onboardingAfterSettings: true,
          atlasCloseAndScrollLock: true,
          backupFailurePreventsMutation: true,
        },
        null,
        2,
      ),
    );
    console.log("onboarding and backup failure checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
