const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const E = require("../../next/engine.js"),
  S = require("../../next/storage.js");
const url = process.env.ASHEN_URL || "http://127.0.0.1:18820/game.html?v=5.4.6";
function fixture() {
  const s = E.create();
  for (const id of Object.keys(E.content.names)) {
    s.seen.add(id);
    s.awake.add(id);
    s.stock[id] = [200, 30, 10, 5];
    s.records[id] = 3;
  }
  s.tutorial = null;
  s.lifeGuideSeen = true;
  s.sources = [
    { id: "fire", q: 0, bank: 2, progress: 0 },
    { id: "earth", q: 0, bank: 2, progress: 0 },
  ];
  return s;
}
async function seed(c, s = fixture()) {
  await c.addInitScript(
    ({ key, raw }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
    },
    { key: S.key, raw: S.encode(s, { mode: "direction" }) },
  );
}
async function ready(p) {
  await p.waitForFunction(
    () =>
      window.TableLab && !document.body.classList.contains("assets-pending"),
    null,
    { timeout: 60000 },
  );
  await p.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
}
async function watch(p) {
  await p.evaluate(() => {
    window.curtains = 0;
    window.assetReadyEvents = 0;
    window.assetClassObserver = new MutationObserver(() => {
      if (
        document.body.classList.contains("assets-pending") ||
        !document.querySelector("#asset-loader").hidden
      )
        curtains++;
    });
    assetClassObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"],
    });
    assetClassObserver.observe(document.querySelector("#asset-loader"), {
      attributes: true,
      attributeFilter: ["hidden"],
    });
    addEventListener("archive-assets-ready", () => assetReadyEvents++);
  });
}
async function clear(p) {
  assert.equal(
    await p.evaluate(() => document.body.classList.contains("assets-pending")),
    false,
  );
  assert.equal(await p.locator("#asset-loader").isVisible(), false);
}
async function touch(cdp, p, selector, vertical = false) {
  const r = await p.locator(selector).boundingBox(),
    v = p.viewportSize();
  let x = Math.min(v.width - 20, r.x + r.width * 0.8);
  const top = Math.max(2, r.y + 4),
    bottom = Math.min(v.height - 4, r.y + r.height - 4);
  let y = (top + bottom) / 2;
  assert(bottom > top, "gesture starts inside visible rail");
  if (selector === "#hand-rail") {
    const point = await p.evaluate(() => {
      const rail = document.querySelector("#hand-rail").getBoundingClientRect();
      return [...document.querySelectorAll("[data-hand]")]
        .map((e) => {
          const r = e.getBoundingClientRect(),
            x = r.x + r.width * 0.5,
            y = r.y + r.height * 0.25;
          return { x, y, hit: e.contains(document.elementFromPoint(x, y)) };
        })
        .filter(
          (p) =>
            p.hit &&
            p.x > rail.left &&
            p.x < Math.min(innerWidth, rail.right) &&
            p.y > 0 &&
            p.y < innerHeight,
        )
        .sort((a, b) => a.x - b.x)
        .at(-1);
    });
    assert(point, "touch starts on a visible card face");
    x = point.x;
    y = point.y;
  }
  await p.evaluate(
    ({ x, y }) =>
      (window.touchDiagnostic = {
        x,
        y,
        hit: document.elementFromPoint(x, y)?.outerHTML.slice(0, 200),
        mode: TableLab.snapshot().mode,
      }),
    { x, y },
  );
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  for (let i = 1; i <= 8; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: vertical ? x : x - (i * Math.min(192, x - 15)) / 8,
          y: vertical ? y - i * 32 : y,
        },
      ],
    });
    await p.waitForTimeout(22);
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await p.waitForTimeout(350);
}
(async () => {
  const browser = await chromium.launch({ channel: "msedge" }),
    checks = [],
    errors = [];
  fs.mkdirSync(__dirname + "/evidence", { recursive: true });
  try {
    for (const [w, h] of [
      [1280, 800],
      [390, 844],
      [320, 568],
    ]) {
      const c = await browser.newContext({
          viewport: { width: w, height: h },
          hasTouch: w < 600,
          isMobile: w < 600,
        }),
        p = await c.newPage(),
        cdp = await c.newCDPSession(p);
      await seed(c);
      p.on("pageerror", (e) => errors.push(String(e)));
      await p.route(/\/assets\/(art|runtime\/chapter-one)\//, async (r) => {
        if (!/\/(fire|earth|water|air)\.webp/.test(r.request().url()))
          await new Promise((resolve) => setTimeout(resolve, 1000));
        await r.continue();
      });
      await p.goto(url);
      await ready(p);
      await watch(p);
      await p.locator("#hand-rail").scrollIntoViewIfNeeded();
      const rail = p.locator("#hand-rail");
      if (w < 600) {
        await touch(cdp, p, "#hand-rail");
        if (!((await rail.evaluate((e) => e.scrollLeft)) > 20))
          console.log(
            await p.evaluate(() => ({
              diagnostic: touchDiagnostic,
              events: TableLab.events().slice(-5),
              rail: document
                .querySelector("#hand-rail")
                .getBoundingClientRect()
                .toJSON(),
            })),
          );
        assert(
          (await rail.evaluate((e) => e.scrollLeft)) > 20,
          "native touch pans the hand",
        );
      } else {
        const r = await rail.boundingBox();
        await p.mouse.move(r.x + 100, Math.min(h - 100, r.y + 50));
        await p.mouse.wheel(650, 0);
        await p.waitForTimeout(200);
        assert(
          (await rail.evaluate((e) => e.scrollLeft)) > 20,
          "native horizontal wheel pans hand",
        );
      }
      for (const x of [0.2, 0.4, 0.6, 0.8, 1, 0]) {
        await rail.evaluate(
          (e, x) => (e.scrollLeft = (e.scrollWidth - e.clientWidth) * x),
          x,
        );
        await p.waitForTimeout(80);
        await clear(p);
      }
      await rail.evaluate((e) => (e.scrollLeft = 0));
      await p.waitForTimeout(1300);
      const geometry = await p.locator("[data-hand=fire]").boundingBox();
      await p.waitForTimeout(300);
      const g2 = await p.locator("[data-hand=fire]").boundingBox();
      assert.equal(geometry.width, g2.width);
      assert.equal(geometry.height, g2.height);
      await p.locator("#progress-open").click();
      await p.locator('[data-atlas-leaf="1"]').click();
      await clear(p);
      const row = p.locator(".atlas-cards").first();
      for (const x of [1, 0, 1]) {
        await row.evaluate(
          (e, x) => (e.scrollLeft = (e.scrollWidth - e.clientWidth) * x),
          x,
        );
        await p.waitForTimeout(100);
        await clear(p);
      }
      const panel = p.locator(".atlas-panel-v2");
      await panel.hover({ position: { x: 30, y: 100 } });
      await p.mouse.wheel(0, 500);
      await p.waitForTimeout(250);
      assert(
        (await panel.evaluate((e) => e.scrollTop)) > 20,
        "vertical atlas scroll still works",
      );
      await clear(p);
      await panel.evaluate((e) => (e.scrollTop = 0));
      await p.locator("[data-atlas-page=life]").click();
      await p.locator("[data-atlas-page=spirits]").click();
      await p.locator(".atlas-panel-v2 [data-close]").click();
      await p.locator("#settings-open").click();
      await p.locator(".settings-panel [data-close]").click();
      await p.locator("#progress-open").click();
      await p.locator(".atlas-panel-v2 [data-close]").click();
      await p.waitForTimeout(1500);
      await clear(p);
      assert.equal(
        await p.evaluate(() => curtains),
        0,
        "never a fullscreen curtain after initial launch",
      );
      assert.equal(
        await p.evaluate(() => assetReadyEvents),
        0,
        "background decode does not restart coach/focus",
      );
      assert.equal(
        (await p.evaluate(() => TableLab.snapshot())).seen.length,
        55,
      );
      await p.screenshot({ path: __dirname + `/evidence/scroll-${w}.png` });
      checks.push({
        viewport: [w, h],
        curtains: 0,
        backgroundReadyEvents: 0,
        nativeScroll: true,
        rapidScroll: true,
        atlasBothAxes: true,
        repeatDialogs: true,
        stableCardGeometry: true,
      });
      await c.close();
    }
    // Initial failure still has a blocking Retry; after boot the same failure is nonblocking.
    const c = await browser.newContext(),
      p = await c.newPage();
    let abort = true;
    await p.route("**/art/fire.webp", (r) =>
      abort ? r.abort() : r.continue(),
    );
    await p.goto(url);
    await p.locator("#asset-loader button:not([hidden])").waitFor();
    assert(await p.locator("#asset-loader").isVisible());
    abort = false;
    await p.locator("#asset-loader button").click();
    await ready(p);
    assert.equal((await p.evaluate(() => TableLab.snapshot())).seen.length, 4);
    await c.close();
    const d = await browser.newContext({
        viewport: { width: 390, height: 844 },
      }),
      q = await d.newPage();
    await seed(d);
    let svgAbort = true;
    await q.route("**/runtime/chapter-one/matter.webp", (r) =>
      svgAbort ? r.abort() : r.continue(),
    );
    await q.goto(url);
    await ready(q);
    await watch(q);
    await q.locator("#progress-open").click();
    await q.locator('[data-atlas-leaf="1"]').click();
    await q.locator("#asset-warning:not([hidden])").waitFor();
    await clear(q);
    assert(await q.locator(".atlas-panel-v2 [data-close]").isEnabled());
    await q.evaluate(() => {
      window.svgLoads = 0;
      document
        .querySelectorAll("[data-atlas-card=crystal] image")
        .forEach((n) => n.addEventListener("load", () => svgLoads++));
    });
    svgAbort = false;
    await q.locator("#asset-warning button").click();
    await q.waitForFunction(() => svgLoads >= 2);
    await clear(q);
    assert.equal(await q.evaluate(() => curtains), 0);
    await q.screenshot({ path: __dirname + "/evidence/retry-inline.png" });
    await d.close();
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      __dirname + (process.env.ASHEN_URL ? "/LIVE_LOADING.json" : "/LOADING.json"),
      JSON.stringify(
        { url, checks, bootRetry: true, nonblockingSvgRetry: true, errors },
        null,
        2,
      ),
    );
    console.log({
      viewports: checks.length,
      fullscreenAfterBoot: 0,
      bootRetry: true,
      nonblockingSvgRetry: true,
      errors,
    });
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
