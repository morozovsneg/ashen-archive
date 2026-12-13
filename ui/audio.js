/* Short Foley, discovery cadence and card motifs. No autoplay. */
(() => {
  const base = new URL("../assets/audio/", document.currentScript.src),
    names = ["stone", "bronze", "silver", "gold"];
  let ctx, master, rooms = [], decoded = [], epoch = 0;
  const voices = new Set();

  function setup() {
    voices.clear();
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    // Leave 3 dB of headroom after the browser compressor's automatic makeup gain.
    const output = ctx.createGain();
    output.gain.value = 0.70;
    master.connect(limiter).connect(output).connect(ctx.destination);

    // Samples add material texture. Never stall the first tap on network or decode.
    decoded = [];
    const engine = ctx;
    names.forEach(async (name, q) => {
      try {
        const response = await fetch(new URL("card-" + name + ".wav", base));
        if (!response.ok) return;
        const buffer = await engine.decodeAudioData(await response.arrayBuffer());
        if (engine === ctx) decoded[q] = buffer;
      } catch {
        // A synthesized pluck below also works offline.
      }
    });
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
      convolver.connect(filter).connect(master);
      return convolver;
    });
  }

  async function unlock() {
    try {
      if (!ctx || ctx.state === "closed") setup();
      if (ctx.state !== "running") {
        // Some mobile browsers leave resume() pending if user activation expired.
        let timer;
        try {
          await Promise.race([
            ctx.resume(),
            new Promise(resolve => {timer = setTimeout(resolve, 600)}),
          ]);
        } finally {
          clearTimeout(timer);
        }
      }
      return ctx.state === "running";
    } catch {
      return false;
    }
  }
  for (const type of ["pointerdown", "touchend", "keydown"])
    document.addEventListener(type, unlock, {passive:true});

  function retire(voice) {
    voices.delete(voice);
    const t = ctx.currentTime;
    voice.mix.gain.setTargetAtTime(0, t, 0.005);
    for (const source of voice.nodes) source.stop(t + 0.03);
  }
  function stop() {
    epoch++;
    if (!master) return;
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.004);
    for (const voice of voices) retire(voice);
  }
  window.addEventListener("pagehide", stop);

  function voiceFor(q, kind) {
    // Limit rapid taps and allow a fresh melody to take over from a fading one.
    if (kind !== "pick")
      for (const voice of voices) if (voice.kind !== "pick") retire(voice);
    if (voices.size >= 4) retire([...voices].find(v => v.kind === "pick"));
    const mix = ctx.createGain(), wet = ctx.createGain();
    mix.connect(master);
    wet.gain.value = kind === "pick" ? 0.18 : 0.42;
    mix.connect(wet).connect(rooms[q]);
    const voice = {kind, mix, nodes:new Set()};
    voices.add(voice);
    return voice;
  }

  function sound(voice, src, t, duration, level, attack = 0) {
    const env = ctx.createGain();
    if (attack) {
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(level, t + attack);
      env.gain.exponentialRampToValueAtTime(level * 0.08, t + duration * 0.68);
      env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    } else env.gain.value = level;
    src.connect(env).connect(voice.mix);
    voice.nodes.add(src);
    src.onended = () => {
      voice.nodes.delete(src);
      if (!voice.nodes.size) {
        voices.delete(voice);
        voice.mix.disconnect();
      }
    };
    src.start(t);
    src.stop(t + duration);
  }

  // A shared minor pentatonic scale keeps overlapping gestures consonant.
  function note(voice, degree, t, duration, level, school) {
    const semitones = 12 * Math.floor(degree / 5) + [0,3,5,7,10][degree % 5];
    const hz = 146.83 * 2 ** (semitones / 12);
    const attack = voice.kind === "pick" ? 0.004 : [0.012,0.008,0.022,0.052][school];
    const body = ctx.createOscillator(), shimmer = ctx.createOscillator();
    body.type = school === 0 || school === 1 ? "triangle" : "sine";
    body.frequency.setValueAtTime(hz * (school === 2 ? 1.07 : 1.01), t);
    body.frequency.exponentialRampToValueAtTime(hz, t + 0.04);
    shimmer.frequency.value = hz * [2.002,3.015,2.01,1.005][school];
    sound(voice, body, t, duration, level, attack);
    sound(voice, shimmer, t, duration * 0.76, level * [0.24,0.23,0.34,0.45][school], attack);
  }

  // A pair of knocks means “I'm here”. The third is Iva asking to come home.
  function knock(voice,t){
    const body=ctx.createOscillator(), edge=ctx.createOscillator();
    body.frequency.setValueAtTime(264,t);
    body.frequency.exponentialRampToValueAtTime(144,t+0.035);
    edge.type='triangle';
    edge.frequency.value=771;
    sound(voice,body,t,0.14,0.55,0.002);
    sound(voice,edge,t,0.046,0.17,0.001);
  }
  function melody(voice, q, id) {
    const t = ctx.currentTime + 0.004;
    const school = Math.max(0, window.AshVeil?.school(id) ?? 0);
    const index = Math.max(0, Object.keys(window.NextEngine?.content.names || {}).indexOf(id));
    const sample = decoded[q];
    const pitch = [3,0,5,7][school] + q;
    if (voice.kind === "home" || voice.kind === "call") {
      knock(voice,t);
      knock(voice,t+0.24);
      if(voice.kind === "home")knock(voice,t+0.48);
      note(voice,0,t+0.08,1.42,0.16,1);
      const offset=voice.kind === "home"?0.73:0.47;
      [pitch,8,10+q].forEach((degree,i)=>note(voice,degree,t+offset+0.12*i,1.1,0.26,school));
      return;
    }
    if (voice.kind !== "listen" && sample) {
      const src = ctx.createBufferSource();
      src.buffer = sample;
      sound(voice, src, t, sample.duration, 0.78);
    }
    if (voice.kind === "pick") {
      note(voice, pitch, t, 0.32 + q * 0.04, sample ? 0.27 : 0.56, school);
      return;
    }
    if (voice.kind === "new") {
      note(voice, 0, t, 1.1, 0.32, 1);
      [3,5,8,10 + q].forEach((step,i) =>
        note(voice, step, t + i * 0.118, 0.94, 0.32 - i * 0.035, school));
      return;
    }
    // The opening note voices the school. Three base-four digits give each
    // of the 55 cards a repeatable, distinct phrase. Rank lifts the cadence.
    const steps = [pitch, 2 + index % 4, 5 + (index >> 2) % 4, 8 - (index >> 4) % 4, 5 + q];
    note(voice, 0, t, 2.45, 0.22, 1);
    steps.forEach((step,i) => note(voice, step, t + [0,0.32,0.64,1.13,1.57][i],
      i === 4 ? 1.24 : 0.96, i === 0 ? 0.38 : 0.33, school));
  }

  window.ArchiveAudio = {
    async play(q = 0, volume = 0.5, kind = "pick", id = "") {
      if (!Number.isFinite(volume) || volume <= 0) {
        stop();
        return false;
      }
      const ticket = epoch;
      if (!await unlock() || ticket !== epoch) return false;
      const rank = Number.isInteger(q) && q >= 0 && q <= 3 ? q : 0;
      master.gain.setTargetAtTime(Math.min(1,volume),ctx.currentTime,0.004);
      const voice = voiceFor(rank, kind);
      try {
        melody(voice, rank, id);
        return true;
      } catch {
        retire(voice);
        return false;
      }
    },
    stop,
    status: () => ({
      state: ctx?.state,
      files: names.length,
      decoded: decoded.filter(Boolean).length,
      reverb: rooms.map((n) => n.buffer.duration),
    }),
  };
})();
