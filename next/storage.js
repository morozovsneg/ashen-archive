/* Local save namespace for the new model. Never reads or writes E4 storage. */
(function (root, factory) {
  if (typeof module === "object")
    module.exports = factory(require("./engine.js"));
  else root.NextStorage = factory(root.NextEngine);
})(globalThis, function (E) {
  "use strict";
  const key = "ashen-archive.next.v1",
    backupKey = key + ".backup",
    checkpointKey = key + ".checkpoint";
  const ids = Object.keys(E.content.names),
    booleans = [
      "collected",
      "replaced",
      "crafted",
      "warned",
      "atlasCoachSeen",
      "lifeGuideSeen",
      "formulaSizeSeen",
      "mixedRanksSeen",
      "springSeen",
    ];
  function preferences(p = {}) {
    return {
      mode: p.mode === "direction" ? "direction" : "lane",
      sound: p.audioVersion === 1 ? p.sound === true : true,
      audioVersion: 1,
      musicVersion: 1,
      musicOn: p.musicVersion === 1 ? p.musicOn !== false : true,
      musicVolume: Number.isFinite(p.musicVolume)
        ? Math.min(1, Math.max(0, p.musicVolume))
        : 0.14,
      volume: Number.isFinite(p.volume)
        ? Math.min(1, Math.max(0, p.volume))
        : 0.5,
      still: p.still === true,
      font: p.font === "Golos" ? "Golos" : "Root",
    };
  }
  function uiData(d = {}) {
    const u = {
      q: {},
      atlasRanks: {},
      tutorial: null,
      lesson: null,
      experiments: [],
      trackedWorld: null,
      offers: [],
      offersLoaded: -1,
      offerTime: 120,
      offerEpoch: 0,
    };
    if (ids.includes(d.lesson?.id) && Number.isInteger(d.lesson.q) &&
        d.lesson.q >= 0 && d.lesson.q <= 3 && [0,1,2].includes(d.lesson.step)) {
      const { id, q, step } = d.lesson;
      u.lesson = {id, q, step};
    }
    for (const g of E.content.sets) {
      const q = d.atlasRanks?.[g.id];
      u.atlasRanks[g.id] = Number.isInteger(q) && q >= 0 && q < 4 ? q : 0;
    }
    if (
      d.tutorial &&
      Number.isInteger(d.tutorial.step) &&
      d.tutorial.step >= 0 &&
      d.tutorial.step <= 14
    ) {
      u.tutorial = {
        step: d.tutorial.step,
        tierHint: d.tutorial.tierHint === true,
        inputs: [null, null],
        batch: 1,
      };
      if (Array.isArray(d.tutorial.inputs) && d.tutorial.inputs.length === 2)
        u.tutorial.inputs = d.tutorial.inputs.map((x) =>
          x &&
          ids.includes(x.id) &&
          Number.isInteger(x.q) &&
          x.q >= 0 &&
          x.q < 4
            ? { id: x.id, q: x.q }
            : null,
        );
      u.tutorial.batch = d.tutorial.batch === 2 ? 2 : 1;
    }
    booleans.forEach((k) => (u[k] = d[k] === true));
    ids.forEach(
      (id) =>
        (u.q[id] =
          Number.isInteger(d.q?.[id]) && d.q[id] >= 0 && d.q[id] <= 3
            ? d.q[id]
            : 0),
    );
    if (E.content.world.some((x) => x.id === d.trackedWorld))
      u.trackedWorld = d.trackedWorld;
    u.experiments = (Array.isArray(d.experiments) ? d.experiments : [])
      .slice(-200)
      .filter(
        (x) =>
          x &&
          (x.id === null || ids.includes(x.id)) &&
          Array.isArray(x.inputs) &&
          x.inputs.length >= 2 &&
          x.inputs.length <= 3 &&
          x.inputs.every(
            (y) =>
              y &&
              ids.includes(y.id) &&
              Number.isInteger(y.q) &&
              y.q >= 0 &&
              y.q <= 3,
          ),
      )
      .map((x) => ({
        id: x.id,
        q: Number.isInteger(x.q) && x.q >= 0 && x.q <= 3 ? x.q : 0,
        inputs: x.inputs.map((y) => ({ id: y.id, q: y.q })),
      }));
    // Keep offer epoch, including delivered offers, to prevent reload farming.
    if (Number.isSafeInteger(d.offerEpoch) && d.offerEpoch >= 0)
      u.offerEpoch = d.offerEpoch;
    if (d.offersLoaded === u.offerEpoch) u.offersLoaded = u.offerEpoch;
    if (Number.isFinite(d.offerTime) && d.offerTime > 0 && d.offerTime <= 120)
      u.offerTime = d.offerTime;
    u.offers = (Array.isArray(d.offers) ? d.offers : [])
      .slice(0, 4)
      .filter(
        (o) =>
          o &&
          typeof o.id === "string" &&
          /^\d+-\d+$/.test(o.id) &&
          o.id.length < 80 &&
          Number.isSafeInteger(o.gold) &&
          o.gold >= 0 &&
          o.gold < 100000 &&
          Array.isArray(o.cost) &&
          o.cost.length <= 3 &&
          o.cost.every(
            (c) =>
              Array.isArray(c) &&
              ids.includes(c[0]) &&
              Number.isInteger(c[1]) &&
              c[1] > 0 &&
              c[1] <= 1000,
          ),
      )
      .map((o) => ({
        id: o.id,
        gold: o.gold,
        cost: o.cost.map((c) => [c[0], c[1]]),
      }));
    return u;
  }
  function encode(state, prefs, now = Date.now()) {
    return JSON.stringify({
      format: "ashen-local/1",
      savedAt: now,
      core: JSON.parse(E.serialize(state)),
      ui: uiData(state),
      preferences: preferences(prefs),
    });
  }
  function decode(text, now = Date.now()) {
    if (typeof text !== "string" || text.length > 2000000)
      throw Error("Invalid save size");
    const d = JSON.parse(text);
    if (
      d.format !== "ashen-local/1" ||
      !Number.isSafeInteger(d.savedAt) ||
      d.savedAt < 0
    )
      throw Error("Invalid local save");
    return {
      state: E.load(d.core),
      ui: uiData(d.ui),
      preferences: preferences(d.preferences),
      elapsed: Math.max(0, Math.min(21600, (now - d.savedAt) / 1000)),
    };
  }
  function open(storage) {
    let raw = storage.getItem(key);
    const conflict = () => {
      const e = Error("Save changed by another tab");
      e.code = "conflict";
      throw e;
    };
    function check() {
      if (storage.getItem(key) !== raw) conflict();
    }
    // A user-triggered import, restore or reset must stay reversible after autosaves.
    // Never let an unreadable primary replace a known-good checkpoint.
    function checkpoint() {
      if (!raw) return;
      try { decode(raw); } catch { return; }
      storage.setItem(checkpointKey, raw);
    }
    return {
      get raw() {
        return raw;
      },
      read() {
        return raw === null ? null : decode(raw);
      },
      save(state, prefs) {
        check();
        const next = encode(state, prefs);
        decode(next);
        if (raw !== null) storage.setItem(backupKey, raw);
        storage.setItem(key, next);
        raw = next;
      },
      backup() {
        const pinned = storage.getItem(checkpointKey);
        if (pinned) {
          try { decode(pinned); return pinned; } catch { /* use the automatic copy */ }
        }
        const b = storage.getItem(backupKey);
        if (b) decode(b);
        return b;
      },
      replace(text) {
        decode(text);
        check();
        checkpoint();
        storage.setItem(key, text);
        raw = text;
      },
      reset() {
        check();
        checkpoint();
        storage.removeItem(key);
        raw = null;
      },
    };
  }
  return { key, backupKey, checkpointKey, encode, decode, open };
});
