const E = require("../../next/engine.js"),
  fs = require("fs"),
  assert = require("assert/strict");
const C = E.content;
function simulate(seed) {
  const s = E.create(seed),
    events = [];
  let t = 0,
    wait = 0,
    crafts = 0,
    promotions = 0,
    recoveries = 0,
    ops = 0;
  const used = {};
  const tick = (sec) => {
    t += sec;
    wait += sec;
    E.tick(s, sec);
    E.collect(s);
    if (t > 48 * 3600)
      throw Error(
        "Simulation exceeded 48h " +
          JSON.stringify({ sources: s.sources, events: events.slice(-3) }),
      );
  };
  const act = () => {
    t += 3;
    E.tick(s, 3);
    E.collect(s);
  };
  function install(id, q) {
    let i = s.sources.findIndex((x) => x.id === id && x.q >= q);
    if (i >= 0) return i;
    const old = s.sources.findIndex((x) => x.id === id);
    i =
      old >= 0
        ? old
        : s.sources.length < (s.thirdUnlocked ? 3 : 2)
          ? s.sources.length
          : s.sources
              .map((x, i) => ({ i, time: used[i] || 0 }))
              .sort((a, b) => a.time - b.time)[0].i;
    E.collect(s);
    const z = E.replace(s, i, id, q);
    assert(z.ok, `replace ${id} ${q}`);
    used[i] = t;
    act();
    return i;
  }
  function enough(id, q, n, depth = 0) {
    if (++ops > 300000 || depth > 100)
      throw Error(`Planner recursion ${id}/${q}/${n}`);
    if (s.stock[id][q] >= n) return;
    if (s.awake.has(id)) {
      const rank = s.stock[id].findLastIndex((v, k) => k >= q && v > 0);
      const producer = s.sources.find((x) => x.id === id && x.q >= q);
      if (producer || rank >= q) {
        if (!producer) install(id, rank);
        while (s.stock[id][q] < n) tick(2);
        return;
      }
    }
    if (q > 0) {
      ensureSite(q - 1);

      if (!s.awake.has(id)) {
        enough(id, 0, 4, depth + 1);
        s.stock[id][0] -= 3;
        s.awake.add(id);
        act();
      }
      while (s.stock[id][q] < n) {
        enough(id, q - 1, [4, 5, 6][q - 1], depth + 1);
        const price = E.promotion(s, id, q - 1);
        if (price.gold && s.gold < price.gold) {
          const need = price.gold - s.gold;
          enough("fire", 0, need + 1, depth + 1);
          s.stock.fire[0] -= need;
          s.gold += need;
        }
        enough(id, q - 1, [4, 5, 6][q - 1], depth + 1);
        const promoted = E.promotion(s, id, q - 1, 1, true);
        assert(
          promoted.ok,
          JSON.stringify({ id, q, promoted, stock: s.stock[id], gold: s.gold }),
        );
        promotions++;
        act();
        if (s.awake.has(id)) {
          install(id, q);
          while (s.stock[id][q] < n) tick(2);
          return;
        }
      }
      return;
    }
    const r = C.recipes.find((r) => r.at(-1) === id);
    if (!r) {
      const producer = s.sources.find((x) => x.id === id);
      if (producer) {
        while (s.stock[id][q] < n) tick(2);
        return;
      }
      if (!s.stock[id].some((v) => v > 0)) {
        E.recoverMissing(s);
        if (s.recovery[id]) tick(s.recovery[id]);
        recoveries++;
      }
      install(
        id,
        s.stock[id].findLastIndex((v) => v > 0),
      );
      while (s.stock[id][q] < n) tick(2);
      return;
    }
    const make = () => {
      const req = { ...(C.rules[id]?.requires || {}) };
      const gate = C.recipeRanks[id] || 0;
      if (gate && !Object.values(req).some((v) => v >= gate))
        req[r[0]] = Math.max(req[r[0]] || 0, gate);
      const input = r.slice(0, -1).map((x) => ({ id: x, q: req[x] || 0 }));
      for (
        let attempt = 0;
        !input.every((x) => s.stock[x.id][x.q] >= 1);
        attempt++
      ) {
        if (attempt > 100) throw Error("Ingredient planner loop");
        for (const x of input) enough(x.id, x.q, 1, depth + 1);
      }
      const z = E.craft(s, input);
      assert(
        z.ok,
        JSON.stringify({
          id,
          input,
          reason: z.reason,
          stock: input.map((x) => s.stock[x.id]),
        }),
      );
      crafts++;
      act();
      if (z.first) {
        events.push({ id, seconds: t });
      }
    };
    while (s.stock[id][0] < n) make();
  }
  function ensureSite(index) {
    for (let i = 0; i <= index; i++) {
      const site = C.world[i];
      if (s.worldDone.includes(site.id)) continue;
      for (
        let tries = 0;
        !site.cost.every(([id, n]) => s.stock[id][0] >= n);
        tries++
      ) {
        if (tries > 100) throw Error("World planner loop " + site.id);
        for (const [id, n] of site.cost) enough(id, 0, n);
      }
      assert(E.startWorld(s, site.id).ok, site.id);
      tick(site.seconds);
      act();
    }
    if (index === 1) ensureSite(2);
  }
  // Follow the real guided start, then known recipes and world rank gates.
  E.craft(
    s,
    [
      { id: "fire", q: 0 },
      { id: "earth", q: 0 },
    ],
    2,
  );
  act();
  install("fire", 0);
  install("earth", 0);
  for (const id of C.elements.slice(4, 16)) enough(id, 0, 1);
  for (const id of C.elements.slice(16)) enough(id, 0, 1);
  for (const id of ["life", ...C.creatures, ...C.plants, ...C.spirits]) {
    enough(id, 0, 1);
  }
  const all55Seconds = t;
  ensureSite(11);
  return {
    all55Seconds,
    seed,
    seconds: t,
    waitSeconds: wait,
    crafts,
    promotions,
    recoveries,
    stock: s.stock,
    events,
    base16Seconds: Math.max(
      ...events
        .filter((e) => C.elements.slice(0, 16).includes(e.id))
        .map((e) => e.seconds),
    ),
    new30Seconds: Math.max(
      ...events.filter((e) => C.newIDs.includes(e.id)).map((e) => e.seconds),
    ),
  };
}
if (require.main === module) {
  const rows = [1, 12345, 998877, 420, 2026].map(simulate);
  fs.mkdirSync("audit/2026-12-01-542", { recursive: true });
  fs.writeFileSync(
    "audit/2026-12-01-542/SIMULATION.json",
    JSON.stringify(
      {
        method:
          "3-second action heuristic, seeded deterministic RNG; not measured human retention or duration",
        rows,
      },
      null,
      2,
    ),
  );
  console.log(
    rows.map((r) => ({
      seed: r.seed,
      base16min: (r.base16Seconds / 60).toFixed(1),
      all55min: (r.all55Seconds / 60).toFixed(1),
      world3min: (r.seconds / 60).toFixed(1),
      promotions: r.promotions,
      recoveries: r.recoveries,
    })),
  );
}
module.exports = simulate;
