const { chromium } = require("playwright"),
  E = require("../../next/engine.js"),
  S = require("../../next/storage.js"),
  assert = require("assert/strict"),
  fs = require("fs");
const root = require("path").resolve(__dirname, "../.."),
  dir = root + "/audit/2026-12-01-542";
(async () => {
  let b = await chromium.launch({ channel: "msedge" });
  try {
    let s = E.create();
    E.content.elements
      .slice(0, 16)
      .filter((id) => id !== "lightning")
      .forEach((id) => {
        s.seen.add(id);
        s.records[id] = 0;
        s.stock[id] = [10, 0, 0, 0];
      });
    s.stock.metal = [0, 0, 0, 3];
    s.records.metal = 3;
    s.sources = [
      { id: "fire", q: 0, bank: 4, progress: 0 },
      { id: "earth", q: 0, bank: 4, progress: 0 },
    ];
    s.worldDone = ["hearth", "bridge", "tower"];
    s.thirdUnlocked = true;
    s.tutorial = { step: 14, inputs: [null, null], batch: 1 };
    const input = [
        { id: "water", q: 0 },
        { id: "moss", q: 0 },
        { id: "energy", q: 0 },
      ],
      before = E.serialize(s);
    assert(!E.quote(s, input).ok);
    assert.equal(E.serialize(s), before);
    assert(!E.triplesUnlocked(s));
    let bridge = E.create();
    bridge.worldDone = ["hearth", "bridge"];
    bridge = E.load(E.serialize(bridge));
    assert(bridge.thirdUnlocked);
    assert(!E.triplesUnlocked(bridge));
    const c = await b.newContext({ viewport: { width: 1280, height: 900 } }),
      p = await c.newPage(),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(process.env.ASHEN_URL||"http://127.0.0.1:18820/game.html");
    await p.evaluate(
      (t) => localStorage.setItem("ashen-archive.next.v1", t),
      S.encode(s, {
        audioVersion: 1,
        sound: false,
        musicVersion: 1,
        musicOn: false,
      }),
    );
    await p.reload();
    async function ready() {
      await p.waitForFunction(
        () =>
          window.TableLab &&
          !document.body.classList.contains("assets-pending"),
      );
    }
    await ready();
    assert(await p.locator("#formula-size").isHidden());
    await p.locator("#progress-open").click();
    await p.locator('[data-atlas-page="life"]').click();
    await p.locator('[data-hint="life"]').click();
    assert(
      (await p.locator(".hint-verse").textContent()).includes("16 стихий"),
    );
    await p.locator(".hint-panel .close").click();
    assert(await p.locator(".atlas-panel-v2").isVisible());
    await p.locator(".atlas-panel-v2 .close").click();
    async function use(id) {
      await p.locator(`[data-hand="${id}"]`).scrollIntoViewIfNeeded();
      await p.locator(`[data-hand="${id}"]`).dblclick({ delay: 80 });
    }
    async function craftClose() {
      await p.locator("#craft").click();
      await p.locator(".inspector").waitFor();
      await ready();
      await p.locator("[data-listen]").click();
      await p.locator(".inspector .panel-actions [data-close]").click();
    }
    await use("metal");
    await use("energy");
    await craftClose();
    await p.locator(".life-announcement").waitFor();
    assert(
      (await p.locator(".life-announcement").textContent()).includes(
        "три ингредиента",
      ),
    );
    assert(
      E.firstPageComplete({
        ...s,
        seen: new Set(await p.evaluate(() => TableLab.snapshot().seen)),
      }),
    );
    await p.locator(".life-announcement .panel-actions [data-close]").click();
    assert(await p.locator("#formula-size").isVisible());
    await p.locator("#formula-size").click();
    for (const id of ["water", "moss", "energy"]) await use(id);
    await craftClose();
    assert((await p.evaluate(() => TableLab.snapshot().seen)).includes("life"));
    for (const id of ["life", "clay", "stone"]) await use(id);
    await p.locator("#craft").click();
    await p.locator(".inspector").waitFor();
    await ready();
    await p.locator('[data-use-catalyst="golem"]').click();
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().catalyst.id),
      "golem",
    );
    await p.locator('[data-hand="lava"]').scrollIntoViewIfNeeded();
    const a = await p.locator('[data-hand="lava"]').boundingBox(),
      d = await p.locator('[data-source="2"]').boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await p.mouse.down();
    await p.mouse.move(d.x + d.width / 2, d.y + d.height / 2, { steps: 18 });
    await p.mouse.up();
    await p.locator('[data-awake="2"]').click();
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().sources[2].id),
      "lava",
    );
    await p.locator("#collect").click();
    await p.reload();
    await ready();
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().sources[2].id),
      "lava",
    );
    assert.equal(
      await p.evaluate(() => TableLab.snapshot().catalyst.id),
      "golem",
    );
    assert.equal(await p.locator(".life-announcement").count(), 0);
    await p.locator("#settings-open").click();
    await p.locator("[data-music]").click();
    await p.locator("[data-music-volume]").fill("0.45");
    await p.locator(".close").click();
    await p.reload();
    await ready();
    const prefs = await p.evaluate(
      () =>
        JSON.parse(localStorage.getItem("ashen-archive.next.v1")).preferences,
    );
    assert.equal(prefs.musicVolume, 0.45);
    assert.equal(prefs.musicOn, true);
    assert.deepEqual(errors, []);
    const result = {
      coreRejectsBefore16: true,
      bridgeThirdSlot: true,
      bridgeDoesNotOpenTriples: true,
      discovered16: true,
      lifeAnnouncement: true,
      lifeCraftedWith3: true,
      golemCraftedEquipped: true,
      forgeAwakening: true,
      reload: true,
      musicPreferences: true,
      errors,
    };
    fs.writeFileSync(dir + "/CYCLE.json", JSON.stringify(result, null, 2));
    console.log(result);
    await c.close();
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
