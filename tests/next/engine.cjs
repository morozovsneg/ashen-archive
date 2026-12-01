const assert = require("assert/strict"),
  fs = require("fs"),
  E = require("../../next/engine.js"),
  C = E.content;
let checks = [];
const test = (n, f) => {
  f();
  checks.push(n);
};
test("55 IDs, exactly 30 approved additions, recipes acyclic and unique", () => {
  assert.equal(Object.keys(C.names).length, 55);
  assert.equal(C.newIDs.length, 30);
  const keys = new Set();
  for (const r of C.recipes) {
    const k = r.slice(0, -1).sort().join("|");
    assert(!keys.has(k));
    keys.add(k);
    for (const id of r) assert(C.names[id]);
  }
  const visit = (id, seen = []) => {
    assert(!seen.includes(id));
    const r = C.recipes.find((r) => r.at(-1) === id);
    if (r) for (const x of r.slice(0, -1)) visit(x, [...seen, id]);
  };
  for (const id of Object.keys(C.names)) visit(id);
});
test("rank gate rejects atomically and real requirement makes new tier I", () => {
  const s = E.create();
  s.worldDone = ["hearth", "bridge"];
  E.content.elements.slice(0, 16).forEach((id) => s.seen.add(id));
  s.stock.copper[1] = 3;
  s.stock.sulfur[1] = 3;
  s.stock.energy[0] = 3;
  const before = E.serialize(s);
  assert(
    !E.craft(s, [
      { id: "copper", q: 1 },
      { id: "sulfur", q: 1 },
      { id: "energy", q: 0 },
    ]).ok,
  );
  assert.equal(E.serialize(s), before);
  s.stock.energy[1] = 3;
  const r = E.craft(s, [
    { id: "copper", q: 1 },
    { id: "sulfur", q: 1 },
    { id: "energy", q: 1 },
  ]);
  assert(r.ok);
  assert.equal(r.id, "gold");
  assert.equal(r.q, 0);
  assert(s.seen.has("gold"));
});
test("base matching ranks produce same-rank output and discovery XP once", () => {
  const s = E.create();
  s.stock.fire[1] = 4;
  s.stock.earth[1] = 4;
  assert.equal(
    E.craft(s, [
      { id: "fire", q: 1 },
      { id: "earth", q: 1 },
    ]).q,
    1,
  );
  const xp = s.xp;
  E.craft(s, [
    { id: "fire", q: 1 },
    { id: "earth", q: 1 },
  ]);
  assert.equal(s.xp, xp);
  assert.equal(s.stock.lava[1], 2);
});
test("invalid count, duplicate inventory and unknown cards cannot overdraw", () => {
  const s = E.create();
  for (const n of [-1, 0, NaN, Infinity, 1.5, 101])
    assert(
      !E.craft(
        s,
        [
          { id: "fire", q: 0 },
          { id: "earth", q: 0 },
        ],
        n,
      ).ok,
    );
  s.stock.fire[0] = 1;
  assert(
    !E.craft(s, [
      { id: "fire", q: 0 },
      { id: "fire", q: 0 },
    ]).ok,
  );
  assert(
    !E.craft(s, [
      { id: "missing", q: 0 },
      { id: "earth", q: 0 },
    ]).ok,
  );
});
test("orders aggregate duplicate costs, reject stale delivery and settle once", () => {
  const s = E.create();
  s.seen.add("gold");
  s.stock.earth[0] = 4;
  s.offers = [
    {
      id: "0-0",
      gold: 20,
      cost: [
        ["earth", 4],
        ["earth", 3],
      ],
    },
  ];
  const before = E.serialize(s);
  assert(!E.deliverOffer(s, "0-0").ok);
  assert.equal(E.serialize(s), before);
  s.stock.earth[0] = 7;
  assert(E.deliverOffer(s, "0-0").ok);
  assert.equal(s.stock.earth[0], 0);
  assert.equal(s.gold, 20);
  assert(!E.deliverOffer(s, "0-0").ok);
  assert.equal(s.gold, 20);
  assert(!E.quoteOffer(s, { gold: 4, cost: [["missing", 1]] }).ok);
});
test("promotion uses same quote as deduction, gold is late and never material currency", () => {
  const s = E.create();
  s.worldDone = ["hearth", "bridge"];
  s.stock.fire[0] = 8;
  let q = E.promotion(s, "fire", 0);
  assert.equal(q.gold, 0);
  assert(E.promotion(s, "fire", 0, 1, true).ok);
  assert.equal(s.stock.fire[0], 4);
  s.seen.add("gold");
  s.stock.fire[1] = 5;
  const before = E.serialize(s);
  assert(!E.promotion(s, "fire", 1, 1, true).ok);
  assert.equal(E.serialize(s), before);
  s.gold = 4;
  assert(E.promotion(s, "fire", 1, 1, true).ok);
  assert.equal(s.gold, 0);
  assert.equal(s.stock.gold[0], 0);
});
test("production caps, seeded replay and upper-rank drought guarantee", () => {
  const run = () => {
    const s = E.create(7);
    s.sources = [{ id: "fire", q: 2, bank: 0, progress: 0 }];
    const outputs = [];
    for (let i = 0; i < 100; i++) {
      const prev = s.stock.fire.slice();
      E.tick(s, E.cycle(s, s.sources[0]) + 0.00001);
      E.collect(s);
      outputs.push(s.stock.fire.findIndex((n, q) => n > prev[q]));
    }
    for (let i = 0; i < outputs.length - 8; i++)
      assert(outputs.slice(i, i + 8).includes(2));
    assert(outputs.includes(0) && outputs.includes(1));
    return outputs;
  };
  assert.deepEqual(run(), run());
  const s = E.create();
  E.tick(s, 1e12);
  for (const x of s.sources) assert(x.bank <= E.cap(s));
});
test("all new spirit and plant effects equip, reserve, improve real production and return", () => {
  for (const id of [...C.spirits, ...C.plants]) {
    const s = E.create();
    s.stock[id][0] = 1;
    const target = C.helpers[id].targets[0],
      source = { id: target, q: 0 };
    const a = E.cycle(s, source),
      cap = E.cap(s);
    assert(E.equip(s, id, 0));
    assert.equal(s.stock[id][0], 0);
    assert(E.cycle(s, source) < a || E.cap(s) > cap);
    s.stock.golem[0] = 1;
    E.equip(s, "golem", 0);
    assert.equal(s.stock[id][0], 1);
  }
});
test("set II bonuses use records not spendable inventory", () => {
  const s = E.create();
  for (const id of C.sets[0].cards) s.records[id] = 1;
  s.sources = [{ id: "fire", q: 0, bank: 0, progress: 0 }];
  const cycle = E.cycle(s, s.sources[0]);
  for (const id of C.sets[0].cards) s.stock[id] = [0, 0, 0, 0];
  assert.equal(E.cycle(s, s.sources[0]), cycle);
  assert.equal(E.bonuses(s).speed, 0.05);
});
test("world quote/start costs once, elapsed completion and exact next-state roundtrip", () => {
  const s = E.create();
  s.stock.fire[0] = 13;
  s.stock.earth[0] = 13;
  assert(E.startWorld(s, "hearth").ok);
  assert.equal(s.stock.fire[0], 5);
  assert(!E.startWorld(s, "hearth").ok);
  const saved = E.serialize(s),
    loaded = E.load(saved);
  E.tick(loaded, 30);
  assert(loaded.worldDone.includes("hearth"));
  assert.equal(loaded.capacity, 1440);
  assert(E.bonuses(loaded).capacity >= 144);
  assert(!E.startWorld(loaded, "hearth").ok);
  assert.deepEqual(
    JSON.parse(E.serialize(E.load(E.serialize(loaded)))),
    JSON.parse(E.serialize(loaded)),
  );
});
test("next-state import rejects corrupt numeric state, source overflow and legacy formats", () => {
  const s = E.create(),
    j = JSON.parse(E.serialize(s));
  j.data.stock.fire[0] = -1;
  assert.throws(() => E.load(j));
  assert.throws(() => E.load({ format: 7, data: {} }));
  const k = JSON.parse(E.serialize(s));
  k.data.sources = [{ id: "fire", q: 0, bank: 0, progress: 0 }];
  k.data.sources[0].cargo = { "fire:0": 99999 };
  assert.throws(() => E.load(k));
});
test("recovery saves one basic once and later waits without losing timer on save", () => {
  const s = E.create();
  s.stock.water = [0, 0, 0, 0];
  assert.equal(E.recoverMissing(s)[0].kind, "rescued");
  assert.equal(s.stock.water[0], 1);
  s.stock.water[0] = 0;
  assert.equal(E.recoverMissing(s)[0].kind, "recovery-start");
  E.tick(s, 5);
  const loaded = E.load(E.serialize(s));
  assert.equal(loaded.recovery.water, 15);
  E.tick(loaded, 15);
  assert.equal(loaded.stock.water[0], 1);
  assert.equal(loaded.recovery.water, undefined);
});
fs.mkdirSync("audit/2026-12-01-542", { recursive: true });
fs.writeFileSync(
  "audit/2026-12-01-542/ENGINE-CHECKS.json",
  JSON.stringify({ passed: checks.length, checks }, null, 2),
);
console.log(checks.length, "engine checks passed");
