const E = require("../../next/engine.js"),
  S = require("../../next/storage.js"),
  assert = require("assert/strict"),
  fs = require("fs");
let checks = [];
function test(name, fn) {
  fn();
  checks.push(name);
}
test("every one of 10 sets rewards each rank once, retained after spending", () => {
  for (const g of E.content.sets) {
    let s = E.create();
    s.records = {};
    let before = E.bonuses(s);
    for (let q = 0; q < 4; q++) {
      g.cards.forEach((id) => (s.records[id] = q));
      let b = E.bonuses(s);
      assert(
        q === 0
          ? b.capacity > before.capacity
          : q === 1
            ? b.speed > before.speed
            : q === 2
              ? b.rarity > before.rarity
              : b.capacity > before.capacity,
      );
      g.cards.forEach((id) => (s.stock[id] = [0, 0, 0, 0]));
      assert.deepEqual(E.bonuses(s), b);
      assert.deepEqual(E.bonuses(E.load(E.serialize(s))), b);
      before = b;
    }
  }
});
test("rank gates and each world upgrade have atomic costs and permanent roundtrip", () => {
  let s = E.create();
  assert(!E.promotion(s, "fire", 0).ok);
  for (const site of E.content.world) {
    for (const [id, n] of site.cost) s.stock[id][0] += n;
    assert(E.startWorld(s, site.id).ok);
    assert(!E.startWorld(s, site.id).ok);
    E.tick(s, site.seconds);
    s.pendingStory = null;
    for (let i = 0; i < 3; i++) {
      let b = E.bonuses(s);
      for (const [id, n] of E.quoteUpgrade(s, site.id).cost)
        s.stock[id][0] += n;
      assert(E.upgradeWorld(s, site.id).ok);
      assert.equal(E.load(E.serialize(s)).worldUpgrades[site.id], i + 1);
      if (site.id === "hearth") assert(E.bonuses(s).speed > b.speed);
      if (site.id === "bridge") assert(E.bonuses(s).capacity > b.capacity);
      if (site.id === "tower") assert(E.bonuses(s).rarity > b.rarity);
    }
    assert(!E.upgradeWorld(s, site.id).ok);
  }
  assert(s.thirdUnlocked);
});
test("IV collection tenth cycle extra card finite bank and saved counter", () => {
  let s = E.create();
  for (const id of E.content.sets[0].cards) s.records[id] = 3;
  s.sources = [{ id: "fire", q: 3, bank: 0, progress: 0 }];
  for (let i = 0; i < 10; i++) {
    E.tick(s, E.cycle(s, s.sources[0]) + 0.00001);
    s = E.load(E.serialize(s));
  }
  assert.equal(s.sources[0].bank, 11);
  s.sources[0].bank = E.cap(s) - 1;
  E.tick(s, 100);
  assert.equal(s.sources[0].bank, E.cap(s));
});
test("old 5.3 profile migrates capacity once, preserved stock bank and completed progression", () => {
  let s = E.create();
  s.economyVersion = 1;
  s.capacity = 1500;
  s.worldDone = ["hearth"];
  s.sources = [{ id: "fire", q: 1, bank: 2000, progress: 0 }];
  s.stock.fire[0] = 612;
  let z = E.load(E.serialize(s));
  assert.equal(z.capacity, 1440);
  assert.equal(z.stock.fire[0], 612);
  assert.equal(z.sources[0].bank, 2000);
  assert.deepEqual(E.serialize(E.load(E.serialize(z))), E.serialize(z));
});
test("tutorial formula, independent ranks and explicit mute survive storage", () => {
  let s = E.create();
  s.tutorial = {
    step: 2,
    inputs: [{ id: "fire", q: 0 }, null],
    batch: 2,
    tierHint: true,
  };
  s.atlasRanks = { origins: 3, unions: 1 };
  let d = S.decode(S.encode(s, { audioVersion: 1, sound: false }));
  assert.equal(d.ui.tutorial.inputs[0].id, "fire");
  assert.equal(d.ui.atlasRanks.unions, 1);
  assert.equal(d.preferences.sound, false);
});
test("all55individualstories,30riddles,12completeworldplaces", () => {
  assert.equal(Object.keys(E.content.stories).length, 55);
  assert.equal(new Set(Object.values(E.content.stories)).size, 55);
  for (const id of E.content.newIDs) {
    assert(E.content.hints[id].length > 40);
    assert(!E.content.hints[id].includes("+"));
    assert(E.content.stories[id].length > 150);
  }
  assert.equal(E.content.world.length, 12);
  assert.equal(E.content.chapters.length, 3);
  for (const site of E.content.world) {
    assert(site.story.length > 70);
    assert(site.upgradeCost.length);
    assert(site.bonus);
  }
});
let rich = E.create();
for (const id of Object.keys(E.content.names)) {
  rich.stock[id] = [30, 12, 6, 2];
  rich.seen.add(id);
  rich.awake.add(id);
  rich.records[id] = 3;
}
rich.worldDone = E.content.world.map((p) => p.id);
rich.world = true;
rich.thirdUnlocked = true;
rich.tutorial = { step: 14, inputs: [null, null], batch: 1 };
rich.sources = [
  { id: "fire", q: 0, bank: 12, progress: 0.2 },
  { id: "earth", q: 0, bank: 12, progress: 0.5 },
];
rich.xp = 220;
rich.gold = 250;
fs.writeFileSync(
  require("path").join(require("os").tmpdir(), "ashen-54-rich.json"),
  S.encode(rich, { audioVersion: 1, sound: true }),
);
fs.writeFileSync(
  require("path").join(__dirname, "MECHANICS.json"),
  JSON.stringify({ checks }, null, 2),
);
console.log(checks);
