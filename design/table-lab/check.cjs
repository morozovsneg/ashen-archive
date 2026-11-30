const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const ROOT = path.resolve(__dirname, "../.."),
  dir = path.join(__dirname, "evidence"),
  url = "http://127.0.0.1:18820/design/table-lab/index.html";
fs.mkdirSync(dir, { recursive: true });
const results = [],
  errors = [];
async function test(name, f) {
  try {
    await f();
    results.push({ name, status: "pass" });
  } catch (e) {
    results.push({ name, status: "fail", error: e.message });
  }
  console.log(JSON.stringify(results.at(-1)));
}
async function rect(p, s) {
  return p
    .locator(s)
    .first()
    .evaluate((e) => {
      const r = e.getBoundingClientRect();
      return {
        x: r.x,
        y: r.y,
        w: r.width,
        h: r.height,
        bottom: r.bottom,
        right: r.right,
        hit: e.contains(
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
        ),
      };
    });
}
async function move(p, from, to) {
  const a = await rect(p, from),
    b = await rect(p, to);
  await p.mouse.move(a.x + a.w / 2, a.y + a.h / 2);
  await p.mouse.down();
  await p.mouse.move(b.x + b.w / 2, b.y + b.h / 2, { steps: 15 });
  await p.mouse.up();
  await p.waitForTimeout(180);
}
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  async function setup(width = 390, height = 844, touch = false) {
    const c = await browser.newContext({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
    });
    const p = await c.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url);
    await p.waitForFunction(() => !!window.TableLab);
    await p.evaluate(() => document.fonts.ready);
    return { c, p };
  }
  for (const [w, h] of [
    [320, 568],
    [360, 640],
    [390, 844],
    [390, 706],
    [430, 740],
    [768, 1024],
    [1008, 600],
    [1271, 674],
    [1440, 900],
    [1920, 1080],
    [3840, 2160],
    [844, 390],
  ])
    await test(`layout ${w}x${h}`, async () => {
      const { p, c } = await setup(w, h);
      const dims = await p.evaluate(() => ({
        w: document.documentElement.scrollWidth,
        h: document.documentElement.scrollHeight,
        iw: innerWidth,
        ih: innerHeight,
      }));
      assert(dims.w <= w && dims.h <= h, JSON.stringify(dims));
      for (const s of [
        "#collect",
        "#craft",
        '[data-hand="fire"]',
        "#scroll-lane",
        "#settings-open",
        "#nav-atlas",
      ]) {
        const r = await rect(p, s);
        assert(
          r.x >= -1 && r.right <= w + 1 && r.y >= 0 && r.bottom <= h && r.hit,
          s + JSON.stringify(r),
        );
      }
      const sourceCard = await rect(p, ".source .card");
      assert(
        sourceCard.w >= 25 && sourceCard.h >= 45,
        "Actual source card must render: " + JSON.stringify(sourceCard),
      );
      const slot = await rect(p, ".ingredient");
      assert(
        slot.h >= 75 && slot.h / slot.w > 1.7 && slot.h / slot.w < 1.9,
        "Keep the card texture ratio",
      );
      await p.screenshot({ path: path.join(dir, `table-${w}-${h}.png`) });
      await c.close();
    });
  await test("collect → drag replacement → craft → discovery and 360° inspection", async () => {
    const { p, c } = await setup();
    await p.locator("#collect").click();
    assert((await p.evaluate(() => TableLab.snapshot())).collected);
    await move(p, '[data-hand="water"]', '[data-source="0"]');
    assert.equal(
      (await p.evaluate(() => TableLab.snapshot())).sources[0].id,
      "water",
    );
    await p.locator('[data-hand="fire"]').click();
    await p.locator('[data-hand="earth"]').click();
    await p.locator("#craft").click();
    await p.waitForTimeout(1400);
    assert(await p.locator(".inspector").count());
    assert((await p.evaluate(() => TableLab.snapshot())).seen.includes("lava"));
    const stage = await rect(p, ".inspect-stage");
    await p.mouse.move(stage.x + stage.w * 0.15, stage.y + stage.h * 0.5);
    await p.mouse.down();
    for (let n = 0; n < 4; n++) {
      await p.mouse.move(stage.x + stage.w * 0.9, stage.y + stage.h * 0.5, {
        steps: 10,
      });
      await p.mouse.move(stage.x + stage.w * 0.15, stage.y + stage.h * 0.5, {
        steps: 10,
      });
    }
    await p.mouse.move(stage.x + stage.w * 0.95, stage.y + stage.h * 0.5, {
      steps: 10,
    });
    await p.waitForTimeout(300);
    await p.mouse.up();
    await p.waitForTimeout(700);
    const event = await p.evaluate(() =>
      TableLab.events()
        .filter((x) => x.type === "rotate")
        .at(-1),
    );
    assert(event && Math.abs(event.angle) > 30, JSON.stringify(event));
    await p.screenshot({ path: path.join(dir, "discovery.png") });
    await p.locator("[data-close]").last().click();
    assert(await p.locator("#overlay").isHidden());
    await c.close();
  });
  await test("first replacement warning offers collect-all and cancel without loss", async () => {
    const { p, c } = await setup();
    const before = await p.evaluate(() => TableLab.snapshot());
    await move(p, '[data-hand="water"]', '[data-source="0"]');
    assert(await p.locator("[data-collect-replace]").count());
    await p.locator("[data-close]").click();
    assert.equal(
      (await p.evaluate(() => TableLab.snapshot())).sources[0].id,
      "fire",
    );
    await move(p, '[data-hand="water"]', '[data-source="0"]');
    await p.locator("[data-collect-replace]").click();
    const after = await p.evaluate(() => TableLab.snapshot());
    assert.equal(after.sources[0].id, "water");
    assert.equal(after.stock.water[0], before.stock.water[0] - 1);
    assert(after.stock.fire[0] >= before.stock.fire[0] + 4);
    assert(after.warned);
    await c.close();
  });
  await test("holding still opens card; moving/cancelling does not consume it", async () => {
    const { p, c } = await setup();
    const r = await rect(p, '[data-hand="fire"]');
    await p.mouse.move(r.x + r.w / 2, r.y + r.h / 2);
    await p.mouse.down();
    await p.waitForTimeout(600);
    await p.mouse.up();
    assert(await p.locator(".inspect-stage").count());
    await p.keyboard.press("Escape");
    const before = await p.evaluate(() => TableLab.snapshot().stock.fire[0]);
    await move(p, '[data-hand="fire"]', ".topbar");
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().stock.fire[0]),
      before,
    );
    await c.close();
  });
  await test("promotion chooses new rank in hand, no money or tab detour", async () => {
    const { p, c } = await setup();
    await p.locator("#nav-atlas").click();
    await p.locator('[data-atlas-card="fire"]').click();
    await p.locator("[data-promote]").click();
    assert.equal(
      (await p.evaluate(() => TableLab.snapshot())).stock.fire[1],
      1,
    );
    await p.keyboard.press("Escape");
    assert.equal(
      await p.locator('[data-hand="fire"]').getAttribute("data-q"),
      "1",
    );
    await p.locator('[data-rank="fire"][data-q="0"]').click();
    assert.equal(
      await p.locator('[data-hand="fire"]').getAttribute("data-q"),
      "0",
    );
    await c.close();
  });
  await test("production continues while inspecting and bank caps at12", async () => {
    const { p, c } = await setup();
    await p.locator("#nav-atlas").click();
    await p.locator('[data-atlas-card="fire"]').click();
    const n = await p.evaluate(() => TableLab.snapshot().sources[0].bank);
    await p.waitForTimeout(4300);
    assert((await p.evaluate(() => TableLab.snapshot())).sources[0].bank > n);
    await p.clock.install();
    await p.reload();
    await p.waitForFunction(() => !!window.TableLab);
    await p.clock.runFor(90000);
    assert(
      (await p.evaluate(() => TableLab.snapshot())).sources.every(
        (s) => s.bank === 12,
      ),
    );
    await c.close();
  });
  await test("invalid confirmed formula consumes cards; empty formula cannot craft", async () => {
    const { p, c } = await setup();
    const n = await p.evaluate(() => TableLab.snapshot().stock.fire[0]);
    await p.locator('[data-hand="fire"]').click();
    await p.locator('[data-hand="fire"]').click();
    await p.locator("#craft").click();
    await p.waitForTimeout(1400);
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().stock.fire[0]),
      n - 2,
    );
    assert(await p.locator("#craft").isDisabled());
    await c.close();
  });
  await test("touch mode A drag and mode B horizontal scroll are distinct", async () => {
    const { p, c } = await setup(390, 844, true),
      cdp = await c.newCDPSession(p);
    async function touch(type, x, y) {
      await cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }],
      });
    }
    await p.locator("#collect").tap();
    let a = await rect(p, '[data-hand="water"]'),
      b = await rect(p, '[data-source="0"]');
    await touch("touchStart", a.x + a.w / 2, a.y + a.h / 2);
    for (let i = 1; i <= 12; i++)
      await touch(
        "touchMove",
        a.x + a.w / 2 + ((b.x + b.w / 2 - a.x - a.w / 2) * i) / 12,
        a.y + a.h / 2 + ((b.y + b.h / 2 - a.y - a.h / 2) * i) / 12,
      );
    await touch("touchEnd", 0, 0);
    assert.equal(
      (await p.evaluate(() => TableLab.snapshot())).sources[0].id,
      "water",
    );
    await p.locator("#settings-open").tap();
    await p.locator(".tester-controls summary").tap();
    await p.locator("[data-rich]").tap();
    await p.locator("#settings-open").tap();
    await p.locator('[data-mode="direction"]').tap();
    await p.locator("[data-close]").tap();
    a = await rect(p, '[data-hand="earth"]');
    await touch("touchStart", a.x + a.w * 0.7, a.y + a.h * 0.5);
    await touch("touchMove", a.x + a.w * 0.7 - 12, a.y + a.h * 0.5);
    await touch("touchMove", a.x + a.w * 0.7 - 90, a.y + a.h * 0.5);
    await touch("touchEnd", 0, 0);
    assert(await p.locator("#hand-rail").evaluate((e) => e.scrollLeft > 25));
    assert(
      (await p.evaluate(() => TableLab.events())).some(
        (x) => x.type === "swipe-hand",
      ),
    );
    await c.close();
  });
  await test("isolated page does not read/write storage, reload resets demo", async () => {
    const { p, c } = await setup();
    await p.evaluate(() => {
      localStorage.setItem("ash-archive.main.e1", "USER-SENTINEL");
    });
    await p.reload();
    await p.waitForFunction(() => !!window.TableLab);
    await p.locator("#collect").click();
    assert.equal(
      await p.evaluate(() => localStorage.getItem("ash-archive.main.e1")),
      "USER-SENTINEL",
    );
    await p.reload();
    await p.waitForFunction(() => !!window.TableLab);
    assert.equal(await p.evaluate(() => TableLab.snapshot().collected), false);
    assert.equal(await p.evaluate(() => localStorage.length), 1);
    await c.close();
  });
  await test("rich state, settings and inspector fit320px with accessible actions", async () => {
    const { p, c } = await setup(320, 568);
    await p.locator("#settings-open").click();
    await p.locator(".tester-controls summary").click();
    await p.locator("[data-rich]").click();
    assert.equal((await p.evaluate(() => TableLab.snapshot())).seen.length, 25);
    await p.locator("#nav-atlas").click();
    await p.locator('[data-atlas-card="lava"]').click();
    assert(await p.locator(".inspect-stage").isVisible());
    assert((await rect(p, ".inspector")).right <= 320);
    const x = await rect(p, ".inspector .panel-actions [data-close]");
    assert(x.bottom <= 568 && x.hit, JSON.stringify(x));
    await p.screenshot({ path: path.join(dir, "inspector-320.png") });
    await c.close();
  });
  await test("reset during card manifestation cancels stale result", async () => {
    const { p, c } = await setup();
    await p.locator('[data-hand="fire"]').click();
    await p.locator('[data-hand="earth"]').click();
    await p.locator("#craft").click();
    await p.locator("#settings-open").click();
    await p.locator(".tester-controls summary").click();
    await p.locator("[data-reset]").click();
    await p.waitForTimeout(1400);
    const s = await p.evaluate(() => TableLab.snapshot());
    assert.equal(s.seen.includes("lava"), false);
    assert.equal(s.busy, false);
    assert(await p.locator("#overlay").isHidden());
    await c.close();
  });
  await test("viewer can turn beyond360deg by touch, no uncontrolled inertia", async () => {
    const { p, c } = await setup(390, 844, true);
    await p.locator("#nav-atlas").tap();
    await p.locator('[data-atlas-card="fire"]').tap();
    const cdp = await c.newCDPSession(p),
      r = await rect(p, ".inspect-stage");
    const cy = r.y + r.h / 2;
    for (let k = 0; k < 4; k++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: r.x + 5, y: cy, id: 1 }],
      });
      for (let i = 1; i <= 15; i++) {
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: r.x + 5 + ((r.w - 10) * i) / 15, y: cy, id: 1 }],
        });
        await p.waitForTimeout(70);
      }
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    }
    await p.waitForTimeout(1500);
    const events = await p.evaluate(() =>
      TableLab.events().filter((e) => e.type === "rotate"),
    );
    assert(events.at(-1).angle > 360, JSON.stringify(events));
    const transform = await p
      .locator(".rotor")
      .evaluate((e) => e.style.transform);
    await p.waitForTimeout(700);
    const end = await p.locator(".rotor").evaluate((e) => e.style.transform);
    const nums = (t) => t.match(/-?[\d.]+(?=deg)/g).map(Number);
    assert(Math.abs(nums(transform)[1] - nums(end)[1]) < 1);
    await p.screenshot({ path: path.join(dir, "touch-inspect.png") });
    await c.close();
  });
  await test("preview server does not expose game or context files", async () => {
    const { p, c } = await setup();
    for (const path of [
      "/game.html",
      "/docs/CONTEXT.md",
      "/.git/config",
      "/assets/%2e%2e/docs/CONTEXT.md",
    ]) {
      const r = await p.request.get("http://127.0.0.1:18820" + path);
      assert.equal(r.status(), 404, path);
    }
    await c.close();
  });
  await test("physical aspect ratio survives tall screens, atlas, slots and viewer", async () => {
    for (const [w, h] of [
      [768, 1366],
      [1440, 1400],
      [1920, 1800],
    ]) {
      const { p, c } = await setup(w, h);
      const check = async (selector) => {
        const sizes = await p
          .locator(selector)
          .evaluateAll((nodes) =>
            nodes.map((e) => ({ w: e.offsetWidth, h: e.offsetHeight })),
          );
        assert(sizes.length);
        for (const r of sizes)
          assert(
            Math.abs(r.w / r.h - 930 / 1692) < 0.018,
            JSON.stringify({ selector, ...r }),
          );
      };
      await check(".hand .card,.source .card");
      await p.locator('[data-hand="fire"]').click();
      await p.locator('[data-hand="earth"]').click();
      await check(".ingredient .card");
      await p.locator("#nav-atlas").click();
      await check(".atlas-entry:not(.unknown) .card");
      await p.locator('[data-atlas-card="fire"]').click();
      await check(".inspect-stage,.inspect-front .card,.front .card");
      await c.close();
    }
  });
  await test("inspection shadow changes with angle and has no static focus rectangle", async () => {
    const { p, c } = await setup();
    await p.locator("#nav-atlas").click();
    await p.locator('[data-atlas-card="fire"]').click();
    await p.locator(".inspect-stage").focus();
    await p.waitForTimeout(100);
    const before = await p
      .locator(".inspect-stage")
      .evaluate((e) => getComputedStyle(e, "::after").transform);
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("ArrowRight");
    await p.waitForTimeout(650);
    const after = await p.locator(".inspect-stage").evaluate((e) => ({
      shadow: getComputedStyle(e, "::after").transform,
      outline: getComputedStyle(e).outlineStyle,
    }));
    assert.notEqual(after.shadow, before);
    assert.equal(after.outline, "none");
    await p.screenshot({ path: path.join(dir, "v3-shadow.png") });
    await c.close();
  });
  await test("recipe hints available from table and unknown Atlas card without spending", async () => {
    const { p, c } = await setup();
    const before = await p.evaluate(() => TableLab.snapshot().stock);
    await p.locator("#recipe-tip").click();
    assert(await p.locator(".hint-verse").isVisible());
    await p.keyboard.press("Escape");
    await p.locator("#nav-atlas").click();
    await p.locator("[data-hint]").first().click();
    assert(await p.locator(".hint-verse").isVisible());
    assert.deepEqual(await p.evaluate(() => TableLab.snapshot().stock), before);
    await c.close();
  });
  await test("world map selection, recipe and explicit confirmation spend once", async () => {
    const { p, c } = await setup();
    await p.locator("#nav-world").click();
    assert.equal(await p.locator(".quest-node").count(), 4);
    assert.equal(await p.locator(".site-recipe .recipe-card").count(), 2);
    const before = await p.evaluate(() => TableLab.snapshot().stock.fire[0]);
    await p.locator('[data-world-start="hearth"]').click();
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().stock.fire[0]),
      before,
    );
    await p.locator("[data-world-return]").click();
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().stock.fire[0]),
      before,
    );
    await p.locator('[data-world-start="hearth"]').click();
    await p.locator("[data-world-confirm]").click();
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().stock.fire[0]),
      before - 3,
    );
    await p.waitForTimeout(4400);
    const snap = await p.evaluate(() => TableLab.snapshot());
    assert(snap.worldDone.includes("hearth"));
    assert.equal(snap.capacity, 16);
    await p.keyboard.press("Escape");
    await p.locator("#nav-world").click();
    await p.locator("[data-site-story]").click();
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().stock.fire[0]),
      before - 3,
    );
    await c.close();
  });
  await test("map layout and available action on phone and short desktop", async () => {
    for (const [w, h] of [
      [320, 568],
      [390, 706],
      [1008, 600],
      [1440, 900],
    ]) {
      const { p, c } = await setup(w, h);
      await p.locator("#nav-world").click();
      assert(await p.locator(".quest-map").isVisible());
      const ext = await p
        .locator(".world-map-panel")
        .evaluate((e) => ({ width: e.scrollWidth, client: e.clientWidth }));
      assert(ext.width <= ext.client + 1, JSON.stringify(ext));
      await p.locator('[data-world-start="hearth"]').scrollIntoViewIfNeeded();
      assert((await rect(p, '[data-world-start="hearth"]')).hit);
      await p.screenshot({ path: path.join(dir, `v3-world-${w}.png`) });
      await c.close();
    }
  });
  await test("marking a missing world recipe tracks real requirements on table", async () => {
    const { p, c } = await setup();
    await p.locator('[data-hand="fire"]').click();
    await p.locator('[data-hand="fire"]').click();
    await p.locator("#plus").click();
    await p.locator("#plus").click();
    await p.locator("#craft").click();
    await p.waitForTimeout(1400);
    await p.locator("#nav-world").click();
    await p.locator("[data-world-goal]").click();
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().trackedWorld),
      "hearth",
    );
    assert.match(await p.locator("#goal").innerText(), /Огонь 2\/3/);
    await c.close();
  });
  await browser.close();
  const report = {
    date: "2026-11-30",
    scope:
      "Isolated prototype, Edge viewport/touch emulation; not human UX approval",
    passed: results.filter((x) => x.status === "pass").length,
    total: results.length,
    results,
    errors,
  };
  fs.writeFileSync(
    path.join(__dirname, "CHECKS.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  if (errors.length || results.some((x) => x.status === "fail"))
    process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
