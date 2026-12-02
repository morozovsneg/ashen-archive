const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path");
const root = path.resolve(__dirname, "../.."),
  E = require(root + "/next/engine.js"),
  S = require(root + "/next/storage.js");
const dir = __dirname,
  tag = process.env.ASHEN_PERF_TAG || "before";
fs.mkdirSync(dir + "/evidence", { recursive: true });
function fixture() {
  const s = E.create();
  for (const id of Object.keys(E.content.names)) {
    s.seen.add(id);
    s.awake.add(id);
    s.stock[id] = [200, 30, 10, 5];
    s.records[id] = 3;
  }
  s.worldDone = E.content.world.map((p) => p.id);
  s.thirdUnlocked = true;
  s.lifeGuideSeen = true;
  s.tutorial = null;
  s.sources = [
    { id: "fire", q: 0, bank: 2, progress: 0 },
    { id: "earth", q: 0, bank: 2, progress: 0 },
  ];
  return s;
}
async function metrics(cdp) {
  return Object.fromEntries(
    (await cdp.send("Performance.getMetrics")).metrics.map((m) => [
      m.name,
      m.value,
    ]),
  );
}
async function idle(p, cdp) {
  await p.evaluate(() => {
    window.mutations = 0;
    window.mo = new MutationObserver((a) => (window.mutations += a.length));
    mo.observe(document.querySelector(".workbench"), {
      subtree: true,
      attributes: true,
      childList: true,
      characterData: true,
    });
    window.frameTimes = [];
    window.frameLast = 0;
    window.frameStop = false;
    requestAnimationFrame(function f(t) {
      if (frameLast) frameTimes.push(t - frameLast);
      frameLast = t;
      if (!frameStop) requestAnimationFrame(f);
    });
  });
  const a = await metrics(cdp);
  await p.waitForTimeout(5000);
  const b = await metrics(cdp);
  const observations = await p.evaluate(() => {
    mo.disconnect();
    frameStop = true;
    const x = frameTimes.sort((a, b) => a - b);
    return {
      mutations,
      frameP95: x[Math.floor(x.length * 0.95)],
      framesOver50ms: x.filter((n) => n > 50).length,
      frames: x.length,
    };
  });
  return {
    ...observations,
    ...Object.fromEntries(
      [
        "ScriptDuration",
        "TaskDuration",
        "LayoutDuration",
        "RecalcStyleDuration",
      ].map((k) => [k, Math.round((b[k] - a[k]) * 1000)]),
    ),
  };
}
(async () => {
  const browser = await chromium.launch({ channel: "msedge" }),
    result = {
      tag,
      network: "8 Mbit/s, 40 ms latency, cache disabled",
      cpuSlowdown: 4,
      scenarios: [],
    };
  try {
    for (const scenario of ["fresh", "rich"]) {
      const c = await browser.newContext({
          viewport: { width: 1280, height: 800 },
        }),
        p = await c.newPage(),
        cdp = await c.newCDPSession(p),
        errors = [],
        requests = [],
        sizes = new Map();
      p.on("pageerror", (e) => errors.push(String(e)));
      await cdp.send("Performance.enable");
      await cdp.send("Network.enable");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 40,
        downloadThroughput: 1000000,
        uploadThroughput: 1000000,
      });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      cdp.on("Network.requestWillBeSent", (r) =>
        sizes.set(r.requestId, { url: r.request.url, type: r.type }),
      );
      cdp.on("Network.loadingFinished", (r) =>
        requests.push({
          ...sizes.get(r.requestId),
          bytes: r.encodedDataLength,
        }),
      );
      if (scenario === "rich")
        await c.addInitScript(
          ({ key, raw }) => {
            if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
          },
          { key: S.key, raw: S.encode(fixture(), {}) },
        );
      await p.goto("http://127.0.0.1:18820/game.html?perf=" + tag, {
        waitUntil: "domcontentloaded",
      });
      await p.waitForFunction(
        () =>
          window.TableLab &&
          !document.body.classList.contains("assets-pending"),
        null,
        { timeout: 120000 },
      );
      const readyMs = await p.evaluate(() => performance.now());
      const table = await idle(p, cdp);
      let inspector = null;
      if (scenario === "rich") {
        const el = p.locator("[data-hand=fire]");
        await el.scrollIntoViewIfNeeded();
        const r = await el.boundingBox();
        await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
        await p.mouse.down();
        await p.waitForTimeout(600);
        await p.mouse.up();
        await p.locator(".inspector").waitFor();
        await p.waitForTimeout(800);
        inspector = await idle(p, cdp);
        await p.screenshot({
          path: dir + "/evidence/" + tag + "-inspector.png",
        });
        await p.locator(".inspector>.close").click();
        await p.locator("#progress-open").click();
        await p.waitForFunction(
          () => !document.body.classList.contains("assets-pending"),
          null,
          { timeout: 120000 },
        );
        await p.screenshot({ path: dir + "/evidence/" + tag + "-atlas.png" });
      }
      const images = await p.evaluate(() =>
        [...document.images]
          .filter((i) => i.naturalWidth)
          .reduce((n, i) => n + i.naturalWidth * i.naturalHeight * 4, 0),
      );
      result.scenarios.push({
        scenario,
        readyMs: Math.round(readyMs),
        networkBytes: requests.reduce((n, r) => n + r.bytes, 0),
        requests: requests.length,
        largest: requests
          .filter((r) => r.type === "Image" || r.type === "Font")
          .sort((a, b) => b.bytes - a.bytes)
          .slice(0, 12),
        table,
        inspector,
        decodedImageBytes: images,
        errors,
      });
      fs.writeFileSync(
        dir + "/" + tag + ".json",
        JSON.stringify(result, null, 2),
      );
      console.log(JSON.stringify(result.scenarios.at(-1)));
      await c.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
