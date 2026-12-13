const assert = require("node:assert/strict"),
  E = require("../../next/engine.js"),
  S = require("../../next/storage.js");
const fake = () => {
  const m = new Map([["ashen.save.v7", "untouched"]]);
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, v),
    removeItem: (k) => m.delete(k),
    m,
  };
};
let n = 0;
const test = (name, f) => {
  f();
  n++;
  console.log("PASS", name);
};
test("validated model/UI/preferences round trip", () => {
  const s = E.create();
  s.q = { fire: 1 };
  s.atlasCoachSeen = true;
  s.offerEpoch = 3;
  s.offersLoaded = 3;
  s.offers = [];
  s.experiments = [
    {
      id: "lava",
      q: 0,
      inputs: [
        { id: "fire", q: 0 },
        { id: "earth", q: 0 },
      ],
    },
  ];
  const d = S.decode(
    S.encode(s, { mode: "direction", still: true }, 1000),
    1000,
  );
  assert.deepEqual(
    JSON.parse(E.serialize(d.state)),
    JSON.parse(E.serialize(E.load(E.serialize(s)))),
  );
  assert.equal(d.ui.q.fire, 1);
  assert.equal(d.ui.offersLoaded, 3);
  assert.equal(d.ui.experiments[0].id, "lava");
  assert.equal(d.preferences.mode, "direction");
  assert(d.preferences.still);
});
test("offline cap six hours; future timestamps never subtract production", () => {
  const text = S.encode(E.create(), {}, 1000);
  assert.equal(S.decode(text, 1e12).elapsed, 21600);
  assert.equal(S.decode(text, 500).elapsed, 0);
});
test("save / backup / restore / reset preserve old namespace", () => {
  const f = fake(),
    session = S.open(f),
    s = E.create();
  session.save(s);
  const first = session.raw;
  s.stock.fire[0]++;
  session.save(s);
  assert.equal(session.backup(), first);
  session.replace(first);
  assert.equal(session.read().state.stock.fire[0], 4);
  session.reset();
  assert.equal(f.getItem(S.key), null);
  assert.equal(f.getItem("ashen.save.v7"), "untouched");
  assert(session.backup());
});
test("stale tab cannot overwrite or reset a newer save", () => {
  const f = fake(),
    a = S.open(f),
    b = S.open(f);
  a.save(E.create());
  assert.throws(
    () => b.save(E.create()),
    (e) => e.code === "conflict",
  );
  assert.throws(
    () => b.reset(),
    (e) => e.code === "conflict",
  );
});
test("corrupt primary is preserved; validated backup available", () => {
  const f = fake(),
    good = S.encode(E.create());
  f.setItem(S.key, "broken");
  f.setItem(S.backupKey, good);
  const s = S.open(f);
  assert.throws(() => s.read());
  assert.equal(f.getItem(S.key), "broken");
  assert.equal(s.backup(), good);
  assert.throws(() => s.replace('{"format":"old"}'));
  assert.equal(f.getItem(S.key), "broken");
});
test("invalid stock/source/world are rejected before writes", () => {
  const f = fake(),
    s = S.open(f),
    v = JSON.parse(S.encode(E.create()));
  v.core.data.stock.fire[0] = -1;
  assert.throws(() => s.replace(JSON.stringify(v)));
  assert.equal(f.getItem(S.key), null);
});
test("storage quota failure is surfaced, not silently reported as saved", () => {
  const f = fake(),
    s = S.open(f);
  f.setItem = () => {
    throw Error("quota");
  };
  assert.throws(() => s.save(E.create()), /quota/);
  assert.equal(s.raw, null);
});
test("sources keep producing beyond old capacity and preserve every copy after a reload", () => {
  const s = E.create();
  s.sources = [{ id: "fire", q: 0, bank: s.capacity, progress: 0 }];
  const added = E.tick(s, 7200);
  const expected = s.capacity+added;
  assert(added > 0);
  assert.equal(s.sources[0].bank, expected);
  const back = S.decode(S.encode(s, {}, 1000), 86401000);
  assert.equal(back.elapsed, 21600);
  assert.deepEqual(back.state.sources, s.sources);
  const more = E.tick(back.state, back.elapsed);
  assert(more > added * 2);
  assert.equal(E.collect(back.state), expected + more);
  assert.equal(back.state.stock.fire[0], 4 + expected + more);
  assert.equal(E.collect(back.state), 0);
});
test("imported order IDs cannot inject markup", () => {
  const s = E.create();
  s.offersLoaded = 0;
  s.offerEpoch = 0;
  s.offers = [
    { id: '0-0\" onclick=\"alert(1)', gold: 2, cost: [["earth", 1]] },
  ];
  assert.deepEqual(S.decode(S.encode(s)).ui.offers, []);
});
console.log(`${n} storage groups passed`);
