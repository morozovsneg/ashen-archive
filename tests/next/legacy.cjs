const assert = require("node:assert/strict"),
  E = require("../../next/engine.js"),
  Old = require("../../engine.js"),
  L = require("../../next/legacy.js"),
  S = require("../../next/storage.js");
let n = 0;
const test = (name, f) => {
  f();
  n++;
  console.log("PASS", name);
};
function totalNew(s, id, q) {
  return (
    s.stock[id][q] +
    s.sources.reduce(
      (a, x) =>
        a + (x.id === id && x.q === q ? 1 : 0) + (x.cargo?.[id + ":" + q] || 0),
      0,
    ) +
    (s.catalyst &&
    !s.virtualCatalyst &&
    s.catalyst.id === id &&
    s.catalyst.q === q
      ? 1
      : 0)
  );
}
function totalOld(d, id, q) {
  return (
    (d.inventory[id + ":" + q] || 0) +
    d.sources
      .filter(Boolean)
      .reduce(
        (a, x) =>
          a +
          (x.id === id && x.q === q ? 1 : 0) +
          (x.id === id ? x.bank[q] : 0),
        0,
      ) +
    (d.companion &&
    !d.companion.fromArchive &&
    d.companion.id === id &&
    d.companion.q === q
      ? 1
      : 0)
  );
}
test("fresh E4 transfers quantities and gives missing new starting elements", () => {
  const d = Old.Game.fresh(),
    text = JSON.stringify(d),
    { state: s } = L.convert(text);
  assert.equal(totalNew(s, "fire", 0), 4);
  assert.equal(totalNew(s, "earth", 0), 4);
  assert.equal(totalNew(s, "water", 0), 8);
  assert.equal(totalNew(s, "air", 0), 8);
  assert.equal(s.sources.length, 2);
  assert.equal(JSON.stringify(d), text);
});
test("all old ranks, large banks, gold, helper and in-flight world job survive", () => {
  const g = new Old.Game();
  g.debug("album-max");
  g.data.gold = 1234;
  g.data.world.completed = {
    hearth: Old.SITES[0].routes[0].id,
    bridge: Old.SITES[1].routes[0].id,
  };
  g.data.world.job = {
    site: "tower",
    route: Old.SITES[2].routes[0].id,
    endsAt: g.data.time + 35,
    replay: false,
  };
  g.data.sources = [
    { id: "fire", q: 3, p: 2, count: 0, bank: [2000, 2, 1, 1], output: 3 },
  ];
  g.data.inventory["fire:3"]--;
  g.activateCompanion("golem", 3);
  const raw = JSON.stringify(g.snapshot()),
    s = L.convert(raw).state;
  for (const id of Object.keys(Old.CARDS))
    for (let q = 0; q < 4; q++)
      assert.equal(totalNew(s, id, q), totalOld(g.data, id, q), `${id}:${q}`);
  assert.equal(s.gold, 1234);
  assert.equal(s.sources[0].bank, 2004);
  assert(s.virtualCatalyst);
  assert.equal(s.worldJob.id, "tower");
  assert.equal(s.worldJob.remaining, 35);
  assert.deepEqual(s.worldDone, ["hearth", "bridge"]);
  assert(s.thirdUnlocked);
  const loaded = S.decode(S.encode(s)).state;
  assert(loaded.virtualCatalyst);
  assert.equal(loaded.sources[0].bank, 2004);
  E.tick(loaded, 36);
  assert(loaded.worldDone.includes("tower"));
  assert.equal(loaded.gold, 1234);
  assert.equal(loaded.capacity, 1440);
  assert(E.cap(loaded)>=1500);
  const before = loaded.stock.golem[3];
  loaded.stock.ivy[0] = 1;
  assert(E.equip(loaded, "ivy", 0));
  assert.equal(loaded.stock.golem[3], before);
  assert.equal(loaded.virtualCatalyst, false);
});
test("physical companion is returned once after replacing helper", () => {
  const g = new Old.Game();
  g.data.inventory["golem:0"] = 1;
  g.data.known.push("golem:0");
  g.data.companion = { id: "golem", q: 0, fromArchive: false };
  g.data.inventory["golem:0"] = 0;
  const s = L.convert(JSON.stringify(g.snapshot())).state;
  s.stock.ivy[0] = 1;
  assert(E.equip(s, "ivy", 0));
  assert.equal(s.stock.golem[0], 1);
  s.stock.fire[0]++;
  assert.equal(s.stock.golem[0], 1);
});
test("corrupt migration never writes any storage key", () => {
  const raw = JSON.stringify({
      ...Old.Game.fresh(),
      inventory: { "fire:0": -1 },
    }),
    map = new Map([[L.sourceKey, raw]]);
  const fake = {
    getItem: (k) => map.get(k) || null,
    setItem: (k, v) => map.set(k, v),
  };
  assert.throws(() => L.find(fake));
  assert.equal(map.size, 1);
  assert.equal(map.get(L.sourceKey), raw);
});
test("converted state is validated and second conversion cannot add items", () => {
  const raw = JSON.stringify(Old.Game.fresh()),
    a = L.convert(raw, 1).state,
    b = L.convert(raw, 1).state;
  assert.equal(E.serialize(a), E.serialize(b));
  assert.equal(L.convert(raw).state.capacity, 1440);
});
test("stranded valid old farm receives two reserved recovery producers", () => {
  const d = Old.Game.fresh();
  d.inventory = {};
  d.known = ["fire:0", "earth:0", "water:0", "air:0"];
  const s = L.convert(JSON.stringify(d)).state;
  assert.equal(s.sources.length, 2);
  E.tick(s, 6);
  E.collect(s);
  assert(s.stock.fire[0] >= 1 && s.stock.earth[0] >= 1);
});
console.log(`${n} legacy migration groups passed`);
