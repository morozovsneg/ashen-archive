/* Card and paper Foley. No autoplay, no network dependency for the first tap. */
(() => {
  const base = new URL("../assets/audio/", document.currentScript.src),
    names = ["stone", "bronze", "silver", "gold"],
    roomLengths = [0.37, 0.49, 0.64, 0.85],
    tonic = 110; // A2, below the A and D drone in forest.mp3.
  let ctx, master, paper, wind, rooms = [], decoded = [], epoch = 0;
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

    // Two reusable one-second beds: wind and intermittent surface friction.
    // Random sparse contact pulses give the paper a dry, uneven grain.
    wind = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    paper = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const air = wind.getChannelData(0), fibres = paper.getChannelData(0);
    const decay = Math.exp(-1 / (ctx.sampleRate * .0014));
    let contact = 0, rasp = 0;
    for (let i=0; i<fibres.length; i++) {
      air[i] = Math.random() * 2 - 1;
      if (Math.random() < 630 / ctx.sampleRate) contact = .25 + Math.random() * 1.15;
      if (Math.random() < 93 / ctx.sampleRate) rasp = Math.random() * .94;
      fibres[i] = air[i] * (.16 + contact) * (.3 + rasp);
      rasp *= .9993;
      contact *= decay;
    }

    // Samples add material texture. Never stall the first tap on network or decode.
    decoded = [];
    const engine = ctx;
    if (document.body?.dataset.play) names.forEach(async (name, q) => {
      try {
        const response = await fetch(new URL("card-" + name + ".wav", base));
        if (!response.ok) return;
        const buffer = await engine.decodeAudioData(await response.arrayBuffer());
        if (engine === ctx) decoded[q] = buffer;
      } catch {
        // A synthesized pluck below also works offline.
      }
    });
    rooms = [];
  }

  // Initialising four convolution graphs adds a noticeable pause to the first tap.
  function room(q) {
    if (rooms[q]) return rooms[q];
    const duration = roomLengths[q],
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
          Math.exp((-t * 7) / duration) *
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
    filter.frequency.value = 2680 + q * 640;
    convolver.connect(filter).connect(master);
    rooms[q] = convolver;
    return convolver;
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
  function setVolume(value) {
    if (!Number.isFinite(value) || value <= 0) return stop();
    if (master) master.gain.setTargetAtTime(Math.min(1, value), ctx.currentTime, 0.006);
  }
  window.addEventListener("pagehide", stop);

  const random = (low, high) => low + Math.random() * (high - low);
  const mixing = {
    // Relative level and room send. The book stays close, the ending opens out.
    pick:[1,.19], lift:[1.05,.14], drop:[1,.18], return:[.92,.17],
    fuse:[1,.35], new:[1,.42], success:[.95,.32], aim:[.93,.16],
    hit:[1,.28], page:[.75,.09], flip:[.8,.11], spring:[1,.46], knock:[1,.46],
  };
  function voiceFor(q, kind) {
    const t = ctx.currentTime;
    let rapid = false;
    for (const v of voices) {
      // The exact time of the reveal depends on motion settings and first discovery.
      if ((v.kind === "fuse" && (kind === "new" || kind === "success")) ||
          (v.kind === "spring" && kind === "knock") ||
          (v.kind === kind && (kind === "new" || kind === "spring" || kind === "knock"))) retire(v);
      if (v.kind === kind && t - v.start < 0.115) rapid = true;
    }
    if (voices.size >= 5) retire(voices.values().next().value);
    const [level, send] = mixing[kind];
    const mix = ctx.createGain(), wet = ctx.createGain();
    mix.gain.value = level * random(0.94, 1.04) * (rapid ? 0.78 : 1);
    let pan;
    if (ctx.createStereoPanner && ["lift", "drop", "pick", "return", "page", "flip"].includes(kind)) {
      // Keep the table close to centre. A page moves further across the book.
      pan = ctx.createStereoPanner();
      const page = kind === "page" || kind === "flip";
      const from = page ? .22 : random(-.15,.15);
      // Recover the centre attenuation of the equal-power panner.
      mix.gain.value *= Math.SQRT2;
      pan.pan.setValueAtTime(from,t);
      pan.pan.linearRampToValueAtTime(page ? -.22 : 0,t + (page ? .28 : .13));
      mix.connect(pan).connect(master);
    } else mix.connect(master);
    wet.gain.value = 3.7 * send;
    mix.connect(wet).connect(room(kind === "new" ? 3 : q));
    const v = {kind, q, mix, wet, pan, nodes:new Set(), start:t, size:random(.93, 1.07)};
    voices.add(v);
    return v;
  }

  // Every source in a gesture shares a bus so that a mute also cancels future notes.
  function playSource(v, src, t, duration, level, attack = 0, filter) {
    const envelope = ctx.createGain(), amp = envelope.gain;
    if (attack) {
      amp.setValueAtTime(0, t);
      amp.linearRampToValueAtTime(level, t + attack);
      amp.exponentialRampToValueAtTime(level * .13, t + attack + (duration - attack) * .56);
      amp.exponentialRampToValueAtTime(.0001, t + duration);
    } else amp.value = level;
    (filter ? src.connect(filter) : src).connect(envelope).connect(v.mix);
    if (src.buffer === paper || src.buffer === wind) src.start(t, Math.random());
    else src.start(t);
    src.stop(t + duration);
    v.nodes.add(src);
    src.onended = () => {
      v.nodes.delete(src);
      if (!v.nodes.size) {
        voices.delete(v);
        v.mix.disconnect();
        v.wet.disconnect();
        v.pan?.disconnect();
      }
    };
  }

  // A different patch of the shared noise bed on each stroke, with a moving
  // band-pass for paper against paper. The attack controls which edge is lifted.
  function rub(v, t, duration, from, to, level, attack = .008) {
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    src.buffer = duration > .4 ? wind : paper;
    src.loop = true;
    filter.type = "bandpass";
    filter.Q.value = random(.6, 1.1);
    filter.frequency.setValueAtTime(from * v.size, t);
    filter.frequency.exponentialRampToValueAtTime(to * v.size, t + duration * .83);
    playSource(v, src, t, duration, level, attack, filter);
  }
  function ring(v, t, duration, from, to, level, attack = .003, shape = "sine") {
    const src = ctx.createOscillator();
    src.type = shape;
    src.frequency.setValueAtTime(from, t);
    src.frequency.exponentialRampToValueAtTime(to, t + Math.min(.031, duration * .35));
    playSource(v, src, t, duration, level, attack);
  }
  // A stiff card touches the table edge first, then the face lands.
  // Three very brief, inharmonic modes colour the impact on the wood.
  function wood(v,t,amount,weight=1) {
    const hz = 191 * v.size / weight, body = t+random(.003,.008);
    rub(v,t,.033,2850,2040,amount * .73,.001);
    rub(v,body,.086,1210,680,amount * 1.2,.002);
    ring(v,body,.089,hz,hz,amount*.24,.001);
    ring(v,body,.063,hz*1.82,hz*1.82,amount*.21,.001);
    ring(v,t,.038,hz*3.54,hz*3.54,amount*.16,.001,"triangle");
  }
  function press(v, t, amount, weight = 1) {
    const sample = decoded[v.q];
    if (sample) {
      const src = ctx.createBufferSource();
      src.buffer = sample;
      src.playbackRate.value = v.size;
      playSource(v, src, t, sample.duration / v.size, amount * [.22,.135,.11,.08][v.q]);
    }
    wood(v,t,amount * (sample ? .88 : 1),weight);
    rub(v,t+.012,.107,1840,1490,amount * .68,.003);
    rub(v,t+random(.029,.056),.052,1260,950,amount * .61,.001);
  }
  // The pentatonic notes remain consonant when actions overlap. A slower,
  // detuned partial widens the long notes without bending the attack.
  function overtone(v,t,degree,duration,level,school) {
    const step = 12 * Math.floor(degree / 5) + [0,3,5,7,10][degree % 5];
    const hz = tonic * 2 ** (step / 12);
    const attack = [.025,.018,.024,.035][school];
    ring(v,t,duration,hz,hz,level,attack);
    const partial = hz * [2.002,3.012,2.01,1.005][school];
    ring(v,t,duration * .76,partial,partial,level * .31,attack);
    if (duration > .8) ring(v,t+.033,duration*.93,hz*.995,hz*.996,level*.64,.14);
  }

  function lift(v,t) {
    rub(v,t,.093,2050,2390,.78,.004);
    rub(v,t+.011,.157,750,1420,.81,.053);
    rub(v,t+random(.028,.039),.070,3050,1920,.46,.003);
    ring(v,t,.044,480*v.size,480*v.size,.123,.001,"triangle");
    ring(v,t+.008,.064,302*v.size,298*v.size,.111);
  }
  function page(v,t) {
    const k = v.kind === "flip" ? .62 : 1;
    const corner = t + .17*k;
    rub(v,t,.20*k,1950,2440,.74,.051*k);
    rub(v,t+.036*k,.28*k,890,1460,.85,.093*k);
    rub(v,corner,.158*k,3230,1910,.54,.008);
    ring(v,corner,.054,339*v.size,322*v.size,.114,.002,"triangle");
    wood(v,corner+.059*k,.37,1.14);
    rub(v,corner+.073*k,.15*k,1820,1300,.47);
  }
  function spring(v,t) {
    // The last thaw. A few drops and two phrases of birdsong.
    rub(v,t,4.35,920,1630,.082,.64);
    rub(v,t+.9,3.8,490,810,.067,.76);
    for (const [at,hz] of [[.06,845],[.39,1170],[1.04,730],[1.21,1050],[2.67,700]]) {
      rub(v,t+at,.043,3200,1750,.24,.001);
      ring(v,t+at,.16,hz*.93,hz*1.05,.155,.002);
      ring(v,t+at,.063,hz*1.64,hz*1.99,.081,.002);
      ring(v,t+at+.022,.105,386,401,.077,.003);
    }
    for (const [time,from,peak,to,duration] of [
      [1.46,1570,2300,1960,.19],[1.68,1890,2540,2010,.15],
      [1.86,2080,2430,1870,.11],[2,2020,2360,1850,.12],
      [2.14,1980,2330,1760,.14],[2.77,1730,2250,1980,.27],
      [3.07,1950,2480,2280,.19],[3.3,2170,2310,1510,.28],
    ]) {
      const src = ctx.createOscillator(), at = t + time;
      src.frequency.setValueAtTime(from, at);
      src.frequency.exponentialRampToValueAtTime(peak, at + duration * .36);
      src.frequency.exponentialRampToValueAtTime(to, at + duration * .8);
      playSource(v, src, at, duration, .082, duration * .35);
    }
  }
  // Wait for the player to knock, however long they spend reading.
  function knock(v,t) {
    for (const [at,intensity] of [[.055,1],[.455,.87]]) {
      wood(v,t+at,intensity,1.15);
      ring(v,t+at,.265,99,96,.16*intensity);
      rub(v,t+at+.016,.052,1160,810,.74*intensity,.001);
      rub(v,t+at+.068,.081,1740,1350,.23*intensity,.002);
    }
  }

  function perform(v,id) {
    const {q,kind,size} = v, t = ctx.currentTime + .004;
    const school = Math.max(0, window.AshVeil?.school?.(id) ?? 0);
    const pitch = [3,0,5,7][school] + q;
    const chime = (at,step,seconds,level) => overtone(v,t+at,step,seconds,level,school);
    switch (kind) {
      case "lift":
        lift(v,t);
        break;
      case "pick":
      case "drop": {
        const at = kind === "pick" ? random(.067,.098) : .007;
        if (kind === "pick") lift(v,t);
        press(v,t+at,.91);
        chime(at+.011,pitch,.37 + q*.045,.061);
        break;
      }
      case "return":
        rub(v,t,.18,2240,1520,.77,.024);
        ring(v,t,.053,385*size,379*size,.116,.002,"triangle");
        press(v,t+.108,.62,1.15);
        break;
      case "fuse":
        lift(v,t);
        wood(v,t+.059,.6);
        rub(v,t,.55,540,1190,.24,.31);
        rub(v,t+.12,.45,1480,1000,.123,.22);
        ring(v,t,.55,tonic,tonic,.136,.168);
        ring(v,t+.055,.52,tonic*1.5,tonic*1.5,.109,.154);
        chime(.088,8,.52,.06);
        chime(.224,10,.39,.066);
        break;
      case "new":
        press(v,t,1,1.21);
        rub(v,t,.82,670,2430,.26,.073);
        ring(v,t,.89,tonic*.55,tonic*.5,.19,.078);
        chime(.004,0,1.42,.156);
        chime(.016,3,1.21,.121);
        chime(.038,6,1.33,.118);
        chime(.077,10+q,1.27,.101);
        chime(.254,8,1.15,.087);
        break;
      case "success":
        press(v,t,.84);
        chime(.026,pitch,.57,.122);
        chime(.074,pitch+3,.52,.087);
        break;
      case "aim":
        rub(v,t,.128,1560,2710,.65);
        press(v,t+.031,.8,.82);
        chime(.039,pitch+2,.37,.075);
        break;
      case "hit":
        rub(v,t,.119,1150,2650,.83,.037);
        press(v,t+.053,1.05,1.18);
        ring(v,t+.053,.26,99,86,.33);
        ring(v,t+.051,.21,164,159,.17);
        wood(v,t+.103,.43,.89);
        rub(v,t+.059,.31,[2800,1060,1970,2350][school],870,.69);
        chime(.082,pitch,.65,.104);
        break;
      case "page":
      case "flip":
        page(v,t);
        break;
      case "spring":
        spring(v,t);
        break;
      case "knock":
        knock(v,t);
        break;
    }
  }

  window.ArchiveAudio = {
    async play(q = 0, volume = .5, kind = "pick", id = "") {
      if (!Number.isFinite(volume) || volume <= 0) {
        stop();
        return false;
      }
      const ticket = epoch;
      if (!await unlock() || ticket !== epoch) return false;
      const rank = Number.isInteger(q) && q >= 0 && q <= 3 ? q : 0;
      // A stale game tab can still request the previous story's cues.
      if (kind === "home" || kind === "call") kind = "new";
      if (kind === "listen") kind = "page";
      if (!Object.prototype.hasOwnProperty.call(mixing,kind)) kind = "pick";
      let voice;
      try {
        setVolume(volume);
        voice = voiceFor(rank,kind);
        perform(voice,id);
        return true;
      } catch {
        if (voice) retire(voice);
        return false;
      }
    },
    stop, setVolume,
    status: () => ({
      state: ctx?.state,
      files: names.length,
      decoded: decoded.filter(Boolean).length,
      reverb: roomLengths.slice(),
      active: voices.size,
    }),
  };
})();
