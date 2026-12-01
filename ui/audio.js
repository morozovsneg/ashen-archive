/* Short material Foley. Unlocked only by a user gesture. */
(() => {
  const base = new URL("../assets/audio/", document.currentScript.src),
    names = ["stone", "bronze", "silver", "gold"];
  let ctx,
    loaded = [],
    active = 0,
    decoded = 0,
    rooms = [];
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
      if (!rooms.length)
        rooms = names.map((_, q) => {
          const duration = [0.24, 0.34, 0.45, 0.56][q],
            ir = ctx.createBuffer(
              2,
              Math.ceil(ctx.sampleRate * duration),
              ctx.sampleRate,
            );
          for (let ch = 0; ch < 2; ch++) {
            const a = ir.getChannelData(ch);
            let seed = 542 + q * 71 + ch * 17;
            for (let i = 0; i < a.length; i++) {
              seed = (seed * 1664525 + 1013904223) >>> 0;
              const t = i / ctx.sampleRate;
              a[i] =
                ((seed / 4294967296) * 2 - 1) *
                Math.exp((-t * 9) / duration) *
                0.22;
            }
            for (const [j, g] of [
              [0.013, 0.55],
              [0.027, 0.34],
              [0.043, 0.18],
            ])
              a[Math.round((j + ch * 0.003) * ctx.sampleRate)] += g;
          }
          const convolver = ctx.createConvolver(),
            filter = ctx.createBiquadFilter();
          convolver.buffer = ir;
          filter.type = "lowpass";
          filter.frequency.value = 3000 + q * 1500;
          convolver.connect(filter).connect(ctx.destination);
          return convolver;
        });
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
        const wet = ctx.createGain(),
          dry = ctx.createGain();
        dry.gain.value = 0.88;
        wet.gain.value = [0.18, 0.23, 0.27, 0.32][q];
        s.connect(g);
        g.connect(dry).connect(ctx.destination);
        g.connect(wet).connect(rooms[q]);
        s.onended = () => active--;
        s.start();
      } catch {
        active--;
      }
    },
    status: () => ({
      state: ctx?.state,
      files: names.length,
      decoded,
      reverb: rooms.map((n) => n.buffer.duration),
    }),
  };
})();
