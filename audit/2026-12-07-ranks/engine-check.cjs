const assert = require("node:assert/strict"),
  fs = require("fs"),
  E = require("../../next/engine.js");
const checks = [];
function run(name, fn) {
  fn();
  checks.push(name);
}
function state() {
  const s = E.create();
  s.worldDone = E.content.world.slice(0, 4).map((x) => x.id);
  return E.load(E.serialize(s));
}
run("more than 100 outputs in one atomic conversion", () => {
  const s = state();
  s.stock.fire[0] = 684;
  const quote = E.promotion(s, "fire", 0, 171);
  assert(quote.ok);
  assert.equal(quote.cards, 684);
  assert.equal(quote.max, 171);
  assert(E.promotion(s, "fire", 0, 171, true).ok);
  assert.deepEqual(s.stock.fire, [0, 171, 0, 0]);
  assert.equal(s.xp, 1368);
});
run("bulk equals repeated singles, including gold and XP", () => {
  const s = state();
  s.seen.add("gold");
  s.stock.fire[0] = 800;
  s.gold = 1000;
  s.stock.gold[0] = 77;
  const t = E.load(E.serialize(s));
  assert(E.promotion(s, "fire", 0, 200, true).ok);
  for (let n = 0; n < 200; n++) assert(E.promotion(t, "fire", 0, 1, true).ok);
  assert.equal(E.serialize(s), E.serialize(t));
  assert.equal(s.stock.gold[0], 77);
});
run("insufficient stock and currency never partly spend", () => {
  const s = state();
  s.seen.add("gold");
  s.stock.fire[1] = 9;
  s.gold = 100;
  let before = E.serialize(s);
  assert(!E.promotion(s, "fire", 1, 2, true).ok);
  assert.equal(E.serialize(s), before);
  s.stock.fire[1] = 10;
  s.gold = 7;
  before = E.serialize(s);
  assert.equal(E.promotion(s, "fire", 1, 2).max, 1);
  assert(!E.promotion(s, "fire", 1, 2, true).ok);
  assert.equal(E.serialize(s), before);
});
run("world gates preserved and previously earned ranks still unlock", () => {
  const s = E.create();
  s.stock.fire[0] = 80;
  let before = E.serialize(s);
  assert.equal(E.promotion(s, "fire", 0, 20).max, 0);
  assert(!E.promotion(s, "fire", 0, 20, true).ok);
  assert.equal(E.serialize(s), before);
  s.records.earth = 1;
  assert(E.promotion(s, "fire", 0, 20, true).ok);
});
run("invalid quantities and overflow are atomic", () => {
  const s = state();
  s.stock.fire[0] = 100000;
  for (const n of [0, -1, 1.5, NaN, Infinity, "2", E.promotionLimit + 1]) {
    const before = E.serialize(s);
    assert(!E.promotion(s, "fire", 0, n, true).ok);
    assert.equal(E.serialize(s), before);
  }
  s.stock.fire[1] = Number.MAX_SAFE_INTEGER - 5;
  let before = E.serialize(s);
  assert(!E.promotion(s, "fire", 0, 6, true).ok);
  assert.equal(E.serialize(s), before);
  s.stock.fire[1] = 0;
  s.xp = Number.MAX_SAFE_INTEGER - 7;
  before = E.serialize(s);
  assert(!E.promotion(s, "fire", 0, 1, true).ok);
  assert.equal(E.serialize(s), before);
});
run("10,000 output ceiling and save round trip", () => {
  const s = state();
  s.stock.fire[2] = 60000;
  assert(E.promotion(s, "fire", 2, 10000, true).ok);
  assert.deepEqual(s.stock.fire, [4, 0, 0, 10000]);
  assert.equal(E.serialize(E.load(E.serialize(s))), E.serialize(s));
});
fs.writeFileSync(
  __dirname + "/ENGINE.json",
  JSON.stringify({ checks }, null, 2),
);
console.log(checks.length + " batch-promotion groups passed");
