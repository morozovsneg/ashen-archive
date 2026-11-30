/* Copy a validated E4 profile into the new namespace. The original is never changed. */
(function (root, factory) {
  if (typeof module === "object")
    module.exports = factory(require("./engine.js"), require("../engine.js"));
  else root.NextLegacy = factory(root.NextEngine, root.Alchemy);
})(globalThis, function (E, Old) {
  "use strict";
  const sourceKey = "ash-archive.main.e1",
    fallbackKey = "ash-archive.early-access.v4",
    archiveKey = "ashen-archive.next.v1.e4-original";
  function convert(text, now = Date.now()) {
    if (typeof text !== "string" || text.length > 1500000)
      throw Error("Некорректное сохранение прошлой версии");
    const raw = JSON.parse(text),
      g = Old.Game.fromLegacy(raw),
      d = g.data,
      s = E.create();
    s.stock = Object.fromEntries(
      Object.keys(E.content.names).map((id) => [id, [0, 0, 0, 0]]),
    );
    s.seen = new Set();
    s.records = {};
    s.awake = new Set(d.awakened);
    s.q = {};
    const mark = (id, q) => {
      s.seen.add(id);
      s.records[id] = Math.max(s.records[id] ?? -1, q);
    };
    for (const [key, n] of Object.entries(d.inventory)) {
      const { id, q } = Old.parseKey(key);
      s.stock[id][q] += n;
      if (n) mark(id, q);
    }
    for (const key of d.known) {
      const { id, q } = Old.parseKey(key);
      mark(id, q);
    }
    for (const [id, q] of Object.entries(d.archive.cards)) mark(id, q);
    // Water and Air are new starting elements for E4 profiles that never discovered them.
    const gifts = [];
    for (const id of ["fire", "earth", "water", "air"]) {
      if (!s.seen.has(id)) {
        s.stock[id][0] += 8;
        gifts.push(id);
      }
      mark(id, s.records[id] ?? 0);
      s.awake.add(id);
    }
    s.sources = [];
    for (const source of d.sources.filter(Boolean)) {
      mark(source.id, source.q);
      const cargo = {};
      source.bank.forEach((n, q) => {
        if (n) {
          cargo[source.id + ":" + q] = n;
          mark(source.id, q);
        }
      });
      if (E.content.elements.includes(source.id) || source.id === "life")
        s.sources.push({
          id: source.id,
          q: source.q,
          bank: source.bank.reduce((a, b) => a + b, 0),
          cargo,
          progress: Math.min(0.999999, source.p / g.sourceCycle(source)),
          drought: 0,
        });
      else {
        s.stock[source.id][source.q]++;
        source.bank.forEach((n, q) => (s.stock[source.id][q] += n));
      }
    }
    // Old profiles could leave both places empty; reserve existing cards, never consume a bank.
    for (const id of ["fire", "earth", "water", "air"]) {
      if (s.sources.length >= 2) break;
      const q = s.stock[id].findIndex((n) => n > 0);
      if (q >= 0 && !s.sources.some((x) => x.id === id)) {
        s.stock[id][q]--;
        s.sources.push({ id, q, bank: 0, progress: 0, cargo: {}, drought: 0 });
      }
    }
    // A valid but stranded E4 farm must still have a recovery path after the update.
    for (const id of ["fire", "earth", "water", "air"]) {
      if (s.sources.length >= 2) break;
      if (s.sources.some((x) => x.id === id)) continue;
      s.sources.push({ id, q: 0, bank: 0, progress: 0, cargo: {}, drought: 0 });
      if (!gifts.includes(id)) gifts.push(id);
    }
    s.gold = d.gold;
    s.xp = g.xp;
    s.rescued = false;
    s.catalyst = d.companion ? { id: d.companion.id, q: d.companion.q } : null;
    // A virtual archive companion remains virtual until it is replaced; no invented card refund.
    if (d.companion?.fromArchive) s.virtualCatalyst = true;
    s.worldDone = [];
    for (const site of E.content.world) {
      if (d.world.completed[site.id]) s.worldDone.push(site.id);
      else break;
    }
    if (Object.keys(d.world.completed).some((id) => !s.worldDone.includes(id)))
      throw Error("Нарушена последовательность мест в старом сохранении");
    s.capacity = 1440 + (s.worldDone.includes("hearth") ? 60 : 0);
    s.world = s.worldDone.includes("hearth");
    s.thirdUnlocked = g.slots === 3;
    if (d.world.job && !s.worldDone.includes(d.world.job.site)) {
      const site = E.content.world.find((x) => x.id === d.world.job.site),
        at = E.content.world.indexOf(site);
      if (
        !site ||
        (at > 0 && !s.worldDone.includes(E.content.world[at - 1].id))
      )
        throw Error("Невозможно перенести незавершённое место");
      s.worldJob = {
        id: site.id,
        remaining: Math.max(0.001, Math.min(site.seconds, g.projectRemaining)),
      };
    }
    s.experiments = d.experiments.map((x) => ({
      inputs: x.inputs.map((c) => ({ id: c.id, q: c.q })),
      id: x.result || null,
      q: x.q ?? 0,
    }));
    s.collected = d.stats.collected > 0;
    s.crafted = d.stats.crafted > 0;
    s.replaced = d.sources.some(Boolean);
    s.warned = false;
    s.atlasCoachSeen = false;
    s.migration = {
      version: 7,
      at: now,
      starterGifts: gifts,
      virtualCompanion: !!s.virtualCatalyst,
    };
    E.load(E.serialize(s));
    return {
      state: s,
      savedAt: Math.min(now, Math.max(0, Math.floor(d.savedAt))),
      original: text,
    };
  }
  function find(storage) {
    const text = storage.getItem(sourceKey) || storage.getItem(fallbackKey);
    return text ? convert(text) : null;
  }
  return { sourceKey, fallbackKey, archiveKey, convert, find };
});
