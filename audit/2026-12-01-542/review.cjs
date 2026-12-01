const { chromium } = require("playwright"),
  { AxeBuilder } = require("@axe-core/playwright"),
  fs = require("fs"),
  assert = require("assert/strict");
const root = require("path").resolve(__dirname, "../.."),
  rich = require("../../next/storage.js").encode(
    require("./check.cjs").rich(),
    { audioVersion: 1, sound: true, musicVersion: 1, musicOn: false },
  );
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  let out = {};
  try {
    let c = await b.newContext({ viewport: { width: 1440, height: 1000 } }),
      p = await c.newPage();
    await p.goto("http://127.0.0.1:18820/game.html");
    await p.evaluate(
      (t) => localStorage.setItem("ashen-archive.next.v1", t),
      rich,
    );
    await p.reload();
    await p.waitForFunction(
      () =>
        window.TableLab && !document.body.classList.contains("assets-pending"),
    );
    await p.locator("#progress-open").click();
    await p.waitForFunction(
      () => !document.body.classList.contains("assets-pending"),
    );
    out.axeAtlas = (await new AxeBuilder({ page: p }).analyze()).violations.map(
      (v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) }),
    );
    await p.locator('[data-set-rank="origins"][data-q="3"]').click();
    await p.locator('[data-set-rank="unions"][data-q="1"]').click();
    await p.screenshot({
      path: root + "/audit/2026-12-01-542/evidence/materials.png",
    });
    await p.locator("[data-close]").click();
    await p.locator("#nav-world").click();
    await p.waitForFunction(
      () => !document.body.classList.contains("assets-pending"),
    );
    await p.screenshot({
      path: root + "/audit/2026-12-01-542/evidence/world.png",
    });
    out.axeWorld = (await new AxeBuilder({ page: p }).analyze()).violations.map(
      (v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) }),
    );
    // Seed ample I cards, exercise confirmed improvement through UI and reload.
    await p.evaluate(() => {
      let s = JSON.parse(localStorage.getItem("ashen-archive.next.v1"));
      s.core.data.stock.fire[0] = 1000;
      s.core.data.stock.earth[0] = 1000;
      localStorage.setItem("ashen-archive.next.v1", JSON.stringify(s));
    });
    await p.reload();
    await p.waitForFunction(
      () =>
        window.TableLab && !document.body.classList.contains("assets-pending"),
    );
    await p.locator("#nav-world").click();
    await p.locator("[data-chapter-prev]").click();
    await p.locator("[data-chapter-prev]").click();
    await p.locator('[data-site="hearth"]').click();
    await p.locator('[data-upgrade-site="hearth"]').click();
    await p.locator('[data-upgrade-confirm="hearth"]').click();
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().worldUpgrades.hearth),
      1,
    );
    await p.reload();
    await p.waitForFunction(
      () =>
        window.TableLab && !document.body.classList.contains("assets-pending"),
    );
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().worldUpgrades.hearth),
      1,
    );
    out.worldUpgrade = true;
    let before = await p.evaluate(
      () =>
        getComputedStyle(document.querySelector(".workbench"), "::before")
          .opacity,
    );
    await p.waitForTimeout(3000);
    let after = await p.evaluate(
      () =>
        getComputedStyle(document.querySelector(".workbench"), "::before")
          .opacity,
    );
    assert(Math.abs(+before - +after) > 0.04);
    out.shimmer = { before, after };
    await p.locator("#settings-open").click();
    await p.locator("[data-table-motion]").click();
    assert.equal(
      await p.evaluate(
        () =>
          getComputedStyle(document.querySelector(".workbench"), "::before")
            .animationName,
      ),
      "none",
    );
    out.pause = true;
    await p.locator("[data-close]").click();
    await p.locator('[data-hand="fire"]').dblclick({ delay: 80 });
    await p.waitForTimeout(100);
    out.audio = await p.evaluate(() => ArchiveAudio.status());
    assert.equal(out.audio.state, "running");
    await c.close();
    // Real browser touch input via CDP: gestures starting on a collection card.
    c = await b.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    p = await c.newPage();
    await p.goto("http://127.0.0.1:18820/game.html");
    await p.evaluate(
      (t) => localStorage.setItem("ashen-archive.next.v1", t),
      rich,
    );
    await p.reload();
    await p.waitForFunction(
      () =>
        window.TableLab && !document.body.classList.contains("assets-pending"),
    );
    await p.locator("#progress-open").tap();
    await p.waitForFunction(
      () => !document.body.classList.contains("assets-pending"),
    );
    const cd = await c.newCDPSession(p);
    async function swipe(x, y, dx, dy) {
      await cd.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y }],
      });
      for (let i = 1; i <= 16; i++) {
        await cd.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: x + (dx * i) / 16, y: y + (dy * i) / 16 }],
        });
        await p.waitForTimeout(15);
      }
      await cd.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await p.waitForTimeout(350);
    }
    const rail = p.locator(".atlas-cards").first(),
      r = await rail.boundingBox();
    await swipe(r.x + r.width - 15, r.y + 90, -155, 0);
    let horizontal = await rail.evaluate((e) => e.scrollLeft);
    assert(horizontal > 30);
    const panel = p.locator(".atlas-panel-v2");
    let v0 = await panel.evaluate((e) => e.scrollTop);
    await swipe(r.x + 50, r.y + 125, 0, -200);
    let v1 = await panel.evaluate((e) => e.scrollTop);
    assert(v1 > v0 + 30);
    out.touch = { horizontal, vertical: v1 - v0 };
    await p.screenshot({
      path: root + "/audit/2026-12-01-542/evidence/touch.png",
    });
    await c.close();
    // Hold a required image request: no partial view; fail + retry is recoverable.
    c = await b.newContext();
    p = await c.newPage();
    let release;
    const blocker = new Promise((r) => (release = r));
    await p.route("**/frames/neutral.png", async (route) => {
      await blocker;
      await route.continue();
    });
    await p.goto("http://127.0.0.1:18820/game.html", {
      waitUntil: "domcontentloaded",
    });
    await p.waitForTimeout(300);
    assert(await p.locator("#asset-loader").isVisible());
    assert.equal(
      await p
        .locator(".workbench")
        .evaluate((e) => getComputedStyle(e).visibility),
      "hidden",
    );
    release();
    await p.waitForFunction(
      () => !document.body.classList.contains("assets-pending"),
    );
    out.loadingGate = true;
    await c.close();
    fs.writeFileSync(
      root + "/audit/2026-12-01-542/REVIEW.json",
      JSON.stringify(out, null, 2),
    );
    console.log(JSON.stringify(out));
    assert.deepEqual(out.axeAtlas, []);
    assert.deepEqual(out.axeWorld, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
