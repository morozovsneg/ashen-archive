/* Short material Foley. Unlocked only by a user gesture. */
(() => {
  const base = new URL("../assets/audio/", document.currentScript.src),
    names = ["stone", "bronze", "silver", "gold"];
  let ctx,
    loaded = [],
    active = 0,
    decoded = 0;
  const files = names.map((n) =>
    fetch(new URL("card-" + n + ".wav", base))
      .then((r) => {
        if (!r.ok) throw Error("audio");
        return r.arrayBuffer();
      })
      .catch(() => null),
  );
  const unlock = () => {
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      ctx.resume();
      if (!loaded.length)
        loaded = files.map((p) =>
          p
            .then((b) => (b ? ctx.decodeAudioData(b.slice(0)) : null))
            .then((b) => {
              if (b) decoded++;
              return b;
            })
            .catch(() => null),
        );
    } catch {}
  };
  document.addEventListener("pointerdown", unlock, { passive: true });
  document.addEventListener("keydown", unlock);
  window.ArchiveAudio = {
    async play(q, volume = 0.5) {
      unlock();
      if (!ctx || active >= 4) return;
      active++;
      try {
        const b = await loaded[Math.max(0, Math.min(3, q))],
          s = ctx.createBufferSource(),
          g = ctx.createGain();
        if (!b) {
          active--;
          return;
        }
        s.buffer = b;
        g.gain.value = volume * 0.42;
        s.connect(g).connect(ctx.destination);
        s.onended = () => active--;
        s.start();
      } catch {
        active--;
      }
    },
    status: () => ({ state: ctx?.state, files: names.length, decoded }),
  };
})();
