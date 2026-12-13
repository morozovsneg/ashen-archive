/* Shared table UI: isolated demo or opt-in local game (?play=1). */
(() => {
  "use strict";
  if (document.body.dataset.veil && (window.archiveLoadFailed || !window.LabArt || !window.AshVeil)) return;
  if(document.body.dataset.folio && !window.ArchiveDesk)return;
  const { names, recipes, lore, hints } = window.LabCatalog;
  const E = window.NextEngine,
    totalCards = Object.keys(names).length;
  const places = E.content.world;
  let selectedSite = "hearth";
  const sceneBase = new URL(".", document.currentScript.src),
    assets = new URL("../../assets/", sceneBase).href,
    assetURL = (path) => new URL(path, sceneBase).href;
  const ui = window.ArchiveUI.create({
      assets,
      cards: names,
      frame: "../design/table-lab/rim.webp",
    }),
    $ = (s) => document.querySelector(s),
    R = ["I", "II", "III", "IV"];
  const playing =
    document.body.dataset.play === "true" ||
    new URLSearchParams(location.search).get("play") === "1";
  let saveSession = null,
    saveReady = false,
    saveBlocked = false,
    saveInvalid = false;
  let model,
    inputs = [null, null],
    batch = 1,
    busy = false,
    mode = matchMedia("(pointer:coarse)").matches ? "direction" : "lane",
    sound = true,
    drag = null,
    pointer = null,
    modal = null,
    viewer = null,
    rafTime = 0,
    toastTimer,
    restoreFocus = null,
    context,
    generation = 0;
  const settingsVisible = () => !!$(".settings-panel");
  function tutorialActive() {
    return !!model?.tutorial && model.tutorial.step < 14;
  }
  function tutorialAllowed(target, kind = "click") {
    if (
      saveBlocked ||
      target.closest?.("#asset-loader,#asset-warning,#save-notice")
    )
      return true;
    if (target.closest?.("#settings-open")) return true;
    if (settingsVisible()) return !!target.closest?.("#overlay");
    if (!tutorialActive()) return true;
    if (target.closest?.("[data-coach-next]")) return true;
    const st = model.tutorial.step;
    const selectors = {
      0: "[data-coach-next]",
      1: drag ? '[data-slot="0"]' : '[data-hand="fire"]',
      2: '[data-hand="earth"]',
      3: "#plus",
      4: "#craft",
      5: ".inspect-stage,[data-listen]",
      6: ".inspect-stage,[data-close]",
      7: "[data-coach-next]",
      8: drag ? '[data-source="0"]' : '[data-hand="fire"]',
      9: drag ? '[data-source="1"]' : '[data-hand="earth"]',
      10: "#progress-open,#nav-atlas",
      11: ".atlas-panel-v2 [data-close]",
      12: "#collect",
    };
    return !!target.closest?.(selectors[st] || "[data-coach-next]");
  }
  for (const name of ["pointerdown", "click", "keydown"])
    document.addEventListener(
      name,
      (e) => {
        if (
          name === "keydown" &&
          e.key === "Tab" &&
          tutorialActive() &&
          !settingsVisible()
        ) {
          const nodes = [
            ...document.querySelectorAll(
              'button:not(:disabled),[tabindex="0"]',
            ),
          ].filter(
            (n) =>
              n.getClientRects().length &&
              getComputedStyle(n).visibility !== "hidden" &&
              !n.closest("[inert],[hidden]") &&
              tutorialAllowed(n),
          );
          if (nodes.length) {
            const i = nodes.indexOf(document.activeElement);
            nodes[
              (i + (e.shiftKey ? -1 : 1) + nodes.length) % nodes.length
            ].focus({ preventScroll: true });
          }
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        if (
          name === "keydown" &&
          !["Enter", " ", "Escape", "Tab"].includes(e.key)
        )
          return;
        if (!tutorialAllowed(e.target, name)) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      true,
    );
  document.addEventListener(
    "click",
    (e) => {
      if (e.target.closest("[data-coach-next]")) {
        const st = model.tutorial?.step;
        if (st === 0) model.tutorial.step = 1;
        if (st === 7) model.tutorial.step = 8;
        coach();
        persist();
      }
    },
    true,
  );
  for (const name of ["wheel", "touchmove"])
    document.addEventListener(
      name,
      (e) => {
        if (
          tutorialActive() &&
          model.tutorial.step === 11 &&
          !settingsVisible()
        ) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      { capture: true, passive: false },
    );
  document.addEventListener(
    "keydown",
    (e) => {
      if (
        tutorialActive() &&
        model.tutorial.step === 11 &&
        !settingsVisible() &&
        ["PageDown", "PageUp", "Home", "End", "ArrowDown", "ArrowUp"].includes(
          e.key,
        )
      )
        e.preventDefault();
    },
    true,
  );
  let lastCoachStep = -1;
  let coachBox = null,
    coachRing = null;
  function coach() {
    coachBox?.remove();
    coachRing?.remove();
    coachBox = coachRing = null;
    document.body.classList.toggle(
      "tutorial-atlas",
      tutorialActive() && model.tutorial.step === 11 && !settingsVisible(),
    );
    if (!tutorialActive() || settingsVisible()) return;
    const st = model.tutorial.step;
    const entries = [
      [
        ".production-plinth",
        "Ты проснулся без памяти. Вокруг нет мира — только четыре начала. Вспомни его заново, соединяя карты.",
        "Начать",
      ],
      [
        drag ? '[data-slot="0"]' : '[data-hand="fire"]',
        drag
          ? "Положи Огонь в подсвеченное место."
          : "Возьми Огонь и перетащи его на стол.",
      ],
      ['[data-hand="earth"]', "Землю можно добавить двойным нажатием."],
      [".stepper", "Сделай сразу две Лавы: увеличь количество до 2."],
      ["#craft", "Огонь + Земля — Лава. Соедини сразу две карты."],
      [
        ".inspector",
        "Карту можно вращать: зажми её и поведи мышью. I — её ранг. Нажми «Прислушаться», чтобы открыть историю.",
      ],
      [".inspector", "История открыта. Вернись к столу, чтобы продолжить."],
      [
        '[data-hand="fire"]',
        "Осталось 2 карты — стопка подсвечена жёлтым. При одной карте предупреждение станет красным.",
        "Понятно",
      ],
      [
        drag ? '[data-source="0"]' : '[data-hand="fire"]',
        "Перетащи Огонь в первое место Кузни. Карта останется там и начнёт производство.",
      ],
      [
        drag ? '[data-source="1"]' : '[data-hand="earth"]',
        "Теперь перетащи Землю во второе место Кузни. В руке останется 1 карта — красная подсветка.",
      ],
      ["#progress-open", "Пока Кузня работает, открой Атлас."],
      [
        ".atlas-panel-v2 [data-close]",
        "Здесь хранятся наборы. Справа у каждого свои ранги и награда, снизу — прогресс. Расход карт не отменяет собранный набор. Нажми на подсвеченный крестик.",
      ],
      [
        "#collect",
        "Кузня произвела карты. Забери их — и экспериментируй дальше.",
      ],
    ];
    const ent = entries[st];
    if (!ent) return;
    const target = $(ent[0]);
    if (!target) return;
    const r = target.getBoundingClientRect();
    coachRing = document.createElement("div");
    coachRing.className = "coach-ring";
    Object.assign(coachRing.style, {
      left: Math.max(0, r.left - 5) + "px",
      top: Math.max(0, r.top - 5) + "px",
      width: r.width + 10 + "px",
      height: r.height + 10 + "px",
    });
    document.body.append(coachRing);
    coachBox = document.createElement("aside");
    coachBox.className = "coach-box";
    coachBox.setAttribute("role", "status");
    coachBox.innerHTML = `<small>${st === 0 ? "Пепельный архив" : "Первые шаги · " + st + " / 12"}</small><p>${ent[1]}</p>${ent[2] ? `<button class="primary" data-coach-next>${ent[2]}</button>` : ""}`;
    if (st === 5 || st === 6) {
      coachRing.remove();
      coachRing = null;
      coachBox.classList.add("coach-inline");
      $(".inspector .panel-actions [data-close]").disabled = st === 5;
      $(".inspector>.close").disabled = st === 5;
      $(".inspect-details").prepend(coachBox);
      if (lastCoachStep !== st || document.activeElement === document.body) {
        $(
          st === 5 ? "[data-listen]" : ".inspector .panel-actions [data-close]",
        )?.focus({ preventScroll: true });
        lastCoachStep = st;
      }
      return;
    }
    document.body.append(coachBox);
    if (lastCoachStep !== st || document.activeElement === document.body) {
      const focus = ent[2]
        ? coachBox.querySelector("button")
        : st === 3
          ? $("#plus")
          : st === 11
            ? $(".atlas-panel-v2 [data-close]")
            : target.matches("button")
              ? target
              : null;
      focus?.focus({ preventScroll: true });
      lastCoachStep = st;
    }
    const width = Math.min(340, innerWidth - 24);
    coachBox.style.width = width + "px";
    const height = coachBox.offsetHeight;
    let top = r.bottom + 16;
    if (top + height > innerHeight - 12)
      top = Math.max(12, r.top - height - 16);
    Object.assign(coachBox.style, {
      width: width + "px",
      left:
        Math.max(
          12,
          Math.min(innerWidth - width - 12, r.left + r.width / 2 - width / 2),
        ) + "px",
      top: top + "px",
    });
  }
  window.addEventListener("resize", () => requestAnimationFrame(coach));
  window.addEventListener("archive-assets-ready", () =>
    requestAnimationFrame(coach),
  );
  const log = [];
  const emit = (type, data = {}) => {
    log.push({ at: Math.round(performance.now()), type, ...data });
    if (log.length > 600) log.shift();
  };
  const veilRules = document.body.dataset.veil && window.AshVeil;
  function fresh(rich = false) {
    generation++;
    $(".ritual").classList.remove("forging");
    model = {
      economyVersion: 2,
      worldUpgrades: {},
      atlasRanks: {},
      lifeGuideSeen: rich,
      formulaSizeSeen: false,
      tutorial:
        playing && !rich
          ? { step: 0, tierHint: false, inputs: [null, null], batch: 1 }
          : null,
      stock: {},
      seen: new Set(["fire", "earth", "water", "air"]),
      awake: new Set(["fire", "earth", "water", "air"]),
      q: {},
      sources: [
        { id: "fire", q: 0, bank: 3, progress: 0 },
        { id: "earth", q: 0, bank: 3, progress: 0.4 },
      ],
      collected: false,
      replaced: false,
      crafted: false,
      warned: false,
      world: false,
      worldDone: [],
      worldJob: null,
      pendingStory: null,
      trackedWorld: null,
      capacity: 1440,
      seed: 12345,
      records: {},
      xp: 0,
      atlasCoachSeen: false,
      catalyst: null,
      thirdUnlocked: rich,
      experiments: [],
      gold: rich ? 250 : 0,
      offers: [],
      offerTime: 120,
      offerEpoch: 0,
      offersLoaded: -1,
      recovery: {},
      rescued: false,
    };
    Object.keys(names).forEach((id) => {
      model.stock[id] = [
        rich ? 18 : 8,
        rich ? 4 : 0,
        rich ? 1 : 0,
        rich ? 1 : 0,
      ];
      model.q[id] = 0;
      if (rich || model.seen.has(id)) model.records[id] = rich ? 3 : 0;
      if (rich) {
        model.seen.add(id);
        model.awake.add(id);
      } else if (!model.seen.has(id)) model.stock[id] = [0, 0, 0, 0];
    });
    if (playing && !rich) {
      model.sources = [];
      for (const id of ["fire", "earth", "water", "air"])
        model.stock[id][0] = 4;
    }
    if (veilRules) {
      model.veil=veilRules.initial();
      model.tutorial=null;
      if(!rich) model.sources=[{id:"fire",q:0,bank:0,progress:0},{id:"earth",q:0,bank:0,progress:0}];
      model.replaced=true;
    }
    selectedSite = "hearth";
    if (rich) model.xp = 220;
    inputs = [null, null];
    batch = 1;
    busy = false;
    emit("reset", { rich });
    render();
  }
  const qty = (id, q) => model.stock[id][q];
  const pending = () => model.sources.reduce((n, s) => n + s.bank, 0);
  let primedLava=false;
  const artFor=id=>({lava:'lava.webp',golem:'golem.webp'}[id] || window.LabArt.cards[id]);
  const portrait=id=>assetURL(artFor(id));
  function primeArt(id){
    const art=artFor(id);
    if(!art)return;
    const image=new Image();
    image.fetchPriority="high";
    image.src=assetURL(typeof art==="string"?art:art.sheet);
  }
  function artMarkup(id) {
    const a = artFor(id);
    if (!a) return '<span class="pending-art" aria-hidden="true">✧</span>';
    if (typeof a === "string")
      return `<img data-archive-src="${assetURL(a)}" alt="" draggable="false">`;
    const [x0, y0, w, h] = a.rect,
      [width, height] = a.size,
      camera = a.camera,
      scale = Math.max(1000 / w, 1626 / h) * camera.zoom;
    const sw = (w * scale) / 10,
      sh = (h * scale) / 16.26,
      left = (100 - sw) / 2 + camera.x * 100,
      top = (100 - sh) / 2 + camera.y * 100;
    const svg = (cls, style = "") =>
      `<svg class="${cls}" viewBox="${x0} ${y0} ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="${style}"><image data-archive-src="${assetURL(a.sheet)}" width="${width}" height="${height}"/></svg>`;
    return (
      svg("art-atmosphere") +
      svg(
        "art-camera",
        `left:${left}%;top:${top}%;width:${sw}%;height:${sh}%;filter:brightness(${camera.brightness})`,
      )
    );
  }
  function mystery(id) {
    return `<button class="card rank-0 mystery-card" data-hint="${id}" aria-label="Подсказка неизвестной формулы"><span class="card-print"><span class="art unknown-art"><span>✧</span></span><img class="frame" src="${assetURL('rim.webp')}" alt="" draggable="false"></span></button>`;
  }
  const card = (id, q, attrs = "") =>
    ui
      .card(id, q, attrs + (model?.veil?.red.includes(id) ? ' data-blood="true"' : ''))
      .replace(
        `aria-label="${names[id]}, ранг ${R[q]}"`,
        `aria-label="${names[id]} ${R[q]}, карта"`,
      )
      .replace(
        "font-size:68px",
        names[id].length > 16 ? "font-size:49px" : "font-size:68px",
      )
      .replace(
        `<img src="${assets}art/${id}.webp" alt="" draggable="false">`,
        artMarkup(id),
      )
      .replace(
        '<span class="art">',
        '<span class="card-print"><span class="art">',
      )
      .replace('<span class="rank-mark">', '</span> <span class="rank-mark">');
  function toast(text) {
    clearTimeout(toastTimer);
    $("#toast").textContent = text;
    $("#toast").classList.add("visible");
    toastTimer = setTimeout(
      () => $("#toast").classList.remove("visible"),
      2300,
    );
  }
  function tone(q = 0, kind = 'pick', id) {
    if (sound && volume > 0) return window.ArchiveAudio?.play(q, volume, kind, id);
  }
  function setEffects(enabled, preview=true) {
    sound=enabled;
    if(sound && !volume)volume=.5;
    if(!sound)window.ArchiveAudio?.stop?.();
    else if(preview)tone(1);
    desk?.audioLabel();
    persist();
  }
  function render() {
    if (veilRules) {
      const v=model.veil;
      const nav=$("#nav-table");
      nav.innerHTML='<span><svg class="v-glyph" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 1 28 17 16 31 4 17Z M16 6V26M8 17Q16 6 24 17Q16 26 8 17Z"/><circle cx="16" cy="17" r="3"/></svg></span>'+(v.run?.phase==="camp"?"Добыча":v.run?"Поход":"Завеса");
      nav.classList.toggle("summon",!!v.run||(!v.cleared&&model.seen.size>4));
      document.body.classList.toggle("first-fusion",model.seen.size===4&&!Object.values(model.records).some(q=>q>0));
      $("#nav-world").hidden=model.seen.size===4;
    }
    // Never leave an unavailable rank or a stale card selected after using
    // the same copy in the forge, a trade, a building or a promotion.
    if(desk && !busy)inputs=inputs.map(c=>{
      if(!c||!qty(c.id,c.q))return null;
      model.q[c.id]=c.q;
      return c;
    });
    const scroll = $("#hand-rail").scrollLeft;
    $("#sources").innerHTML = model.sources
      .map(
        (s, i) =>
          `<div class="source" data-source="${i}" aria-label="Кузня ${names[s.id]}"><div class="source-visual">${card(s.id, s.q, `data-inspect="${s.id}" data-q="${s.q}"`)}<b class="quantity source-quantity" data-digits="${String(s.bank).length}" data-bank="${i}">${s.bank}</b></div><div class="source-progress" role="progressbar" aria-label="Прогресс производства" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(s.progress * 100)}"><i data-progress="${i}" style="width:${s.progress * 100}%"></i></div><small data-time="${i}"></small>${s.id === "lava" && model.catalyst?.id === "phoenix" ? `<button class="source-mode ${s.origins ? "active" : ""}" data-source-mode="${i}" aria-label="Выход Лавы: ${s.origins ? "Огонь и Земля" : "Лава"}" title="Изменить выход Кузни">⇄</button>` : ""}</div>`,
      )
      .join("");
    for (let i = model.sources.length; i < 3; i++) {
      const unlocked = i < 2 || model.thirdUnlocked;
      $("#sources").insertAdjacentHTML(
        "beforeend",
        `<button class="source source-vacant ${unlocked ? "" : "locked"}" ${unlocked ? `data-source="${i}"` : "data-third-slot"} aria-label="${unlocked ? "Свободное место Кузни " + (i + 1) : "Третье место: создай Немой мост"}"><span>${ui.icon(unlocked ? "plus" : "lock")}</span></button>`,
      );
    }
    $("#catalyst-mount").innerHTML = catalystSeat();
    $("#journal-open").innerHTML = ui.icon("flask");
    $("#formula-size").hidden = !E.triplesUnlocked(model);
    $("#formula-size").disabled = !E.triplesUnlocked(model);
    $("#formula-size").textContent = inputs.length + " карты";
    $("#formula-size").classList.toggle(
      "needs-introduction",
      !model.formulaSizeSeen,
    );
    $("#formula-size").title =
      inputs.length === 2
        ? "Добавить третий ингредиент"
        : "Вернуться к двум ингредиентам";
    $("#settings-open").innerHTML = ui.icon("settings");
    $("#nav-business").hidden = !economy();
    $("#ingredients").innerHTML = inputs
      .map(
        (x, i) =>
          `${i ? '<span class="ingredient-plus" aria-hidden="true">+</span>' : ""}<div class="ingredient" role="group" data-slot="${i}" aria-label="Ингредиент ${i + 1}">${x ? card(x.id, x.q, `data-inspect="${x.id}" data-q="${x.q}"`) + `<button class="remove" data-remove="${i}" aria-label="Убрать ингредиент">×</button>` : ""}</div>`,
      )
      .join("");
    $("#hand-rail").innerHTML = Object.keys(names)
      .filter((id) => model.seen.has(id) && model.stock[id].some((n) => n > 0))
      .map((id) => {
        let q = model.q[id];
        if (!qty(id, q)) {
          q = model.stock[id].findIndex((n) => n > 0);
          model.q[id] = q;
        }
        const n = qty(id, q);
        return `<div class="stack ${n === 1 ? "last" : n === 2 ? "low" : ""}" style="--stack:${Math.min(10, n)}"><span class="stock-aura" aria-hidden="true"></span>${card(id, q, `data-hand="${id}" data-q="${q}"`)}<span class="quantity" data-digits="${String(n).length}">${n}</span>${!model.awake.has(id) && (LabCatalog.elements.includes(id)||id==="life") ? `<button class="moon-awaken" data-awake-open="${id}" data-q="${q}" aria-label="Пробудить ${names[id]}" title="Пробудить карту для Кузни">${ui.icon("moon")}</button>` : ""}<div class="rank-switch" role="group" aria-label="Ранг ${names[id]}">${R.map((r, v) => `<button data-rank="${id}" data-q="${v}" aria-label="${names[id]}, ранг ${r}, ${qty(id, v)} карт" aria-pressed="${v === q}" aria-disabled="${qty(id, v) === 0}" title="${qty(id, v) ? names[id] + " " + r + ": " + qty(id, v) : "Нет карт ранга " + r + ". Повысь карты в окне осмотра."}">${r}</button>`).join("")}</div></div>`;
      })
      .join("");
    $("#hand-rail").scrollLeft = scroll;
    $("#progress-open").removeAttribute("aria-label");
    $("#progress-open").innerHTML =
      `<span class="book-spine" aria-hidden="true">✧</span><span class="book-title"><strong>Атлас</strong><span>${model.seen.size} / ${totalCards} открытий</span>${meter(model.seen.size, totalCards, "Открытия Атласа")}</span>`;
    desk?.layout();
    update();
    requestAnimationFrame(updateScroll);
    window.ArchiveAssets?.check();
    requestAnimationFrame(coach);
    persist();
  }
  function formula() {
    const a = inputs.filter(Boolean);
    if (a.length !== inputs.length) return null;
    return recipes.find(
      (r) =>
        r.slice(0, -1).sort().join() ===
        a
          .map((x) => x.id)
          .sort()
          .join(),
    );
  }
  function maxBatch() {
    if (inputs.some((x) => !x)) return 0;
    const one = E.quote(model,inputs);
    if (!one.ok || (desk && !one.id)) return 0;
    const limits = Object.entries(one.cost).map(([key,n])=>{
      const [id,q]=key.split(":");
      return Math.floor(qty(id,+q)/n);
    });
    return Math.min(desk?100:25,...limits);
  }
  function batchDialog() {
    const limit=maxBatch();
    if (busy || saveBlocked || !limit) return;
    const offer=E.quote(model,inputs), id=offer.id;
    const name=model.seen.has(id)?names[id]:"Новая карта";
    const target=E.trackedWorld(model);
    const desired=offer.q===0 && target?.cost.find(([k])=>k===id);
    const needed=desired?desired[1]-qty(id,0):0;
    const quick=[...new Set([1,5,10,25,50].filter(n=>n<limit))].map(n=>'<button type="button" class="secondary" data-amount="'+n+'">'+n+'</button>').join('');
    openPanel("Сколько создать?",
      '<form class="a-quantity" novalidate><label>'+name+' · '+R[offer.q]+
      '<input inputmode="numeric" step="1" autocomplete="off" type="number" min="1" max="'+limit+'" value="'+batch+'" aria-describedby="a-price"></label>'+
      '<div>'+quick+'<button type="button" class="secondary" data-amount="'+limit+'">Макс. '+limit+'</button></div>'+
      (needed>0&&needed<=limit?'<button type="button" class="d-text" data-amount="'+needed+'">'+target.name+' · нужно ещё '+needed+'</button>':'')+
      '<p id="a-price" aria-live="polite"></p><button class="primary" type="submit">Выбрать</button></form>',"a-batch");
    const form=$(".a-quantity"),input=form.querySelector("input"), submit=form.querySelector("[type=submit]");
    const preview=()=>{
      const n=input.valueAsNumber;
      const valid=Number.isInteger(n) && n>=1 && n<=limit;
      submit.disabled=!valid;
      input.setAttribute("aria-invalid",String(!valid));
      $("#a-price").textContent=valid?"Уйдёт "+inputs.map(c=>names[c.id]+" "+R[c.q]+" ×"+n).join(" · "):"Введи целое число от 1 до "+limit;
      submit.textContent=valid?"Выбрать · "+n:"Выбрать";
    };
    form.addEventListener("input",preview);
    form.addEventListener("click",event=>{
      const n=event.target.dataset.amount;
      if(n){input.value=n;preview();}
    });
    form.onsubmit=event=>{
      event.preventDefault();
      if(!form.isConnected||saveBlocked||busy||submit.disabled)return;
      const n=input.valueAsNumber;
      if(!E.quote(model,inputs,n).ok)return;
      batch=n;
      close();
      update();
      $("#craft").focus({preventScroll:true});
    };
    preview();
    if(!matchMedia("(pointer:coarse)").matches)input.select();
  }
  function textIfChanged(node, text) {
    text = String(text);
    if (node.textContent !== text) node.textContent = text;
  }
  function attrIfChanged(node, key, value) {
    value = String(value);
    if (node.getAttribute(key) !== value) node.setAttribute(key, value);
  }
  function updateProduction() {
    const n = pending();
    const disabled = n === 0 || busy;
    if ($("#collect").disabled !== disabled) $("#collect").disabled = disabled;
    textIfChanged($("#ready-total"), n);
    attrIfChanged(
      $("#collect"),
      "aria-label",
      `Забрать все готовые карты: ${n}`,
    );
    const cold=desk && model.sources.some(s=>E.cooling(s)>1);
    if(desk){
      const collect=$("#collect");
      collect.classList.toggle("a-cool",!!cold);
      textIfChanged(collect.querySelector("span"),cold?(matchMedia("(max-width:750px)").matches?"Разогреть":"Разогреть и забрать"):"Забрать");
      const nextClaim=model.sources.some(x=>inputs.some(c=>c?.id===x.id&&c.q===x.q&&qty(c.id,c.q)<2)&&x.bank);
      collect.classList.toggle("a-focus",!disabled&&model.veil.tips!==false&&(nextClaim||!model.collected&&model.seen.size>4&&!model.veil.run));
      attrIfChanged(collect,"title",cold?"Кузня остывает. Забери копии, чтобы вернуть полную скорость.":"Отправить все готовые копии в руку");
    }
    model.sources.forEach((s, i) => {
      const t = $(`[data-time="${i}"]`);
      if (t) {
        if(desk)t.closest(".source").classList.toggle("a-cold",E.cooling(s)>1);
        textIfChanged($(`[data-bank="${i}"]`), s.bank);
        attrIfChanged(
          $(`[data-bank="${i}"]`),
          "data-digits",
          String(s.bank).length,
        );
        attrIfChanged(
          $(`[data-source="${i}"]`),
          "aria-label",
          `Кузня ${names[s.id]}, готово карт — ${s.bank}`,
        );
        attrIfChanged(
          $(`[data-progress="${i}"]`).parentElement,
          "aria-valuenow",
          Math.round(s.progress * 100),
        );
        $(`[data-progress="${i}"]`).style.width =
          (s.progress * 100) + "%";
        textIfChanged(
          t,
          Math.max(1, Math.ceil((1 - s.progress) * cycle(s))) + " сек.",
        );
      }
    });
  }
  function update() {
    updateProduction();
    if(desk && model.seen.size===4 && inputs.some(c=>c?.id==="fire"||c?.id==="earth") && !primedLava){
      primedLava=true;
      primeArt("lava");
    }
    const complete = inputs.every(Boolean),
      higher =
        complete &&
        E.recipe(inputs) &&
        ((E.content.recipeRanks[E.recipe(inputs).at(-1)] || 0) > 0 ||
          Object.values(
            E.content.rules[E.recipe(inputs).at(-1)]?.requires || {},
          ).some((q) => q > 0));
    if (
      !tutorialActive() &&
      model.tutorial &&
      !model.tutorial.tierHint &&
      higher
    ) {
      model.tutorial.tierHint = true;
      toast(
        "Нужен новый ранг: открой карту в Атласе и повысь её. Ранг II открывает Первый очаг в Мире.",
      );
    }
    const max = maxBatch();
    batch = Math.max(1, Math.min(batch, max || 1));
    $("#batch").textContent = batch;
    $("#batch").disabled = !max || busy;
    $("#batch").setAttribute("aria-label","Количество карт · "+batch+". Ввести количество");
    $("#minus").disabled = batch <= 1 || busy;
    $("#plus").disabled = batch >= max || busy;
    $("#craft").disabled = !max || busy;
    $("#craft").textContent = busy
      ? "Проявляется…"
      : batch > 1
        ? "Соединить · " + batch
        : "Соединить";
    const f = formula(),
      quote = inputs.every(Boolean) ? E.quote(model, inputs) : null;
    $("#recipe-hint").textContent = inputs.some((x) => !x)
      ? "Что родится между двумя началами?"
      : quote && !quote.ok
        ? quote.reason
        : f
          ? model.seen.has(f.at(-1))
            ? names[f.at(-1)] + " · " + R[quote.q]
            : "Пустота готова обрести новую форму."
          : "Неизведанное сочетание · карты будут потрачены";
    const g = $("#goal");
    g.textContent = !model.collected
      ? "Забери первые карты из Кузни"
      : !model.replaced
        ? "Перетащи Воду из руки на любое место Кузни"
        : !model.crafted
          ? "Соедини два разных начала"
          : "Первый круг пройден. Попробуй другую формулу.";
    const tracked = places.find((p) => p.id === model.trackedWorld);
    $("#tracked-quest").hidden = !!desk || !tracked;
    if (!desk && tracked)
      $("#tracked-quest").textContent =
        tracked.name +
        " · " +
        tracked.cost.map(([id, n]) => qty(id, 0) + "/" + n).join(" · ");
    if (tracked)
      g.textContent =
        tracked.name +
        " · " +
        tracked.cost
          .map(([id, n]) => `${names[id]} ${qty(id, 0)}/${n}`)
          .join(" · ");
    g.classList.toggle(
      "finished",
      model.crafted && model.replaced && model.collected && !tracked,
    );
    document
      .querySelectorAll(".guided")
      .forEach((n) => n.classList.remove("guided"));
    if(veilRules){
      const v=model.veil;
      g.textContent=model.seen.size===4?"Из пепла верни миру весну.":v.run?"Поход за Завесу":veilRules.boss(v).title;
      if(!inputs.some(Boolean)){
        $("#recipe-hint").textContent=model.seen.size===4?"Выбери две разные стихии и соедини их.":
          v.run?"Поход сохранён. Вернись за Завесу.":!v.cleared?"Завеса открыта. Собери руку против стража.":
          !model.worldDone.length&&!model.worldJob?"Первый очаг в Мире откроет ранг II.":
          model.worldJob?"Кузня работает. Готовь карты для похода.":"За Завесой · "+veilRules.boss(v).title;
      } else if(!complete) $("#recipe-hint").textContent=inputs.filter(x=>!x).length===2?"Выбери ещё две карты.":"Выбери ещё одну карту.";
      if(!desk)$("#hand-instruction").textContent="Перетащи карту в Кузню, чтобы получать копии";
      if(model.seen.size===4&&complete&&max) $("#craft").classList.add("guided");
      desk?.update();
      return;
    }
    if (!model.collected) $("#collect").classList.add("guided");
    else if (!model.replaced) {
      document.querySelector('[data-hand="water"]')?.classList.add("guided");
      document
        .querySelectorAll("[data-source]")
        .forEach((n) => n.classList.add("guided"));
    } else if (!model.crafted) {
      if (inputs.every(Boolean)) $("#craft").classList.add("guided");
      else
        ["fire", "earth"].forEach((id) =>
          document
            .querySelector(`[data-hand="${id}"]`)
            ?.classList.add("guided"),
        );
    }
  }
  function cycle(s) {
    return E.cycle(model, s);
  }
  function collect() {
    if (busy || !pending()) return;
    const warmed=desk && model.sources.some(s=>E.cooling(s)>1);
    const n = E.collect(model);
    model.collected = true;
    if (tutorialActive() && model.tutorial.step === 12)
      model.tutorial.step = 14;
    emit("collect", { count: n });
    tone(0);
    render();
    toast((warmed?"Кузня снова горит · +":"В руке +") + n + " " + ({one:"карта",few:"карты"}[new Intl.PluralRules("ru").select(n)]||"карт"));
  }
  function choose(id, q) {
    if (busy || modal) return;
    if (tutorialActive()) {
      if (model.tutorial.step === 1 && id === "fire") return put(0, id, q);
      if (model.tutorial.step === 8 && id === "fire")
        return replaceSource(0, id, q);
      if (model.tutorial.step === 9 && id === "earth")
        return replaceSource(1, id, q);
      if (!(model.tutorial.step === 2 && id === "earth")) return;
    }
    if (LabCatalog.helperIDs.includes(id)) return setCatalyst(id, q);
    const old=inputs.findIndex(c=>c?.id===id);
    if(desk && old>=0 && inputs[old].q!==q)return put(old,id,q);
    const at = inputs.findIndex((x) => !x);
    if (at < 0) {
      toast("Убери одну карту из формулы");
      return;
    }
    const reserved = inputs.filter((x) => x?.id === id && x.q === q).length;
    if (qty(id, q) <= reserved) {
      toast("Все свободные карты уже в формуле");
      return;
    }
    inputs[at] = { id, q };
    if (tutorialActive() && model.tutorial.step === 2 && id === "earth")
      model.tutorial.step = 3;
    emit("ingredient", { id, q, slot: at });
    tone(q,"pick",id);
    render();
  }
  function put(slot, id, q) {
    if (busy) return;
    if (
      tutorialActive() &&
      !(model.tutorial.step === 1 && id === "fire" && slot === 0)
    )
      return;
    const other = inputs.filter(
      (x, i) => i !== slot && x?.id === id && x.q === q,
    ).length;
    if (qty(id, q) <= other) {
      toast("Не хватает свободных карт");
      return;
    }
    inputs[slot] = { id, q };
    if (
      tutorialActive() &&
      model.tutorial.step === 1 &&
      id === "fire" &&
      slot === 0
    )
      model.tutorial.step = 2;
    emit("ingredient", { id, q, slot, drag: true });
    tone(q,"drop",id);
    render();
  }
  function replaceSource(i, id, q, confirmed = false) {
    if (busy || qty(id, q) < 1) return;
    if (
      tutorialActive() &&
      !(
        (model.tutorial.step === 8 && id === "fire" && i === 0) ||
        (model.tutorial.step === 9 && id === "earth" && i === 1)
      )
    )
      return;
    if (!LabCatalog.elements.includes(id) && id !== "life")
      return toast("На столе помощника можно отправить в Кузню");
    const old = model.sources[i];
    if (i === 2 && !model.thirdUnlocked) return;
    if (!model.awake.has(id)) return showAwakening(i, id, q);
    if (!old) {
      if (!E.replace(model, i, id, q).ok) return;
      if (tutorialActive()) {
        model.tutorial.step = i === 0 ? 9 : 10;
        checkLast();
      }
      tone(q,"drop",id);
      render();
      return;
    }
    if (old.id === id && old.q === q) {
      toast("Эта карта уже стоит здесь");
      return;
    }
    if (!model.awake.has(id)) {
      showAwakening(i, id, q);
      return;
    }
    const gathered = desk && old.bank ? E.collect(model) : 0;
    if (gathered) {
      model.collected = true;
      emit("collect", { count: gathered });
    }
    if (old.bank > 0 && !desk && !model.warned && !confirmed) {
      openPanel(
        "Сначала забери карты",
        `<div class="action-summary"><div class="action-card">${card(old.id, old.q)}<span class="quantity">${old.bank}</span></div><div><p><b class="loss-count">При замене карты пропадут.</b></p><small>Забери накопленные копии перед заменой.</small></div></div><div class="panel-actions"><button class="primary" data-collect-replace="${i}" data-id="${id}" data-q="${q}">Собрать всё и заменить</button><button class="secondary" data-force-replace="${i}" data-id="${id}" data-q="${q}">Заменить с потерей</button></div>`,
      );
      return;
    }
    if (!E.replace(model, i, id, q).ok) return;
    model.replaced = true;
    model.q[id] = q;
    emit("replace", { slot: i, id, q, lost: old.bank });
    tone(q,"drop",id);
    render();
    toast((gathered ? "В руку +" + gathered + " · " : "") + names[id] + " " + R[q] + " в Кузне");
  }
  function showAwakening(i,id,q){
    if(desk && !busy && !saveBlocked && qty(id,q)>0)return desk.awaken(i,id,q);
    if(desk)return;
    const total = model.stock[id].reduce((n, v) => n + v, 0),
      can = total >= 4;
    openPanel(
      "Открыть производство",
      `<div class="action-summary"><div class="action-card">${card(id, q)}</div><div><p>Потратить <b>3 карты</b></p><small>Ещё одна останется в Кузне.</small></div></div><div class="panel-actions"><button class="primary" data-awake="${i}" data-id="${id}" data-q="${q}" ${can ? "" : "disabled"}>Открыть · 3 карты</button><button class="secondary" data-close>Вернуться</button></div>${can ? "" : "<p>Нужно всего 4 карты, включая карту для Кузни.</p>"}`,
    );
  }
  function prepareCopies(id,missing){
    if(!model.seen.has(id))return;
    const cost=$(".world-map-panel")&&E.trackedWorld(model)?.cost;
    const choices=cost?E.planRecipe(model,id,missing,cost):E.planRecipe(model,id);
    if(!choices)return recipeHint(id);
    inputs=choices;
    if(desk)for(const card of choices)model.q[card.id]=card.q;
    batch=Math.max(1,Math.min(missing,maxBatch()));
    close();
    render();
    toast("Проверь ранг и количество перед слиянием");
  }
  function recoverable() {
    return ["fire", "earth", "water", "air"].filter(
      (id) =>
        !model.stock[id].some((n) => n > 0) &&
        !model.sources.some((s) => s.id === id),
    );
  }
  function checkLast() {
    for (const event of E.recoverMissing(model)) {
      emit(event.kind, { id: event.id });
      toast(
        event.kind === "rescued"
          ? "Стихия снова в руке · " + names[event.id] + ". В следующий раз подожди 20 секунд."
          : names[event.id] + ": восстановление 20 секунд.",
      );
    }
  }
  // Protect scarce ranks, especially the first II. Try only affordable replacements
  // with the same result and batch size, including recipe-specific rank requirements.
  function cheaperMix(quote){
    const same=inputs.map(c=>({...c}));
    let saved=false;
    for(const c of same){
      const high=c.q;
      for(let q=quote.q;q<high;q++){
        c.q=q;
        const offer=E.quote(model,same,batch);
        if(offer.ok&&offer.id===quote.id&&offer.q===quote.q){saved=true;break}
        c.q=high;
      }
    }
    return saved?same:null;
  }
  function craft(decision) {
    if (saveBlocked || busy || !maxBatch()) return;
    if(desk){
      const result=E.quote(model,inputs,batch);
      if(!result.ok||!result.id)return;
      if(inputs.some(c=>c.q>result.q)){
        const cheaper=cheaperMix(result);
        if(decision==='save'&&cheaper)inputs=cheaper;
        else if(decision!=='use'&&(cheaper||!model.seen.has(result.id)&&!model.mixedRanksSeen)){
          const labels=cards=>cards.map(x=>names[x.id]+' '+R[x.q]).join(' + ');
          const outcome=(model.seen.has(result.id)?names[result.id]:'Новая карта')+' '+R[result.q]+(batch>1?' ×'+batch:'');
          openPanel('Проверь ранги',
            '<div class="a-cost">'+inputs.map(c=>'<div>'+card(c.id,c.q,'disabled')+'<span>'+names[c.id]+' '+R[c.q]+'</span></div>').join('')+'</div>'+
            '<h3>'+outcome+'</h3><p>Обычно результат получает младший ранг. Особые рецепты тратят ранг ингредиента.</p>'+
            (cheaper?'<p>Получится то же самое, если взять <b>'+labels(cheaper)+'</b>.</p>':'<p>На столе карта старшего ранга. При слиянии она сгорит.</p>')+
            '<div class="panel-actions">'+(cheaper?'<button class="primary" data-mix="save">Сберечь старший ранг</button>':'<button class="secondary" data-close>Сменить карты</button>')+
            '<button class="'+(cheaper?'secondary':'primary')+'" data-mix="use">Соединить выбранные</button></div>','a-mix');
          return;
        }
      }
      if(decision==='use')model.mixedRanksSeen=true;
      desk.beforeCraft();
    }
    const used = inputs.map((x) => ({ ...x })),
      count = batch,
      result = E.craft(model, used, count);
    if (!result.ok) return toast(result.reason);
    if (tutorialActive()) model.tutorial.step = 5;
    // The animation must never be responsible for committing a discovery.
    const {id,q,first}=result;
    if(id) {
      if(first)primeArt(id);
      model.experiments.push({inputs:used,id,q});
      model.q[id]=q;
      model.crafted=true;
      if(desk && first && model.seen.size===5 && model.veil.tips!==false)model.lesson={id,q,step:0};
    } else model.experiments.push({inputs:used,id:null});
    if(model.experiments.length>200)model.experiments.splice(0,model.experiments.length-200);
    checkLast();
    persist();
    busy = true;
    const ticket = generation;
    emit("craft-start", { inputs: used, count, success: !!result.id });
    $(".ritual").classList.add("forging");
    update();
    tone(result.q,"fuse",result.id);
    setTimeout(() => {
      if (ticket !== generation) return;
      busy = false;
      $(".ritual").classList.remove("forging");
      inputs = used.map(() => null);
      batch = 1;
      if (result.id) {
        render();
        tone(q,first?"new":"success",id);
        emit("craft-end", { id, q, count, first });
        if (first) inspect(id, q, true);
        else toast(names[id] + " " + R[q] + " · +" + count);
      } else {
        render();
        toast("Сочетание распалось. Карты потрачены.");
        emit("craft-failed");
      }
    }, desk ? (matchMedia("(prefers-reduced-motion: reduce)").matches||document.body.classList.contains("still-table")?70:result.first?900:430) : 1250);
  }
  function openHTML(html) {
    restoreFocus = document.activeElement;
    $("#toast").classList.remove("visible");
    $("#overlay").innerHTML = html;
    $("#overlay").hidden = false;
    desk?.panelReady();
    $(".workbench").inert = true;
    modal = true;
    $("#overlay button")?.focus({ preventScroll: true });
    window.ArchiveAssets?.check();
    requestAnimationFrame(coach);
  }
  function openPanel(title, body, kind = "") {
    viewer = null;
    openHTML(
      `<section class="panel ${kind}" role="dialog" aria-modal="true" aria-label="${title.replace(/<[^>]*>/g,"")}"><header class="panel-header"><h2>${title}</h2>${kind === "atlas-panel" ? `<span class="collection-count">${model.seen.size} / 10</span>` : ""}<button class="close" data-close aria-label="Закрыть">×</button></header>${body}</section>`,
    );
  }
  let atlasReturn = null,
    promotionContext = null;
  function rememberAtlas() {
    const panel = $(".atlas-panel-v2");
    if (!panel) return;
    atlasReturn = {
      page: atlasPage,
      leaf: atlasLeaf,
      top: panel.scrollTop,
      rails: [...panel.querySelectorAll(".atlas-cards")].map(
        (e) => e.scrollLeft,
      ),
    };
  }
  function close() {
    if (!modal) return;
    if($(".d-ending"))window.ArchiveAudio?.stop?.();
    if(model.lesson && $(".inspector")){model.lesson=null;persist()}
    if(desk?.goBack())return;
    const promotionPanel = !!$(".promotion-panel");
    if (promotionPanel) promotionContext = null;
    if (
      atlasReturn &&
      (viewer || $(".hint-panel") || promotionPanel) &&
      !tutorialActive()
    ) {
      const saved = atlasReturn;
      atlasReturn = null;
      atlasPage = saved.page;
      atlasLeaf = saved.leaf;
      atlas();
      requestAnimationFrame(() => {
        const panel = $(".atlas-panel-v2");
        panel.scrollTop = saved.top;
        panel
          .querySelectorAll(".atlas-cards")
          .forEach((e, i) => (e.scrollLeft = saved.rails[i] || 0));
      });
      return;
    }
    if (tutorialActive() && !settingsVisible()) {
      if (model.tutorial.step === 6) model.tutorial.step = 7;
      else if (model.tutorial.step === 11) model.tutorial.step = 12;
    }
    $("#overlay").hidden = true;
    if (!saveBlocked) $(".workbench").inert = false;
    $("#overlay").innerHTML = "";
    viewer = null;
    modal = null;
    emit("close");
    update();
    window.ArchiveAssets?.check();
    requestAnimationFrame(coach);
    if (restoreFocus?.isConnected) restoreFocus.focus({ preventScroll: true });
    else $("#nav-table").focus({ preventScroll: true });
  }
  function inspect(id, q, discovery = false) {
    if ($(".atlas-panel-v2")) rememberAtlas();
    else if (!$(".inspector") && !$(".promotion-panel")) atlasReturn = null;
    const back = atlasReturn ? "В Атлас" : "К столу";
    const known = model.stock[id].map(
      (n, i) =>
        n > 0 ||
        (model.records[id] ?? -1) >= i ||
        model.sources.some((s) => s.id === id && s.q === i),
    );
    const ranks =
      known.filter(Boolean).length > 1
        ? `<div class="inspect-ranks">${R.map((r, v) => `<button data-inspect-rank="${v}" aria-label="Ранг ${r}" class="${v === q ? "active" : ""}" ${known[v] ? "" : "disabled"}>${r}</button>`).join("")}</div>`
        : "";
    openHTML(`<section class="panel inspector card-inspector" role="dialog" aria-modal="true" aria-label="${names[id]}">
      <button class="close" data-close aria-label="${atlasReturn ? "Вернуться в Атлас" : "Вернуться к столу"}">×</button>
      <div class="inspect-visual"><div class="inspect-stage" tabindex="0" aria-label="Вращай карту пальцем, мышью или стрелками клавиатуры"><div class="rotor rank-${q}">
        ${[-1.5, -0.8, 0, 0.8, 1.5].map((d) => `<div class="edge" style="--depth:${d}px"></div>`).join("")}
        <div class="face front">${card(id, q)}</div><div class="face back" aria-label="Чешуйчатая рубашка"><img data-archive-src="${assetURL("verso.webp")}" alt="" draggable="false"></div>
      </div></div><svg class="rotate-cue" viewBox="0 0 110 25" aria-hidden="true"><path d="M7 7C20 25 90 25 103 7M7 7l1 9M7 7l9 1M103 7l-1 9M103 7l-9 1"/></svg></div>
      <div class="inspect-details">${ranks}
        ${expedition?'<p class="v-sigil">'+(model.veil.red.includes(id)?'Багрянец · ':'')+expedition.desc({id,q})+'</p>':''}
        <p class="lore">${lore[id]}</p>${LabCatalog.helperIDs.includes(id) ? `<p class="helper-effect">${helperDescription(id,q)}</p>` : ""}${model.catalyst?.id===id && model.catalyst.q===q ? `<button class="secondary" data-dismiss-catalyst>Снять помощника</button>` : LabCatalog.helperIDs.includes(id) ? `<button class="secondary" data-use-catalyst="${id}" data-q="${q}" ${qty(id, q) ? "" : "disabled"}>Помочь мастерской</button>` : ""}
        <div class="panel-actions">${'<button class="primary listen-action" data-listen>Прислушаться</button>'}${!discovery ? `<button class="secondary promote-action" data-promote="${id}" data-q="${q}"><span>Повысить карты</span><span class="promotion-price">Выбрать количество и ранг</span></button>` : ""}
          ${expedition&&discovery&&!model.veil.cleared&&!model.veil.run&&model.seen.size===5?'<button class="primary" data-veil="open">Войти за Завесу</button>':''}<button class="secondary" data-close>${back}</button></div>
      </div></section>`);
    if(!desk && expedition && discovery && !model.veil.cleared && !model.veil.run && model.seen.size===5){
      if(!desk)$(".inspector [data-listen]")?.remove();
      $(".inspector .lore").textContent="Твой оттиск разбудил стража. Сыграй эту карту в бою или сбереги её для другого рецепта. За победу получишь Огонь и Землю для Первого очага.";
    }
    viewer = { id, q, discovery, x: -5, y: -12, tx: -5, ty: -12, point: null };
    desk?.inspected(id,q,discovery);
    emit("inspect", { id, q, discovery });
  }

  const coinPlural=new Intl.PluralRules("ru");
  const coins=n=>promotionNumber.format(n)+" "+({one:"монета",few:"монеты"}[coinPlural.select(n)]||"монет");
  const promotionNumber = new Intl.NumberFormat("ru-RU");
  function openPromotions(id, backQ = 0, preserve = false) {
    if (busy || saveBlocked) return;
    if (!preserve || promotionContext?.id !== id)
      promotionContext = { id, backQ, counts: ["1", "1", "1"] };
    const inventory = R.map(
      (rank, q) =>
        `<span><b>${rank}</b><span>${promotionNumber.format(qty(id, q))}</span></span>`,
    ).join("");
    openPanel(
      "Повышение · " + names[id],
      `<p class="promotion-intro">Выбери количество карт нового ранга.</p><div class="promotion-stock" role="group" aria-label="В запасе">${inventory}</div><div class="promotion-conversions">${[0, 1, 2].map((q) => `<form class="promotion-row" data-promotion-form="${q}" novalidate><h3>${R[q]} → ${R[q + 1]}<small>${["4 карты", "5 карт", "6 карт"][q]} ${R[q]} за 1 карту ${R[q + 1]}</small></h3><div class="promotion-field"><label for="promotion-count-${q}">Сколько карт ${R[q + 1]} ранга?</label><span class="promotion-quantity"><input id="promotion-count-${q}" name="count" type="number" inputmode="numeric" autocomplete="off" min="1" max="${E.promotionLimit}" step="1" data-promotion-count="${q}" aria-describedby="promotion-cost-${q} promotion-status-${q}"><button type="button" class="secondary" data-promotion-max="${q}" aria-label="Макс. количество карт ${R[q + 1]}">Макс.</button></span></div><div class="promotion-cost"><p id="promotion-cost-${q}"></p><p id="promotion-status-${q}" class="promotion-status" role="status" aria-live="polite"></p></div><button type="submit" class="primary" data-promotion-submit="${q}">Повысить</button></form>`).join("")}</div><div class="panel-actions"><button class="secondary" data-promotion-back>К карте</button><button class="secondary" data-close>${atlasReturn ? "В Атлас" : "К столу"}</button></div>`,
      "promotion-panel",
    );
    for (let q = 0; q < 3; q++) {
      $("#promotion-count-" + q).value = promotionContext.counts[q];
      updatePromotionRow(q);
    }
    desk?.promotion(id,backQ,preserve);
  }
  function updatePromotionRow(q) {
    if (!promotionContext || !$(".promotion-panel")) return;
    const id = promotionContext.id,
      input = $("#promotion-count-" + q),
      count = Number(input.value),
      valid =
        input.value.trim() !== "" &&
        Number.isSafeInteger(count) &&
        count >= 1 &&
        count <= E.promotionLimit,
      quote = E.promotion(model, id, q, valid ? count : 1),
      available = E.promotion(model, id, q).max;
    const cost = $("#promotion-cost-" + q),
      status = $("#promotion-status-" + q),
      button = $(`[data-promotion-submit="${q}"]`);
    cost.textContent = valid
      ? "Потратить: " +
        promotionNumber.format(quote.cards) +
        " × " +
        names[id] +
        " " +
        R[q] +
        (quote.gold
          ? " + " + coins(quote.gold)
          : "")
      : "";
    status.textContent = !valid
      ? "Введи целое число от 1 до " + promotionNumber.format(E.promotionLimit)
      : quote.ok
        ? ""
        : quote.reason;
    if(valid&&quote.gold>0){
      const balance=document.createElement("button");
      balance.type="button";balance.dataset.business="";
      balance.className="d-text a-coins";
      balance.textContent="Дела · "+coins(model.gold);
      status.append(" ",balance);
    }
    input.setAttribute("aria-invalid", String(!valid));
    button.disabled = !valid || !quote.ok;
    button.textContent = valid
      ? "Повысить " + promotionNumber.format(count) + " → " + R[q + 1]
      : "Повысить";
    const maxButton = $(`[data-promotion-max="${q}"]`);
    maxButton.disabled = !available;
    maxButton.title =
      "Можно получить: " +
      promotionNumber.format(available) +
      " карт " +
      R[q + 1];
  }
  document.addEventListener("input", (event) => {
    const input = event.target;
    if (!input.matches?.("[data-promotion-count]") || !promotionContext) return;
    const q = +input.dataset.promotionCount;
    promotionContext.counts[q] = input.value;
    updatePromotionRow(q);
  });
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form.matches?.("[data-promotion-form]")) return;
    event.preventDefault();
    if (!promotionContext || saveBlocked || busy) return;
    const { id, backQ } = promotionContext,
      q = +form.dataset.promotionForm,
      count = Number($("#promotion-count-" + q).value),
      result = E.promotion(model, id, q, count, true);
    if (!result.ok) {
      updatePromotionRow(q);
      return;
    }
    const top = $(".promotion-panel").scrollTop;
    model.q[id] = desk ? q + 1 : qty(id, q) ? q : q+1;
    if(desk){
      promotionContext.backQ=q+1;
      for(const card of inputs)if(card?.id===id)card.q=q+1;
    }
    emit("promote", { id, from: q, to: q + 1, count });
    const max = E.promotion(model, id, q).max;
    promotionContext.counts[q] = String(Math.max(1, Math.min(count, max)));
    render();
    openPromotions(id, promotionContext.backQ, true);
    requestAnimationFrame(() => {
      const panel = $(".promotion-panel");
      if (!panel) return;
      panel.scrollTop = desk ? 0 : top;
      const button = panel.querySelector(".a-promoted button") || panel.querySelector(`[data-promotion-submit="${q}"]`);
      (button.disabled
        ? panel.querySelector("[data-promotion-back]")
        : button
      ).focus({ preventScroll: true });
    });
    tone(q + 1,"new",id);
    toast(
      "Получено: " +
        promotionNumber.format(count) +
        " × " +
        names[id] +
        " " +
        R[q + 1],
    );
  });

  function recipeHint(id,trail=[],reopen=false) {
    if ($(".atlas-panel-v2")) rememberAtlas();
    else if (!$(".hint-panel")) atlasReturn = null;
    model.atlasCoachSeen = true;
    if (!id) {
      const f = formula();
      id =
        f?.at(-1) ||
        recipes
          .find(
            (r) =>
              !model.seen.has(r.at(-1)) &&
              (!desk || ((r.length===3||E.triplesUnlocked(model)) && r.slice(0,-1).every(k=>model.seen.has(k)))) &&
              (!inputs[0] || r.includes(inputs[0].id)),
          )
          ?.at(-1) ||
        recipes.find(r=>!model.seen.has(r.at(-1)))?.at(-1) || "lava";
    }
    if(desk){
      const need=recipes.find(r=>r.at(-1)===id)?.slice(0,-1)||[];
      const rank=E.content.recipeRanks[id]||0,required=E.content.rules[id]?.requires||{};
      const locked=need.length===3&&!E.triplesUnlocked(model);
      if(locked){
        const missing=E.content.elements.slice(0,16).filter(k=>!model.seen.has(k));
        openPanel('Третий ингредиент','<p class="hint-verse">Этой карте нужны три ингредиента.</p><p>Заполни первые три листа Атласа. Открыто '+(16-missing.length)+' из 16. На столе появится кнопка «2 карты». Нажми её, чтобы добавить третье место.</p>'+
          '<div class="panel-actions"><button class="primary" data-desk="shelf:first:'+missing[0]+'">Найти в Атласе</button><button class="secondary" data-close>Назад</button></div>','hint-panel');
        return;
      }
      const known=model.seen.has(id),chosen=known?E.planRecipe(model,id):null;
      // Suggest the most affordable way to meet a shared rank gate, even for
      // an unknown recipe. The player still chooses the actual ingredients.
      function rankGap(k){
        if(model.stock[k].some((n,q)=>q>=rank&&n>0))return -1;
        if(!model.seen.has(k))return Infinity;
        let gap=1;
        for(let q=rank-1;q>=0;q--){
          const price=E.promotion(model,k,q).cards;
          gap=gap*price-model.stock[k][q];
          if(gap<=0)return rank-q;
        }
        return rank+gap;
      }
      const raised=rank?need.slice().sort((a,b)=>rankGap(a)-rankGap(b))[0]:null;
      const short=need.map((k,i)=>{
        const min=Math.max(required[k]||0,k===raised?rank:0),seen=model.seen.has(k);
        const current=chosen?.[i].q??min;
        const inventory=chosen?model.stock[k][current]:model.stock[k].slice(current).reduce((a,b)=>a+b,0);
        const nested=recipes.some(r=>r.at(-1)===k);
        const held=model.sources.some(src=>src.id===k);
        const label=names[k]+(min||current?' '+R[current]:'');
        const detail=!seen?'Загадка':!inventory?(model.stock[k].some(Boolean)?'Повысить':held?'В Кузне':'Нет в руке'):((chosen?'В руке · ':'Подойдут · ')+inventory);
        const attribute=nested?'data-nested-hint="'+k+'"':'disabled';
        return (i?'<span>+</span>':'')+'<div>'+ (seen?
          card(k,current,attribute):
          '<button class="h-missing" data-nested-hint="'+k+'" aria-label="Подсказка для карты '+names[k]+'">?</button>')+
          '<small>'+label+'</small><small class="a-have'+(inventory?'':' a-short')+'">'+
          (detail==='Повысить'?'<button data-raise="'+k+'">Повысить</button>':detail)+'</small></div>';
      }).join('');
      const note=rank?'Один из ингредиентов должен быть ранга '+R[rank]+(rank===3?'.':' или выше.'):
        Object.keys(required).length?'Указан минимальный ранг каждого ингредиента.':'Подойдут карты любого ранга.';
      const hand=chosen?'Выложить на стол':'К столу';
      const last=trail.at(-1);
      const back=last?'<button class="secondary" data-previous-hint>К рецепту «'+names[last]+'»</button>':
        '<button class="secondary" data-close>Назад</button>';
      const checkout=chosen?'<p>Будут выбраны '+chosen.map(x=>names[x.id]+' '+R[x.q]).join(' + ')+'.</p>':'';
      openPanel(known?'Рецепт · '+names[id]:'Загадка',
        (known?'':'<p class="hint-verse">'+(hints[id]||'Попробуй соединить разные стихии.')+'</p>')+
        '<details class="h-formula" '+(known||reopen?'open':'')+'><summary>'+(known?'Состав':'Показать рецепт')+'</summary><div>'+short+'</div><p>'+note+'</p>'+checkout+'</details>'+
        '<div class="panel-actions"><button class="primary" data-hint-table '+(chosen?'data-desk="repeat:1:'+id+'"':'')+'>'+hand+'</button>'+back+'</div>','hint-panel');
      $('.h-formula').ontoggle=({currentTarget:d})=>{
        if(d.open)d.querySelectorAll('.engraving textPath').forEach(t=>t.setAttribute('href',t.getAttribute('href')));
        window.ArchiveAssets.check();
      };
      document.querySelectorAll('[data-nested-hint]').forEach(n=>n.onclick=()=>recipeHint(n.dataset.nestedHint,[...trail,id]));
      document.querySelectorAll('[data-raise]').forEach(n=>n.onclick=()=>openPromotions(n.dataset.raise,model.q[n.dataset.raise]));
      if(last)$('[data-previous-hint]').onclick=()=>recipeHint(last,trail.slice(0,-1),true);
      emit("hint",{id});
      return;
    }
    openPanel(
      "Подсказка к рецепту",
      `<p class="hint-explanation">В загадке зашифрованы ингредиенты. Найди ${recipes.find((r) => r.at(-1) === id)?.length === 4 ? "3 подходящие карты" : "2 подходящие карты"} и соедини их на столе.</p><p class="hint-label">Загадка</p><p class="hint-verse">${id === "life" && !E.triplesUnlocked(model) ? "Сначала открой первые 16 стихий. Затем появится рецепт Жизни. " : ""}${hints[id] || "Два одинаковых начала не всегда рождают новое. Попробуй разные стихии."}</p><div class="panel-actions"><button class="primary" data-hint-table>Подобрать карты на столе</button>${atlasReturn ? '<button class="secondary" data-close>Вернуться в Атлас</button>' : ""}</div>`,
      "hint-panel",
    );
    emit("hint", { id });
  }
  function world() {
    const chapter = E.content.chapters[worldChapter],
      pagePlaces = places.slice(worldChapter * 4, worldChapter * 4 + 4);
    const site =
      pagePlaces.find((p) => p.id === selectedSite) ||
      pagePlaces.find((p) => !model.worldDone.includes(p.id)) ||
      pagePlaces[0];
    selectedSite = site.id;
    const index = places.indexOf(site),
      done = model.worldDone.includes(site.id),
      unlocked = index === 0 || model.worldDone.includes(places[index - 1].id),
      running = model.worldJob?.id === site.id;
    const can =
      unlocked &&
      !model.worldJob &&
      site.cost.every(([id, n]) => qty(id, 0) >= n);
    if(desk && window.ArchiveWorld)return window.ArchiveWorld({model,E,expedition,site,chapter,worldChapter,pagePlaces,places,index,done,unlocked,running,can,qty,card,portrait,ui,names,openPanel,worldUpgrade,emit,collect,world,persist,render});
    openPanel(
      "Мир из пустоты",
      chapters() +
        `<p class="chapter-intro">${chapter.intro}</p>` +
        `<div class="world-layout-v3"><section class="quest-map" style="--chapter-art:url('${assets}art/${chapter.art}.webp')" aria-label="Карта мест"><svg class="quest-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M22 76Q30 62 67 57T31 30Q47 13 76 13"/></svg>${pagePlaces
          .map((p) => {
            const i = places.indexOf(p);
            const finished = model.worldDone.includes(p.id),
              available = i === 0 || model.worldDone.includes(places[i - 1].id);
            return `<button class="quest-node ${p.id === site.id ? "selected" : ""} ${available ? "" : "locked"}" data-site="${p.id}" style="--node-x:${p.x}%;--node-y:${p.y}%" aria-pressed="${p.id === site.id}"><span class="node-seal">${ui.icon(finished ? "check" : available ? p.icon : "lock")}</span><strong>${p.name}</strong><small>${finished ? "Создано" : model.worldJob?.id === p.id ? "Создаётся" : available ? "Следующее место" : "Ещё закрыто"}</small></button>`;
          })
          .join(
            "",
          )}<p class="map-motto">Мир начинается с твоих рук.</p></section>
      <section class="site-detail"><img class="site-hero" src="${assets}art/${site.art}.webp" alt="" /><h3>${site.name}</h3><p class="site-intro">${site.intro}</p>
      ${unlocked ? `<div class="site-recipe" aria-label="Рецепт создания">${site.cost.map(([id, n]) => `<div class="recipe-card ${qty(id, 0) >= n ? "enough" : "missing"}">${model.seen.has(id) ? card(id, 0, `data-inspect="${id}" data-q="0"`) : `<button class="card back mystery-card" data-hint="${id}" aria-label="Подсказка неизвестного ингредиента">✧</button>`}<span><b>${qty(id, 0)}</b> / ${n}</span></div>`).join('<span class="cost-plus">+</span>')}</div><div class="site-reward">${ui.icon("star")}<span>${site.reward}</span></div>` : `<p class="site-lock">Сначала создай: ${places[Math.max(0, index - 1)].name}</p>`}
      <div class="site-command">${done ? `<button class="secondary" data-site-story="${site.id}">Прислушаться</button>` : running ? `<button class="primary" disabled>Создаётся…</button><span class="world-countdown">${Math.ceil(model.worldJob.remaining)} сек.</span>` : `<button class="primary" data-world-start="${site.id}" ${can ? "" : "disabled"}>Создать · ${site.name}</button><span class="site-duration">${site.seconds} сек.</span>`}</div>
      ${done ? worldUpgrade(site) : ""}
      ${!done && !running && unlocked && !can ? `<button class="text-link" data-world-goal="${site.id}">Отметить цель</button>` : ""}</section></div>`,
      "world-panel world-map-panel",
    );
    emit("world", { site: site.id });
  }
  function worldUpgrade(site) {
    const z = E.quoteUpgrade(model, site.id),
      l = model.worldUpgrades?.[site.id] || 0;
    return `<section class="world-upgrade"><h4>Улучшение · ${l} / 3</h4><p>${site.upgradeEffect}</p>${l < 3 ? `<p class="upgrade-cost">Стоимость: ${z.cost.map(([id, n]) => n + " × " + names[id] + " I").join(" + ")}</p><button class="primary" data-upgrade-site="${site.id}" ${z.ok ? "" : "disabled"}>Улучшить до ${l + 1}</button>` : '<p class="enough">Все улучшения получены</p>'}</section>`;
  }
  function siteStory(id) {
    const site = places.find((p) => p.id === id);
    selectedSite = id;
    worldChapter = Math.floor(places.indexOf(site) / 4);
    if(desk && window.ArchiveWorld?.story)return window.ArchiveWorld.story({site,portrait,places,openPanel,emit,ui,model});
    openPanel(
      site.name,
      `<p class="lore">${site.story}</p><p class="reward-note">${site.reward}</p><div class="panel-actions"><button class="primary" data-close>К столу</button><button class="secondary" data-world-return>Карта мира</button></div>`,
      "story-panel",
    );
    emit("world-story", { id });
  }
  function confirmWorld(id) {
    const site = places.find((p) => p.id === id);
    if (!site) return;
    openPanel(
      "Создать место",
      `<h3 class="confirm-site-name">${site.name}</h3><div class="site-recipe">${site.cost.map(([id, n]) => `<div class="recipe-card">${card(id, 0)}<span>−${n}</span></div>`).join('<span class="cost-plus">+</span>')}</div><p class="site-confirm-note">Карты спишутся после подтверждения.</p><div class="panel-actions"><button class="secondary" data-world-return>Назад</button><button class="primary" data-world-confirm="${id}">Подтвердить создание</button></div>`,
      "world-confirm",
    );
  }
  function meter(done, total, label) {
    return `<span class="linear-progress" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${Math.max(1, total)}" aria-valuenow="${Math.min(done, total)}"><i style="width:${Math.min(100, (done / Math.max(1, total)) * 100)}%"></i></span>`;
  }
  function level() {
    return 1 + Math.min(7, Math.floor(Math.sqrt(model.xp / 12)));
  }
  function economy() {
    return model.seen.has("gold");
  }
  function catalystSeat() {
    const c = model.catalyst;
    const locked = !LabCatalog.helperIDs.some((id) => model.seen.has(id));
    return `<div class="catalyst-seat ${c ? "occupied" : locked ? "locked" : ""}" data-catalyst="true" role="group" aria-label="Место помощника">${c ? card(c.id, c.q, `data-inspect="${c.id}" data-q="${c.q}"`) + `<button data-dismiss-catalyst class="remove" aria-label="Снять помощника и вернуть в руку">×</button>` : `<button data-catalyst-help aria-label="${locked ? "Нужно существо" : "Помощник"}, выбрать помощника">${ui.icon(locked ? "lock" : "companion")}<span>${locked ? "Нужно существо" : "Помощник"}</span></button>`}</div>`;
  }
  function setCatalyst(id, q) {
    if (busy || qty(id, q) < 1 || !LabCatalog.helperIDs.includes(id)) return;
    if (!E.equip(model, id, q)) return;
    tone(q,"drop",id);
    emit("catalyst", { id, q });
    render();
    toast(
      id === "golem"
        ? "Голем ускоряет выпуск Камня и Глины"
        : id === "phoenix"
          ? "Феникс открыл разложение Лавы"
          : names[id]+" помогает Кузне",
    );
  }
  function helperDescription(id,q=model.q[id]||0) {
    return E.helperDescription(model,id,q);
  }
  function catalystHelp() {
    const candidates = LabCatalog.helperIDs.filter((id) =>
      model.stock[id].some((n) => n > 0),
    );
    openPanel(
      "Помощник Кузни",
      `<p>Одна карта существа помогает мастерской и остаётся в этом месте.</p><div class="catalyst-choices">${candidates.map((id) => `<div>${card(id, model.q[id], `data-use-catalyst="${id}" data-q="${model.q[id]}"`)}<small>${helperDescription(id)}</small></div>`).join("") || "<p>Открой Жизнь и создай первого помощника.</p>"}</div><p class="smallprint">Один помощник резервируется. Смена возвращает его в руку; накопленные карты сохраняются.</p>`,
    );
  }
  let atlasPage = "elements",
    atlasRank = 0,
    atlasLeaf = 0,
    worldChapter = 0,
    music = null,
    volume = 0.5,
    musicOn = true,
    musicVolume = 0.14;
  function atlas() {
    if (desk) return desk.openAtlas();
    const page =
      LabCatalog.pages.find((p) => p.id === atlasPage) || LabCatalog.pages[0];
    model.atlasRanks ??= {};
    if (tutorialActive() && model.tutorial.step === 10)
      model.tutorial.step = 11;
    const visibleCards =
      page.id === "elements"
        ? atlasLeaf === 0
          ? page.cards.slice(0, 16)
          : page.cards.slice(16)
        : page.cards;
    const groups = E.content.sets.filter(
      (g) =>
        g.group === page.id && g.cards.some((id) => visibleCards.includes(id)),
    );
    const tabs = `<div class="atlas-tools-v2"><div class="atlas-pages">${LabCatalog.pages.map((p) => `<button data-atlas-page="${p.id}" aria-pressed="${p.id === atlasPage}">${p.name}</button>`).join("")}</div><button class="mastery-strip" data-mastery><span>Мастерство <b>${level()}</b></span>${meter(level() === 8 ? 1 : model.xp - (level() - 1) ** 2 * 12, level() === 8 ? 1 : (level() ** 2 - (level() - 1) ** 2) * 12, "Опыт мастерства")}<span aria-hidden="true">›</span></button></div>`;
    const content = groups
      .map((g) => {
        const q = model.atlasRanks[g.id] || 0,
          earned = E.setRank(model, g),
          n = g.cards.filter((id) => (model.records[id] ?? -1) >= q).length;
        return `<section class="atlas-set-v2" aria-label="${g.name}"><h3>${g.name}</h3><div class="atlas-set-layout"><div class="atlas-shelf"><div class="atlas-cards" tabindex="0" aria-label="Карты набора ${g.name}">${g.cards
          .map((id) => {
            const found = model.seen.has(id),
              record = model.records[id] ?? -1;
            return `<div class="atlas-entry ${found && record < q ? "missing-rank" : ""}">${found ? card(id, q, `data-atlas-card="${id}" data-q="${Math.min(record, q)}"`) : mystery(id)}${found ? `<small class="quantity">${qty(id, q)}</small>` : ""}</div>`;
          })
          .join(
            "",
          )}</div><div class="atlas-set-meter"><span>${n} / ${g.cards.length} · ${n === g.cards.length ? "Собрано" : "Открыто"} · ${R[q]}</span>${meter(n, g.cards.length, g.name + " " + R[q])}</div></div><aside class="atlas-binding"><div class="set-ranks" aria-label="Ранг набора ${g.name}">${R.map((r, v) => `<button data-set-rank="${g.id}" data-q="${v}" aria-label="${g.name}: ранг ${r}" aria-pressed="${v === q}">${r}${earned >= v ? '<span class="earned-mark" aria-label="собран">✓</span>' : ""}</button>`).join("")}</div><p class="set-effect ${earned >= q ? "earned" : ""}"><b>${earned >= q ? "Получено" : "За полный набор"}</b><span>${E.bonusText(g, q)}</span></p></aside></div></section>`;
      })
      .join("");
    openPanel(
      "Атлас",
      tabs +
        (page.id === "elements"
          ? `<div class="atlas-leaves"><button data-atlas-leaf="0" aria-pressed="${atlasLeaf === 0}">Первые 16 стихий</button><button data-atlas-leaf="1" aria-pressed="${atlasLeaf === 1}">Новые материалы</button></div>`
          : "") +
        (!model.atlasCoachSeen && page.cards.some((id) => !model.seen.has(id))
          ? `<aside class="atlas-coach"><span>Нажми закрытую карту — она подскажет сочетание.</span><button data-dismiss-coach>Понятно</button></aside>`
          : "") +
        content,
      "atlas-panel-v2",
    );
    const n = visibleCards.filter((id) => model.seen.has(id)).length;
    $(".atlas-panel-v2 .panel-header h2").insertAdjacentHTML(
      "afterend",
      `<div class="page-progress"><span>${n} / ${visibleCards.length} на странице</span>${meter(n, visibleCards.length, "Открытия страницы")}</div>`,
    );
    if (tutorialActive() && model.tutorial.step === 11 && !settingsVisible())
      $(".atlas-panel-v2").scrollTop = 0;
    emit("atlas", { page: atlasPage });
    persist();
  }
  function mastery() {
    const l = level(),
      floor = (l - 1) ** 2 * 12,
      ceiling = l * l * 12,
      b = E.bonuses(model);
    openPanel(
      "Мастерство",
      `<div class="mastery-detail"><h3>Уровень ${l}</h3><p>${model.xp} опыта${l < 8 ? ` · ещё ${ceiling - model.xp} до следующего уровня` : " · высшая ступень"}</p>${meter(l === 8 ? 1 : model.xp - floor, l === 8 ? 1 : ceiling - floor, "Опыт мастерства")}<p>+12 опыта за новое открытие, +8 за повышение карты. Уровень отмечает твой путь; награды даются за наборы и создание мест.</p><p>Кузня: +${Math.round(b.speed * 100)}% скорости · +${Math.round(b.rarity * 100)} из 100 к шансу карты ранга Кузни. Например, 28 из 100 превращаются в 30 из 100 при бонусе +2.</p></div><div class="panel-actions"><button class="primary" data-back-atlas>К наборам</button></div>`,
      "mastery-panel",
    );
  }
  function chapters() {
    const list = E.content.chapters,
      page = list[worldChapter],
      done = places
        .slice(worldChapter * 4, worldChapter * 4 + 4)
        .filter((p) => model.worldDone.includes(p.id)).length;
    return `<div class="chapter-navigation"><button data-chapter-prev ${worldChapter === 0 ? "disabled" : ""} aria-label="Предыдущая глава">‹</button><div><b>Глава ${R[worldChapter]} · ${page.name}</b><small>${done} / 4 мест · ${worldChapter + 1} / ${list.length} глав</small></div><button data-chapter-next ${worldChapter === list.length - 1 ? "disabled" : ""} aria-label="Следующая глава">›</button></div>`;
  }
  function journal() {
    const entries = model.experiments.slice(-20).reverse();
    const rows = entries.map((e, i) => {
      const index = model.experiments.length - 1 - i;
      const inputs = e.inputs.map((x) => card(x.id, x.q, "disabled")).join("<span>+</span>");
      const result = e.id ? card(e.id, e.q, "disabled") : '<span class="failed-result">✧</span>';
      return `<article class="experiment-row"><div class="experiment-formula">${inputs}<span>›</span>${result}</div>
        <div><small>${e.id ? names[e.id] + " " + R[e.q] : "Без результата"}</small>
        <button class="secondary" data-replay-experiment="${index}">На стол</button></div></article>`;
    });
    openPanel(
      model.experiments.length > 20 ? "Последние 20 опытов" : "Опыты",
      `<div class="experiment-list">${rows.join("") || '<p class="tr-note">Соедини две карты. Здесь можно будет повторить опыт.</p>'}</div>`,
      "trade journal-panel",
    );
  }
  function business() {
    if (!economy()) {
      openPanel("Дела", '<p class="tr-note">Открой карту «Золото», чтобы продавать излишки и выполнять заказы.</p>', "trade");
      return;
    }
    ensureOffers();
    const orders = model.offers.map((o) => {
      const items = o.cost.map(([id, n]) => {
        const owned = qty(id, 0);
        const segments = Math.min(12, n);
        const bar = Array.from({length: segments}, (_, i) =>
          i + 1 <= owned / n * segments ? '<i class="full"></i>' : '<i></i>').join("");
        return `<div>${card(id, 0, "disabled")}<div class="tr-meter" aria-hidden="true">${bar}</div>
          <span class="tr-stock ${owned >= n ? "ok" : "short"}" title="В руке ${owned}, нужно ${n}" aria-label="В руке ${owned}, нужно ${n}">${owned >= n ? "×" + n : owned + " / " + n}</span></div>`;
      });
      const ready = E.quoteOffer(model, o).ok;
      return `<article><div class="tr-cost">${items.join("")}</div>
        <button class="primary" data-deliver-offer="${o.id}" ${ready ? "" : "disabled"}
          aria-label="Выполнить заказ · ${coins(o.gold)}">${ready ? "Отдать" : "Не хватает карт"} <span>+${o.gold}</span> ${ui.icon("gold")}</button></article>`;
    });
    openPanel(
      "Дела",
      `<div class="tr-heading"><b class="gold" title="Монеты для повышения карт">${ui.icon("gold")} ${coins(model.gold)}</b>
        <span class="tr-timer">${ui.icon("clock")} Новые заказы через <b data-offer-clock>${Math.ceil(model.offerTime)}</b> с</span></div>
        <p class="tr-note">${orders.length ? "Заказы принимают карты I ранга. В награду ты получишь монеты для повышения карт." : "Все заказы выполнены. Можно продать лишние копии."}</p>
        <div class="tr-orders">${orders.join("")}</div>
        <button class="secondary tr-sell" data-sale-open>${ui.icon("gold")} Продать карты ${ui.icon("arrow")}</button>`,
      "trade business-panel",
    );
  }
  function ensureOffers() {
    if (model.offersLoaded === model.offerEpoch) return;
    model.offersLoaded = model.offerEpoch;
    const ids = LabCatalog.elements.filter(
      (id) => model.seen.has(id) && model.awake.has(id),
    );
    const selected = ids.slice(-4);
    model.offers = selected.reduce((a, id, i) => {
      if (i % 2 === 0)
        a.push({
          id: `${model.offerEpoch}-${i}`,
          cost: [
            [id, 4],
            [selected[i + 1] || (id === "water" ? "earth" : "water"), 3],
          ],
          gold: 20 + i * 5,
        });
      return a;
    }, []);
  }
  function sale() {
    if (!economy()) return;
    const back = $(".tr-confirm")?.dataset;
    const ids = Object.keys(names);
    const available = R.map((_, q) => ids.some((id) => qty(id, q) > 0));
    let rank = available[back?.rank] ? Number(back.rank) : Math.max(0, available.indexOf(true));
    const filters = R.map((letter, q) =>
      `<button data-sale-rank="${q}" aria-label="Ранг ${letter}, цена ${(q + 1) ** 2} за карту" ${available[q] ? "" : "disabled"}>
        ${letter}<span class="gold">${ui.icon("gold")}${(q + 1) ** 2}</span></button>`);
    openPanel(
      "Продажа",
      `<div class="tr-heading"><b class="gold" title="Монеты для повышения карт">${ui.icon("gold")} ${coins(model.gold)}</b>
        <input type="search" class="tr-search" placeholder="Найти карту" aria-label="Найти карту" maxlength="35"></div>
        <div class="tr-ranks" role="group" aria-label="Ранг и цена за копию">${filters.join("")}</div>
        <div class="tr-grid"></div>
        <button class="tr-back">Вернуться к заказам</button>`,
      "trade sale-panel",
    );
    const search = $(".tr-search"), grid = $(".tr-grid");
    const tabs = document.querySelectorAll("[data-sale-rank]");
    const normalize = (s) => s.trim().toLowerCase().replaceAll("ё", "е");
    function refresh() {
      tabs.forEach((b, q) => b.setAttribute("aria-pressed", String(rank === q)));
      const query = normalize(search.value);
      const cards = ids.filter((id) => qty(id, rank) > 0 && normalize(names[id]).includes(query));
      grid.innerHTML = cards.map((id) => {
        const attrs = `data-sell-card="${id}" data-q="${rank}" title="${names[id]} ${R[rank]} · В руке ${qty(id, rank)}"`;
        return `<div>${card(id, rank, attrs)}<span class="quantity">${qty(id, rank)}</span></div>`;
      }).join("") || `<p class="tr-note">${query ? "Нет совпадений. Смени ранг или запрос." : "Пока нечего продать."}</p>`;
      grid.scrollTop = 0;
      window.ArchiveAssets?.check();
    }
    tabs.forEach((b, q) => b.onclick = () => { rank = q; refresh(); });
    search.value = back?.query || "";
    search.oninput = refresh;
    $(".tr-back").onclick = business;
    refresh();
    grid.scrollTop = Number(back?.offset) || 0;
  }
  function saleConfirm(id, q) {
    if (!economy() || !Object.hasOwn(names, id) || !R[q] || qty(id, q) < 1) return;
    const price = (q + 1) ** 2, total = qty(id, q);
    const query = $(".tr-search")?.value || "", offset = $(".tr-grid")?.scrollTop || 0;
    openPanel(
      "Продажа",
      `<div class="tr-sale">${card(id, q, "disabled")}
        <div class="tr-controls"><h3>${names[id]} ${R[q]}</h3>
        <div class="gold">${ui.icon("gold")} ${price} за карту · В руке ${total}</div>
        <div class="tr-qty">
          <button data-sale-less aria-label="Уменьшить количество">−</button>
          <input type="number" min="1" max="${total}" step="1" value="1" inputmode="numeric" autocomplete="off" data-sale-count aria-label="Сколько копий продать" aria-describedby="sale-left">
          <button data-sale-more aria-label="Увеличить количество">+</button>
          <button data-sale-all>Все</button>
        </div><span class="tr-left" id="sale-left" role="status"></span>
        <button class="primary" data-sell-confirm="${id}" data-q="${q}">Продать</button>
        <button class="tr-back" data-sale-open>Другие карты</button></div></div>`,
      "trade tr-confirm",
    );
    Object.assign($(".tr-confirm").dataset, {rank:q, query, offset});
    const input = $("[data-sale-count]"), submit = $("[data-sell-confirm]");
    const less = $("[data-sale-less]"), more = $("[data-sale-more]"), all = $("[data-sale-all]");
    function updatePrice() {
      const n = input.valueAsNumber, valid = input.value !== "" && input.validity.valid && Number.isSafeInteger(n);
      const last = n === total;
      input.setAttribute("aria-invalid", String(!valid));
      less.disabled = !valid || n <= 1;
      more.disabled = !valid || last;
      all.disabled = last;
      submit.disabled = !valid;
      submit.textContent = valid ? "Продать · +" + coins(n*price) : "Продать";
      $("#sale-left").classList.toggle("warn", !valid || last);
      $("#sale-left").textContent = !valid ? "Введи целое число от 1 до " + total
        : last ? "В руке не останется копий этого ранга." : "Останется в руке · " + (total - n);
    }
    input.oninput = updatePrice;
    less.onclick = () => { input.stepDown(); updatePrice(); };
    more.onclick = () => { input.stepUp(); updatePrice(); };
    all.onclick = () => { input.value = total; updatePrice(); };
    updatePrice();
  }
  let lastMusicRetry=-Infinity;
  window.addEventListener("online",()=>{if(music?.error){lastMusicRetry=-Infinity;startMusic()}});
  function startMusic() {
    if (!musicOn || saveBlocked) return;
    music ??= new Audio(assets + "audio/forest.mp3");
    music.loop = true;
    if(music.error && navigator.onLine!==false && performance.now()-lastMusicRetry>4000){
      lastMusicRetry=performance.now();
      music.load();
    }
    music.volume = musicVolume;
    if (music.paused) music.play().catch(() => {});
  }
  document.addEventListener("pointerdown", startMusic, { passive: true });
  document.addEventListener("keydown", startMusic);
  function settings() {
    if(desk?.practice)return;
    openPanel(
      "Настройки",
      `<div class="settings-row"><span>Управление рукой</span><div class="mode-options"><button data-mode="lane" class="${mode === "lane" ? "active" : ""}">Свободный перенос</button><button data-mode="direction" class="${mode === "direction" ? "active" : ""}">Свайп и перенос</button></div><small>${mode === "lane" ? "Перенос с карты, листание дорожкой." : "Свайп вбок листает, вверх берёт карту."} Удержание открывает осмотр.</small></div><div class="settings-row"><span>Шрифт</span><div class="mode-options"><button data-font="Root">PT Root UI</button><button data-font="Golos">Golos Text</button></div></div><div class="settings-row"><span>Узоры стола</span><button class="secondary" data-table-motion>${document.body.classList.contains("still-table") ? "Включить мерцание" : "Остановить мерцание"}</button></div><div class="settings-row"><span>Звук и музыка</span><div class="panel-actions"><button class="secondary" data-sound>${sound && volume > 0 ? "Выключить" : "Включить"} звук</button><button class="secondary" data-music>${musicOn && musicVolume > 0 ? "Выключить" : "Включить"} музыку</button></div><label class="audio-volume">Эффекты <input data-volume type="range" min="0" max="1" step=".01" value="${volume}" aria-label="Громкость эффектов" /><output>${Math.round(volume * 100)}%</output></label><label class="audio-volume">Музыка <input data-music-volume type="range" min="0" max="1" step=".01" value="${musicVolume}" aria-label="Громкость музыки" /><output>${Math.round(musicVolume * 100)}%</output></label></div><div class="settings-row"><span>Экран</span><button class="secondary" data-fullscreen>Во весь экран</button></div>${playing ? saveControls() : `<details class="tester-controls"><summary>Тестовые состояния</summary><div class="panel-actions"><button class="secondary" data-reset>Начало</button><button class="secondary" data-rich>Все карты и ранги</button><button class="secondary" data-debug-world>Глава I завершена</button><button class="secondary" data-debug-low>Мало карт</button><button class="secondary" data-export>Журнал действий</button></div><p class="smallprint">Макет работает в памяти вкладки и не меняет сохранения игры. Баланс общего игрового ядра.</p></details>`}`,
      "settings-panel",
    );
  }

  function help() {
    if(desk)return desk.help();
    if(expedition)return openPanel("Путь сквозь пепел",
      "<p>Последняя осень лишила мир весны. Девять стражей за Завесой хранят память о ней. Открой новую карту и собери руку для первого боя.</p><p><b>Стол.</b> Нажми на две карты и соедини. Перетащи стихию на место в Кузне, чтобы она производила копии. Перед заменой забери их.</p><p><b>Атлас.</b> Загадки подсказывают рецепты. Открой карту, чтобы повысить её ранг. Каждый ранг усиливает удар на 2.</p><p><b>Мир.</b> Первый очаг, Немой мост и Обсерватория открывают ранги II, III и IV. Оставляй запас для строительства.</p><p><b>Завеса.</b> Разыгранные карты сгорают. Победи двух стражей за поход, чтобы одна карта стала багровой. Первым ходом она получит +1 к удару.</p>","v-guide");
    openPanel(
      "Попробуй один круг",
      `<ol class="help-steps"><li>Забери карты из Кузни сверху.</li><li>Перетащи Воду на Огонь: изменится производство.</li><li>Дважды нажми Огонь и Землю в руке, затем «Соединить».</li><li>Повращай новую карту и вернись к столу.</li></ol><p>Удержание карты открывает её в Атласе. Ранг выбирается рядом со стопкой. После повышения новый ранг появляется там же.</p><p class="smallprint">Управление переключается в настройках. Игра сохраняется только в игровом запуске. Резервную копию можно скачать в настройках.</p><div class="panel-actions"><button class="primary" data-close>Попробовать</button></div>`,
    );
  }
  function updateScroll() {
    const rail = $("#hand-rail"),
      width = rail.clientWidth,
      total = rail.scrollWidth,
      range = total - width;
    const percent = total ? Math.max(12, (width / total) * 100) : 100;
    $("#scroll-thumb").style.width = percent + "%";
    $("#scroll-thumb").style.left =
      (range > 0 ? (rail.scrollLeft / range) * (100 - percent) : 0) + "%";
    $("#scroll-lane").setAttribute(
      "aria-valuenow",
      range ? Math.round((rail.scrollLeft / range) * 100) : 0,
    );
  }
  $("#hand-rail").addEventListener("scroll", updateScroll, { passive: true });
  $("#hand-rail").addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        $("#hand-rail").scrollLeft += e.deltaY;
      }
    },
    { passive: false },
  );
  let lane = null;
  $("#scroll-lane").addEventListener("pointerdown", (e) => {
    lane = { id: e.pointerId, x: e.clientX, start: $("#hand-rail").scrollLeft };
    e.currentTarget.setPointerCapture(e.pointerId);
  });
  $("#scroll-lane").addEventListener("pointermove", (e) => {
    if (!lane) return;
    const rail = $("#hand-rail");
    rail.scrollLeft =
      lane.start +
      (e.clientX - lane.x) * Math.max(1, rail.scrollWidth / rail.clientWidth);
  });
  $("#scroll-lane").addEventListener("pointerup", () => {
    lane = null;
  });
  $("#scroll-lane").addEventListener("pointercancel", () => {
    lane = null;
  });
  $("#scroll-lane").addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      $("#hand-rail").scrollLeft += e.key === "ArrowRight" ? 140 : -140;
    }
  });
  function startDrag(e) {
    clearTimeout(pointer.timer);
    const r = pointer.el.getBoundingClientRect(),
      g = document.createElement("div");
    g.className = "drag-ghost";
    g.style.width = pointer.el.offsetWidth + "px";
    g.style.height = pointer.el.offsetHeight + "px";
    g.innerHTML = card(pointer.id, pointer.q);
    document.body.append(g);
    pointer.el.classList.add("drag-origin");
    document.body.classList.add("is-dragging");
    drag = {
      id: pointer.id,
      q: pointer.q,
      g,
      el: pointer.el,
      x: r.x,
      y: r.y,
      tx: r.x,
      ty: r.y,
      dx: pointer.x - r.x,
      dy: pointer.y - r.y,
    };
    emit("drag-start", { id: drag.id, q: drag.q, mode });
    tone(drag.q,"lift",drag.id);
    coach();
  }
  function endDrag(e, cancel = false) {
    if (!drag) return;
    const d = drag;
    drag = null;
    d.g.remove();
    d.el.classList.remove("drag-origin");
    document.body.classList.remove("is-dragging");
    document
      .querySelectorAll(".target")
      .forEach((n) => n.classList.remove("target"));
    if (cancel) {
      emit("drag-cancel");
      return;
    }
    const target = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest("[data-slot],[data-source],[data-catalyst]");
    if(desk && document.body.classList.contains("apprentice")){
      const over=document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-hand]");
      if(over && over.dataset.hand!==d.id && inputs.every(x=>!x)){
        choose(d.id,d.q);choose(over.dataset.hand,+over.dataset.q);
      }else if(!inputs.some(x=>x?.id===d.id))choose(d.id,d.q);
      return;
    }
    if (target?.hasAttribute("data-catalyst")) return setCatalyst(d.id, d.q);
    if (target?.hasAttribute("data-slot")) put(+target.dataset.slot, d.id, d.q);
    else if (target?.hasAttribute("data-source"))
      replaceSource(+target.dataset.source, d.id, d.q);
    else { tone(d.q,"return",d.id); emit("drag-return", { id: d.id }); }
  }
  let atlasHold = null,
    suppressAtlasClick = false;
  document.addEventListener("pointerdown", (e) => {
    const el = e.target.closest("[data-atlas-card],[data-hint]");
    if (!el || !el.closest(".atlas-panel-v2") || tutorialActive()) return;
    atlasHold = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      el,
      timer: setTimeout(() => {
        if (!atlasHold) return;
        suppressAtlasClick = true;
        const x = atlasHold.el;
        atlasHold = null;
        x.dataset.atlasCard
          ? inspect(x.dataset.atlasCard, +x.dataset.q)
          : recipeHint(x.dataset.hint);
      }, 500),
    };
  });
  document.addEventListener(
    "pointermove",
    (e) => {
      if (
        atlasHold &&
        Math.hypot(e.clientX - atlasHold.x, e.clientY - atlasHold.y) > 8
      ) {
        clearTimeout(atlasHold.timer);
        atlasHold = null;
      }
    },
    { passive: true },
  );
  for (const name of ["pointerup", "pointercancel"])
    document.addEventListener(name, () => {
      if (atlasHold) {
        clearTimeout(atlasHold.timer);
        atlasHold = null;
      }
      if (suppressAtlasClick) setTimeout(() => (suppressAtlasClick = false), 0);
    });
  document.addEventListener(
    "click",
    (e) => {
      if (suppressAtlasClick && e.isTrusted) {
        suppressAtlasClick = false;
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  document.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || busy || pointer) return;
    const stage = e.target.closest(".inspect-stage");
    if (stage && viewer && !stage.closest(".a-reading")) {
      viewer.point = { id: e.pointerId, x: e.clientX, y: e.clientY };
      stage.setPointerCapture(e.pointerId);
      return;
    }
    const el = e.target.closest("[data-hand]");
    if (!el || modal) return;
    pointer = {
      pointerId: e.pointerId,
      id: el.dataset.hand,
      q: +el.dataset.q,
      el,
      x: e.clientX,
      y: e.clientY,
      scroll: $("#hand-rail").scrollLeft,
      state: "pending",
      held: false,
    };
    el.setPointerCapture(e.pointerId);
    pointer.timer = setTimeout(() => {
      if (!pointer || pointer.state !== "pending") return;
      pointer.held = true;
      const { id, q } = pointer;
      pointer = null;
      tone(q,"lift",id);
      inspect(id, q);
    }, 540);
  });
  document.addEventListener(
    "pointermove",
    (e) => {
      if (viewer?.point?.id === e.pointerId) {
        const p = viewer.point;
        viewer.ty += Math.max(-18, Math.min(18, (e.clientX - p.x) * 0.65));
        viewer.tx = Math.max(
          -30,
          Math.min(30, viewer.tx - (e.clientY - p.y) * 0.25),
        );
        p.x = e.clientX;
        p.y = e.clientY;
        e.preventDefault();
        return;
      }
      if (!pointer || pointer.pointerId !== e.pointerId) return;
      const dx = e.clientX - pointer.x,
        dy = e.clientY - pointer.y;
      if (pointer.state === "pending" && Math.hypot(dx, dy) > 7) {
        clearTimeout(pointer.timer);
        if (
          mode === "direction" &&
          e.pointerType === "touch" &&
          Math.abs(dx) > Math.abs(dy) * 1.1
        ) {
          pointer.state = "scroll";
          emit("swipe-hand");
        } else {
          pointer.state = "drag";
          startDrag(e);
        }
      }
      if (pointer.state === "scroll") {
        $("#hand-rail").scrollLeft = pointer.scroll - dx;
      }
      if (drag) {
        drag.tx = e.clientX - drag.dx;
        drag.ty = e.clientY - drag.dy;
        document
          .querySelectorAll(".target")
          .forEach((n) => n.classList.remove("target"));
        document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest("[data-source],[data-slot],[data-catalyst]")
          ?.classList.add("target");
      }
    },
    { passive: false },
  );
  let lastTap = null;
  function release(e, cancel = false) {
    if (viewer?.point?.id === e.pointerId) {
      viewer.point = null;
      viewer.tx = viewer.x;
      viewer.ty = viewer.y;
      emit("rotate", { angle: Math.round(viewer.y) });
    }
    if (!pointer || pointer.pointerId !== e.pointerId) return;
    clearTimeout(pointer.timer);
    const p = pointer;
    pointer = null;
    if (p.el.hasPointerCapture(e.pointerId))
      p.el.releasePointerCapture(e.pointerId);
    if (drag) endDrag(e, cancel);
    else if (p.state === "pending" && !cancel) {
      if(expedition){
        if(desk?.toggle(p.id,p.q))return;
        if(!inputs.some(x=>x?.id===p.id))choose(p.id,p.q);
        else toast("Эта карта уже на столе. Выбери другую.");
        return;
      }
      if (
        lastTap?.id === p.id &&
        lastTap.q === p.q &&
        performance.now() - lastTap.at < 400
      ) {
        lastTap = null;
        choose(p.id, p.q);
      } else {
        lastTap = { id: p.id, q: p.q, at: performance.now() };
        tone(p.q);
        p.el.classList.add("tap-selected");
        setTimeout(() => p.el.classList.remove("tap-selected"), 420);
      }
    }
    requestAnimationFrame(coach);
  }
  document.addEventListener("pointerup", (e) => release(e));
  document.addEventListener("pointercancel", (e) => release(e, true));
  window.addEventListener("blur", () => {
    if (pointer) {
      clearTimeout(pointer.timer);
      pointer = null;
    }
    if (drag) endDrag({}, true);
    if (viewer) {
      viewer.point = null;
      viewer.tx = viewer.x;
      viewer.ty = viewer.y;
    }
  });
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || drag) return;
    const c = e.target.closest(".hand .card,.source .card");
    if (!c) return;
    const r = c.getBoundingClientRect(),
      px = (e.clientX - r.x) / r.width,
      py = (e.clientY - r.y) / r.height;
    c.style.setProperty("--ty", (px - 0.5) * 9 + "deg");
    c.style.setProperty("--tx", (py - 0.5) * -7 + "deg");
    c.style.setProperty("--shine-angle", 105 + px * 55 + "deg");
    c.style.setProperty("--card-shadow-x", `${(px - 0.5) * -16}px`);
    c.style.setProperty("--card-shadow-y", `${8 + py * 8}px`);
  });
  document.addEventListener("pointerout", (e) => {
    const c = e.target.closest?.(".card");
    if (c && !c.contains(e.relatedTarget)) {
      c.style.removeProperty("--tx");
      c.style.removeProperty("--ty");
      c.style.removeProperty("--card-shadow-x");
      c.style.removeProperty("--card-shadow-y");
    }
  });
  document.addEventListener("contextmenu", (e) => {
    if (e.target.closest(".card,.inspect-stage")) e.preventDefault();
  });
  // Activate touch buttons on release, without depending on a delayed compatibility click
  // after a captured drag. Suppress its trusted duplicate; keyboard/mouse keep native click.
  let touchButton = null,
    lastTouchButton = null;
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    const b = e.target.closest("button");
    if (!b || b.matches("[data-hand]")) lastTouchButton = null;
    if (
      b &&
      !b.disabled &&
      !b.matches("[data-hand]") &&
      !b.closest(".inspect-stage")
    )
      touchButton = { id: e.pointerId, b, x: e.clientX, y: e.clientY };
  });
  document.addEventListener("pointerup", (e) => {
    if (!touchButton || touchButton.id !== e.pointerId) return;
    const t = touchButton;
    touchButton = null;
    if (
      Math.hypot(e.clientX - t.x, e.clientY - t.y) > 8 ||
      !t.b.isConnected ||
      t.b.disabled
    )
      return;
    lastTouchButton = { b: t.b, at: performance.now() };
    t.b.click();
  });
  document.addEventListener("pointercancel", () => {
    touchButton = null;
  });
  document.addEventListener(
    "click",
    (e) => {
      if (
        e.isTrusted &&
        lastTouchButton &&
        performance.now() - lastTouchButton.at < 700 &&
        (e.pointerType === "touch" ||
          e.sourceCapabilities?.firesTouchEvents ||
          e.target.closest("button") === lastTouchButton.b)
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if(desk&&desk.handle(b))return;
    if(expedition&&b.dataset.veil){
      if(saveBlocked||busy||!b.isConnected)return;
      if(b.dataset.veil==="open")return openVeil();
      if(b.dataset.veil.startsWith("look:")){
        const [,id,q]=b.dataset.veil.split(":");tone(+q,"lift",id);return inspect(id,+q);
      }
      return expedition.action(b.dataset.veil);
    }
    if (b.hasAttribute("data-key-place")) {
      const { id, q, index } = b.dataset;
      close();
      replaceSource(+index, id, +q);
      return;
    }

    if (b.id === "tracked-quest") {
      selectedSite = model.trackedWorld || "hearth";
      worldChapter = Math.floor(
        places.findIndex((p) => p.id === selectedSite) / 4,
      );
      return world();
    }
    if (b.dataset.setRank) {
      model.atlasRanks[b.dataset.setRank] = +b.dataset.q;
      return atlas();
    }
    if (b.dataset.upgradeSite) {
      const id = b.dataset.upgradeSite,
        z = E.quoteUpgrade(model, id),
        site = places.find((x) => x.id === id);
      if (!z.ok) return toast(z.reason);
      return openPanel(
        "Улучшить: " + site.name,
        `<p>${site.upgradeEffect}</p><p>Потратить: ${z.cost.map(([id, n]) => n + " × " + names[id] + " I").join(" + ")}</p><div class="panel-actions"><button class="secondary" data-world-return>Назад</button><button class="primary" data-upgrade-confirm="${id}">Подтвердить улучшение</button></div>`,
      );
    }
    if (b.dataset.upgradeConfirm) {
      const z = E.upgradeWorld(model, b.dataset.upgradeConfirm);
      if (!z.ok) return toast(z.reason);
      checkLast();
      render();
      return world();
    }
    if (b.dataset.atlasLeaf !== undefined) {
      atlasLeaf = +b.dataset.atlasLeaf;
      return atlas();
    }
    if (b.dataset.atlasPage) {
      atlasPage = b.dataset.atlasPage;
      return atlas();
    }
    if (b.dataset.atlasRank !== undefined) {
      atlasRank = +b.dataset.atlasRank;
      return atlas();
    }
    if (b.hasAttribute("data-dismiss-coach")) {
      model.atlasCoachSeen = true;
      $(".atlas-coach")?.remove();
      return;
    }
    if (b.hasAttribute("data-mastery")) return mastery();
    if (b.dataset.specialization)
      return openPanel(
        b.dataset.specialization,
        `<p>${b.dataset.specialization === "Существа" ? "Каждое существо ускоряет подходящие карты. Голем ускоряет Камень и Глину, Феникс позволяет разложить Лаву." : b.dataset.specialization === "Флора" ? "Каждое растение ускоряет связанные с ним карты." : "Каждый дух ускоряет производство стихий из своей формулы."}</p><p class="smallprint">Выбранный помощник остаётся у стола; при смене его карта возвращается в руку.</p>`,
      );
    if (b.id === "formula-size") {
      if (b.disabled) return;
      model.formulaSizeSeen = true;
      if(desk)model.lifeGuideSeen = true;
      inputs = inputs.length === 2 ? [...inputs, null] : inputs.slice(0, 2);
      return render();
    }
    if (b.hasAttribute("data-catalyst-help")) return catalystHelp();
    if (b.dataset.useCatalyst) {
      const id = b.dataset.useCatalyst,
        q = +b.dataset.q;
      close();
      setCatalyst(id, q);
      if ($(".atlas-panel-v2")) atlas();
      return;
    }
    if (b.hasAttribute("data-dismiss-catalyst")) {
      if(modal)close();
      const c = model.catalyst;
      if (c) {
        if (!model.virtualCatalyst) model.stock[c.id][c.q]++;
        model.virtualCatalyst = false;
        model.catalyst = null;
      }
      return render();
    }
    if (b.hasAttribute("data-third-slot")) {
      selectedSite = "bridge";
      worldChapter = 0;
      return world();
    }
    if (b.hasAttribute("data-chapter-next")) {
      worldChapter = Math.min(E.content.chapters.length - 1, worldChapter + 1);
      return world();
    }
    if (b.hasAttribute("data-chapter-prev")) {
      worldChapter = Math.max(0, worldChapter - 1);
      return world();
    }
    if (b.id === "nav-business" || b.hasAttribute("data-business")) return business();
    if (b.hasAttribute("data-journal") || b.id === "journal-open")
      return journal();
    if (b.dataset.replayExperiment !== undefined) {
      const entry = model.experiments[+b.dataset.replayExperiment];
      inputs = entry.inputs.map((x) => ({ ...x }));
      if(desk)for(const card of inputs)if(qty(card.id,card.q))model.q[card.id]=card.q;
      batch = 1;
      close();
      return render();
    }
    if (b.hasAttribute("data-sale-open")) return sale();
    if (b.dataset.sellCard)
      return saleConfirm(b.dataset.sellCard, +b.dataset.q);
    if (b.dataset.sellConfirm) {
      const id = b.dataset.sellConfirm, q = Number(b.dataset.q);
      const input = $("[data-sale-count]"), count = input?.valueAsNumber;
      if (busy || saveBlocked || !b.isConnected || !economy() || !Object.hasOwn(names, id) || !R[q] ||
          !input?.validity.valid || !Number.isSafeInteger(count) || count < 1 || count > qty(id, q)) return;
      const payout = count * (q + 1) ** 2;
      if (!Number.isSafeInteger(model.gold + payout)) return;
      model.stock[id][q] -= count;
      model.gold += payout;
      checkLast();
      render();
      if (!saveBlocked) sale();
      return;
    }
    if (b.dataset.deliverOffer) {
      const result = E.deliverOffer(model, b.dataset.deliverOffer);
      if (!result.ok) {
        toast(result.reason);
        return business();
      }
      checkLast();
      render();
      return business();
    }
    if (b.dataset.font) {
      document.documentElement.style.setProperty("--ui-font", b.dataset.font);
      return;
    }
    if (b.hasAttribute("data-music")) {
      musicOn = !(musicOn && musicVolume > 0);
      if (musicOn && !musicVolume) musicVolume = 0.14;
      if (musicOn) startMusic();
      else music?.pause();
      return settings();
    }
    if (b.hasAttribute("data-debug-world")) {
      if (playing) return;
      model.worldDone = places.slice(0, 4).map((p) => p.id);
      model.thirdUnlocked = true;
      model.capacity = 1440;
      close();
      return render();
    }
    if (b.hasAttribute("data-debug-low")) {
      if (playing) return;
      model.stock.fire[0] = 2;
      model.stock.earth[0] = 1;
      model.q.fire = 0;
      model.q.earth = 0;
      close();
      return render();
    }
    if (b.dataset.awakeOpen)
      return showAwakening(-1, b.dataset.awakeOpen, +b.dataset.q);
    if (b.dataset.sourceMode !== undefined) {
      const i = +b.dataset.sourceMode,
        s = model.sources[i];
      openPanel(
        "Поток Кузни",
        `<div class="split-example">${card("lava", s.q)}<span>›</span>${card("fire", s.q)}<span>+</span>${card("earth", s.q)}</div><p>Феникс меняет выход Кузни. Накопленное сохранится до сбора.</p><div class="panel-actions"><button class="secondary" data-output-mode="lava" data-index="${i}">Лава</button><button class="primary" data-output-mode="origins" data-index="${i}">Огонь и Земля</button></div>`,
      );
      return;
    }
    if (b.dataset.outputMode) {
      const s = model.sources[+b.dataset.index];
      if (!s || s.id !== "lava" || model.catalyst?.id !== "phoenix") return;
      if (!s.cargo) s.cargo = { [s.id + ":" + s.q]: s.bank };
      s.origins = b.dataset.outputMode === "origins";
      close();
      render();
      return;
    }
    if (b.id === "collect") return collect();
    if (b.dataset.mix && b.closest('.a-mix') && b.isConnected) {
      close();
      return craft(b.dataset.mix);
    }
    if (b.id === "craft") return craft();
    if (b.id === "batch") return batchDialog();
    if (b.id === "minus") {
      batch = Math.max(1, batch - 1);
      return update();
    }
    if (b.id === "plus") {
      batch++;
      if (tutorialActive() && model.tutorial.step === 3)
        model.tutorial.step = 4;
      update();
      coach();
      return;
    }
    if (b.hasAttribute("data-back-atlas")) return atlas();
    if (b.hasAttribute("data-save-download")) return downloadSave();
    if (b.hasAttribute("data-legacy-download")) {
      const text =
        localStorage.getItem(NextLegacy.archiveKey) ||
        localStorage.getItem(NextLegacy.sourceKey) ||
        localStorage.getItem(NextLegacy.fallbackKey);
      if (!text) return toast("Сохранение прошлой версии не найдено");
      downloadText(text, "ashen-archive-previous.json");
      return;
    }
    if (b.hasAttribute("data-save-restore")) return restoreBackup();
    if (b.hasAttribute("data-game-reset")) return confirmNewGame();
    if (b.hasAttribute("data-game-reset-confirm")) {
      downloadSave();
      try { saveSession.reset(); }
      catch (e) {
        saveProblem(e.code==="conflict"?"Изменения в другой вкладке. Перезагрузи игру.":"Не удалось создать резерв. Твой прогресс сохранён.",true,e.code==="conflict");
        close();
        return;
      }
      saveReady = false;
      fresh();
      saveReady = true;
      persist();
      close();
      return;
    }
    if (b.id === "settings-open") return settings();
    if (b.id === "help") return help();
    if (["atlas-top", "progress-open", "nav-atlas"].includes(b.id))
      return atlas();
    if (b.id === "nav-world") {
      if(desk)selectedSite=places[Math.min(model.worldDone.length,places.length-1)].id;
      worldChapter = Math.min(2, Math.floor(model.worldDone.length / 4));
      return world();
    }
    if (b.id === "nav-table") return expedition ? openVeil() : close();
    if (b.hasAttribute("data-close")) {
      if (tutorialActive()) {
        if (model.tutorial.step === 6) model.tutorial.step = 7;
        else if (model.tutorial.step === 11) model.tutorial.step = 12;
      }
      return close();
    }
    if (b.dataset.remove !== undefined) {
      const c=inputs[+b.dataset.remove];
      if(c)tone(c.q,"return",c.id);
      batch=1;
      inputs[+b.dataset.remove] = null;
      return render();
    }
    if (b.dataset.rank) {
      if (!qty(b.dataset.rank, +b.dataset.q))
        return toast(
          "Нет карт " +
            R[+b.dataset.q] +
            ". Удержи карту и выбери «Повысить карты».",
        );
      if(b.hasAttribute("data-mobile-rank"))close();
      model.q[b.dataset.rank] = +b.dataset.q;
      tone(+b.dataset.q,"pick",b.dataset.rank);
      if(desk)for(const card of inputs)if(card?.id===b.dataset.rank)card.q=+b.dataset.q;
      emit("rank", { id: b.dataset.rank, q: +b.dataset.q });
      return render();
    }
    if (b.dataset.inspect) {tone(+b.dataset.q,"lift",b.dataset.inspect);return inspect(b.dataset.inspect, +b.dataset.q);}
    if (b.dataset.atlasCard) return inspect(b.dataset.atlasCard, +b.dataset.q);
    if (b.dataset.mode) {
      mode = b.dataset.mode;
      emit("mode", { mode });
      $("#hand-instruction").textContent =
        mode === "lane"
          ? "Перетащи карту · листай по дорожке"
          : "Листай вбок · переноси вверх";
      return settings();
    }
    if (b.hasAttribute("data-sound")) {
      setEffects(!(sound && volume > 0));
      return settings();
    }
    if (b.hasAttribute("data-reset") || b.hasAttribute("data-rich")) {
      if (playing) return;
      const rich = b.hasAttribute("data-rich");
      close();
      fresh(rich);
      return;
    }
    if (b.hasAttribute("data-fullscreen")) {
      if (document.fullscreenElement) document.exitFullscreen?.();
      else
        document.documentElement
          .requestFullscreen?.()
          .catch(() => toast("Полноэкранный режим недоступен в этом браузере"));
      return;
    }
    if (b.hasAttribute("data-export")) {
      if (playing) return;
      const data = {
        prototype: "table-lab-v4",
        mode,
        viewport: { width: innerWidth, height: innerHeight },
        events: log,
      };
      const u = URL.createObjectURL(
          new Blob([JSON.stringify(data, null, 2)], {
            type: "application/json",
          }),
        ),
        a = document.createElement("a");
      a.href = u;
      a.download = "ashen-table-session.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(u), 1000);
      return;
    }
    if (b.dataset.collectReplace !== undefined) {
      const i = +b.dataset.collectReplace,
        id = b.dataset.id,
        q = +b.dataset.q;
      close();
      collect();
      model.warned = true;
      return replaceSource(i, id, q, true);
    }
    if (b.dataset.forceReplace !== undefined) {
      const i = +b.dataset.forceReplace,
        id = b.dataset.id,
        q = +b.dataset.q;
      model.warned = true;
      close();
      return replaceSource(i, id, q, true);
    }
    if (!desk && b.dataset.awake !== undefined) {
      const i = +b.dataset.awake,
        id = b.dataset.id,
        q = +b.dataset.q;
      if (model.stock[id].reduce((n, v) => n + v, 0) < 4 || qty(id, q) < 1)
        return;
      let remaining = 3;
      for (let v = 0; v < 4; v++) {
        const spend = Math.min(
          remaining,
          Math.max(0, qty(id, v) - (v === q ? 1 : 0)),
        );
        model.stock[id][v] -= spend;
        remaining -= spend;
      }
      model.awake.add(id);
      emit("awake", { id });
      close();
      if (i >= 0) return replaceSource(i, id, q);
      render();
      toast("Карта пробуждена для Кузни");
      return;
    }
    if(b.dataset.awake!==undefined){
      if(saveBlocked||busy||!b.isConnected)return;
      const slot=+b.dataset.awake,id=b.dataset.id,q=+b.dataset.q,spark=b.dataset.pay==="spark";
      const result=E.awakening(model,id,q,slot,spark,true);
      if(!result.ok){toast(result.reason);return}
      model.q[id]=q;
      model.replaced=true;
      model.collected||=result.collected>0;
      inputs=inputs.map(c=>c?.id===id&&!qty(id,c.q)?null:c);
      emit("awake",{id,q,slot,spark});
      checkLast();
      close();
      render();
      persist();
      tone(q,'new',id);
      toast(names[id]+" теперь в Кузне. Производство открыто навсегда.");
      return;
    }
    if (b.dataset.inspectRank !== undefined && viewer) {
      const { id, discovery } = viewer;
      return inspect(id, +b.dataset.inspectRank, discovery);
    }
    if (b.dataset.promote)
      return openPromotions(b.dataset.promote, +b.dataset.q);
    if (b.dataset.promotionMax !== undefined && promotionContext) {
      const q = +b.dataset.promotionMax,
        max = E.promotion(model, promotionContext.id, q).max;
      promotionContext.counts[q] = String(Math.max(1, max));
      $("#promotion-count-" + q).value = promotionContext.counts[q];
      return updatePromotionRow(q);
    }
    if (b.hasAttribute("data-promotion-back") && promotionContext) {
      const { id, backQ } = promotionContext;
      promotionContext = null;
      return inspect(id, backQ);
    }
    if (b.hasAttribute("data-hint-table")) {
      atlasReturn = null;
      return close();
    }
    if (b.hasAttribute("data-table-motion")) {
      document.body.classList.toggle("still-table");
      b.textContent = document.body.classList.contains("still-table")
        ? "Включить мерцание"
        : "Остановить мерцание";
      return;
    }
    if (b.hasAttribute("data-listen")) {
      if(desk)return;
      if (tutorialActive()) model.tutorial.step = 6;
      requestAnimationFrame(coach);
      $(".inspector").classList.add("long-story");
      $(".inspector .lore").textContent = E.content.stories[viewer.id];
      const back = $(".inspector .panel-actions [data-close]");
      back.disabled = false;
      back.className = "primary";
      b.remove();
      return;
    }
    if (b.dataset.hint) return recipeHint(b.dataset.hint);
    if (b.id === "recipe-tip") return recipeHint();
    if (b.dataset.site) {
      selectedSite = b.dataset.site;
      if(desk)worldChapter = Math.max(0, Math.floor(places.findIndex(x=>x.id===selectedSite)/4));
      return world();
    }
    if (b.hasAttribute("data-world-return")) return world();
    if (b.dataset.worldStart) return confirmWorld(b.dataset.worldStart);
    if (b.dataset.worldGoal) {
      E.trackWorld(model,b.dataset.worldGoal,b.dataset.sparkCard);
      emit("world-goal", { id: b.dataset.worldGoal });
      close();
      render();
      toast("Цель отмечена на столе");
      return;
    }
    if (b.dataset.siteStory) return siteStory(b.dataset.siteStory);
    if (b.dataset.worldConfirm) {
      const id = b.dataset.worldConfirm, result = E.startWorld(model, id, b.dataset.sparkCard,b.dataset.fullPrice==="true");
      if(!result.ok){toast(result.reason);return world()}
      E.trackWorld(model);
      emit("world-start", { id, spark:b.dataset.sparkCard });
      checkLast();
      render();
      return world();
    }
  });
  document.addEventListener("keydown", (e) => {
    const hand = e.target.closest("[data-hand]");
    if (!modal && !busy && hand && e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
      const id = hand.dataset.hand,
        q = +hand.dataset.q;
      if (!LabCatalog.elements.includes(id) && id !== "life") {
        toast("В Кузню можно поставить карту стихии");
        return;
      }
      if (!model.awake.has(id)) return showAwakening(-1, id, q);
      openPanel(
        "Кузня",
        `<div class="keyboard-places">${[0, 1, 2]
          .filter((i) => i < 2 || model.thirdUnlocked)
          .map(
            (i) =>
              `<button class="secondary" data-key-place data-id="${id}" data-q="${q}" data-index="${i}">${i + 1} · ${model.sources[i] ? names[model.sources[i].id] + " " + R[model.sources[i].q] : "Свободное место"}</button>`,
          )
          .join("")}</div>`,
      );
      return;
    }

    if (e.key === "Escape") {
      if (expedition && $(".va-rules[open]"))return expedition.action("hideRules");
      if (drag) {
        endDrag({}, true);
        if (pointer) clearTimeout(pointer.timer);
        pointer = null;
      } else close();
      return;
    }
    if (modal && e.key === "Tab") {
      const els = [
          ...($(".va-rules[open]") || $("#overlay")).querySelectorAll(
            'button:not(:disabled),input:not(:disabled),summary,[tabindex="0"]',
          ),
        ].filter(n=>n.getClientRects().length),
        first = els[0],
        last = els.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    }
    if (
      viewer &&
      e.target.closest(".inspect-stage") &&
      e.key.startsWith("Arrow")
    ) {
      e.preventDefault();
      viewer.ty +=
        e.key === "ArrowRight" ? 25 : e.key === "ArrowLeft" ? -25 : 0;
      viewer.tx = Math.max(
        -30,
        Math.min(
          30,
          viewer.tx +
            (e.key === "ArrowDown" ? 8 : e.key === "ArrowUp" ? -8 : 0),
        ),
      );
    }
    if (e.target.matches("[data-hand]") && ["Enter", " "].includes(e.key)) {
      e.preventDefault();
      if(!desk?.toggle(e.target.dataset.hand,+e.target.dataset.q))choose(e.target.dataset.hand, +e.target.dataset.q);
    }
  });
  let lastTick = performance.now(),clockDirty=false;
  function animate(now) {
    const dt = Math.min(0.05, (now - (rafTime || now)) / 1000);
    rafTime = now;
    if (drag) {
      const k = 1 - Math.exp(-26 * dt);
      drag.x += (drag.tx - drag.x) * k;
      drag.y += (drag.ty - drag.y) * k;
      drag.g.style.transform = `translate3d(${drag.x}px,${drag.y}px,0) rotate(${Math.max(-7, Math.min(7, (drag.tx - drag.x) * 0.07))}deg)`;
    }
    if (
      viewer &&
      (!viewer.drawn ||
        viewer.viewportWidth !== innerWidth ||
        viewer.viewportHeight !== innerHeight ||
        viewer.x !== viewer.tx ||
        viewer.y !== viewer.ty)
    ) {
      const max = 180 * dt;
      viewer.x += Math.max(
        -max,
        Math.min(max, (viewer.tx - viewer.x) * Math.min(1, dt * 12)),
      );
      viewer.y += Math.max(
        -max,
        Math.min(max, (viewer.ty - viewer.y) * Math.min(1, dt * 12)),
      );
      if (Math.abs(viewer.x - viewer.tx) < 0.01) viewer.x = viewer.tx;
      if (Math.abs(viewer.y - viewer.ty) < 0.01) viewer.y = viewer.ty;
      viewer.drawn = true;
      viewer.viewportWidth = innerWidth;
      viewer.viewportHeight = innerHeight;
      const rotor = $(".rotor");
      if (rotor) {
        const stage = $(".inspect-stage"),
          visual = $(".inspect-visual");
        const w = stage.clientWidth,
          h = stage.clientHeight,
          rx = (viewer.x * Math.PI) / 180,
          ry = (viewer.y * Math.PI) / 180;
        const points = [];
        for (const x of [-w / 2, w / 2])
          for (const y of [-h / 2, h / 2]) {
            const xx = x * Math.cos(ry),
              z = -x * Math.sin(ry),
              yy = y * Math.cos(rx) - z * Math.sin(rx),
              zz = y * Math.sin(rx) + z * Math.cos(rx),
              persp = 1300 / (1300 - zz);
            points.push([xx * persp, yy * persp]);
          }
        const pw =
            Math.max(...points.map((p) => p[0])) -
            Math.min(...points.map((p) => p[0])),
          ph =
            Math.max(...points.map((p) => p[1])) -
            Math.min(...points.map((p) => p[1]));
        const fit = Math.min(
          1,
          (visual.clientWidth - 28) / Math.max(1, pw),
          Math.max(1,visual.clientHeight - (visual.closest(".a-reading") ? 16 : 54)) / Math.max(1, ph),
        );
        rotor.style.transform = `scale(${fit}) rotateX(${viewer.x}deg) rotateY(${viewer.y}deg)`;
      }

      const stage = $(".inspect-stage");
      if (stage) {
        const a = (viewer.y * Math.PI) / 180,
          c = Math.abs(Math.cos(a));
        stage.style.setProperty("--shadow-x", `${Math.sin(a) * 22}px`);
        stage.style.setProperty("--shadow-y", `${Math.abs(viewer.x) * 0.18}px`);
        stage.style.setProperty("--shadow-scale", (0.12 + 0.88 * c).toFixed(3));
        stage.style.setProperty("--shadow-alpha", (0.26 + 0.34 * c).toFixed(3));
        stage.style.setProperty("--shadow-blur", `${7 + (1 - c) * 5}px`);
      }
    }
    if (!saveBlocked && now - lastTick >= 100) {
      const seconds = Math.min(21600, (now - lastTick) / 1000);
      lastTick = now;
      advanceClock(seconds);
      if (clockDirty) {
        clockDirty=false;
        render();
        if ($(".e-chronicle")) desk?.refreshChronicle();
        if ($(".promotion-panel"))for(let q=0;q<3;q++)updatePromotionRow(q);
      }
      if (model.worldJob)
        document.querySelectorAll(".world-countdown").forEach(n=>
          textIfChanged(n,Math.max(0, Math.ceil(model.worldJob.remaining)) + " сек."));
      if (
        model.pendingStory &&
        !busy &&
        !drag &&
        ((!modal && !inputs.some(Boolean) && !pointer && !document.activeElement?.matches("input")) || document.querySelector(".world-map-panel"))
      ) {
        const id = model.pendingStory;
        model.pendingStory = null;
        siteStory(id);
      }
      if (!modal) updateProduction();
      else window.ArchiveWorld?.update?.();
      if(!desk)lifeAnnouncement();
    }
    requestAnimationFrame(animate);
  }
  function lifeAnnouncement() {
    if (
      !E.firstPageComplete(model) || (desk && model.veil.tips===false) ||
      model.lifeGuideSeen ||
      modal ||
      busy ||
      tutorialActive()
    )
      return;
    model.lifeGuideSeen = true;
    openPanel(
      "Третий ингредиент",
      `<p>Первые три листа Атласа заполнены. Нажми «2 карты» на столе, чтобы добавить третье место и создать Жизнь.</p><div class="panel-actions"><button class="secondary" data-close>Попробовать самому</button><button class="primary" data-hint="life">Загадка Жизни</button></div>`,
      "life-announcement",
    );
    persist();
  }
  function advanceClock(seconds) {
    // Time can cross a threshold during autosave as well as an animation frame.
    const before=model.worldDone.length,recovering=Object.keys(model.recovery).length;
    E.tick(model, seconds);
    if(before!==model.worldDone.length||recovering!==Object.keys(model.recovery).length)clockDirty=true;
    if (!economy()) return;
    model.offerTime -= Math.min(21600, seconds);
    if (model.offerTime <= 0) {
      const periods = 1 + Math.floor(-model.offerTime / 120);
      model.offerEpoch += periods;
      model.offerTime += periods * 120;
      model.offers = [];
      if ($(".business-panel")) business();
    }
    document
      .querySelectorAll("[data-offer-clock]")
      .forEach(
        (n) => (n.textContent = Math.max(0, Math.ceil(model.offerTime))),
      );
  }
  function saveControls() {
    return `<div class="settings-row"><span>Прогресс на этом устройстве</span><p class="smallprint">Автосохранение в этом браузере. Для переноса на другое устройство скачай файл.</p><div class="panel-actions"><button class="secondary" data-save-download>Скачать сохранение</button><button class="secondary" data-save-restore>Восстановить резервную копию</button><button class="secondary" data-game-reset>Новая игра</button></div><label class="save-import">Загрузить сохранение <input type="file" accept=".json,application/json" data-save-import /></label></div>`;
  }
  function hydrate(loaded) {
    const { state, ui: extras, preferences } = loaded;
    Object.assign(model, state, extras);
    if(veilRules){
      model.veil=state.veil||veilRules.initial();
      model.tutorial=null;
      model.replaced=true;
      if(!model.sources.length){
        for(const id of ["fire","earth"])if(model.stock[id][0]>1)E.replace(model,model.sources.length,id,0);
      }
    }
    if (model.tutorial && model.tutorial.step < 5) {
      inputs = model.tutorial.inputs || [null, null];
      batch = model.tutorial.batch || 1;
    }

    model.q = Object.fromEntries(
      Object.keys(names).map((id) => [id, extras.q?.[id] ?? 0]),
    );
    mode = preferences.mode;
    if (model.seen.has("life")) model.lifeGuideSeen = true;
    sound = preferences.sound;
    musicOn = preferences.musicOn;
    musicVolume = preferences.musicVolume;
    volume = preferences.volume;
    document.body.classList.toggle("still-table", preferences.still);
    document.documentElement.style.setProperty("--ui-font", preferences.font);
    advanceClock(loaded.elapsed);
    lastTick = performance.now();
    render();
  }
  function saveProblem(message, blocking = false, conflict = false) {
    saveBlocked = blocking;
    const n = $("#save-notice");
    n.hidden = false;
    n.textContent = message + " ";
    const button = document.createElement("button");
    button.textContent = "Скачать прогресс";
    button.onclick = downloadSave;
    n.append(button);
    if (playing && saveSession && !conflict) {
      const restore = document.createElement("button");
      restore.textContent = "Восстановить резерв";
      restore.onclick = restoreBackup;
      n.append(restore);
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json,application/json";
      input.setAttribute("aria-label", "Загрузить сохранение из файла");
      input.onchange = () => importSave(input.files[0]);
      n.append(input);
      if (window.NextLegacy) {
        const freshButton = document.createElement("button");
        freshButton.textContent = "Начать новую игру";
        freshButton.onclick = () => {
          if (
            confirm(
              "Начать заново в новой версии? Прогресс прошлой версии сохранится отдельно.",
            )
          ) {
            saveBlocked = false;
            saveInvalid = false;
            saveReady = false;
            generation++;
            fresh();
            document.querySelector(".workbench").inert = false;
            document.querySelector("#overlay").inert = false;
            n.hidden = true;
            saveReady = true;
            persist();
          }
        };
        n.append(freshButton);
      }
    }
    if (blocking) {
      const reload = document.createElement("button");
      reload.textContent = "Перезагрузить";
      reload.onclick = () => location.reload();
      n.append(reload);
      $(".workbench").inert = true;
      $("#overlay").inert = true;
    }
  }
  function preferencesForSave() {
    return {
      audioVersion: 1,
      musicVersion: 1,
      musicOn,
      musicVolume,
      mode,
      sound,
      volume,
      still: document.body.classList.contains("still-table"),
      font:
        getComputedStyle(document.documentElement)
          .getPropertyValue("--ui-font")
          .trim() === "Golos"
          ? "Golos"
          : "Root",
    };
  }
  function persist() {
    if (!playing || !saveReady || saveBlocked || desk?.practice) return;
    try {
      const now = performance.now();
      const elapsed = Math.max(0, (now - lastTick) / 1000);
      advanceClock(elapsed);
      lastTick = now;
      if (model.tutorial) {
        model.tutorial.inputs = inputs;
        model.tutorial.batch = batch;
      }
      saveSession.save(model, preferencesForSave());
    } catch (e) {
      saveProblem(
        e.code === "conflict"
          ? "Игра открыта в другой вкладке. Здесь прогресс остановлен, чтобы не перезаписать сохранение."
          : "Не удалось сохранить прогресс. Скачай его перед закрытием вкладки.",
        true, e.code==="conflict",
      );
    }
  }
  function downloadText(text, name) {
    const a = document.createElement("a"),
      u = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.href = u;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  }
  function downloadSave() {
    const text =
      saveInvalid && saveSession?.raw
        ? saveSession.raw
        : window.NextStorage.encode(model, preferencesForSave());
    const a = document.createElement("a"),
      u = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.href = u;
    a.download = "ashen-archive-save.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  }
  function resumeProfile() {
    // Let the browser dispatch the save download before navigating away.
    saveReady=false;
    saveBlocked=true;
    document.activeElement?.blur();
    for(const node of document.querySelectorAll(".workbench,#overlay,#save-notice"))node.inert=true;
    setTimeout(()=>location.reload(),350);
  }
  function restoreBackup() {
    try {
      const backup=saveSession.backup();
      if(!backup)return toast("Резервная копия пока не создана");
      const recorded=NextStorage.decode(backup).state;
      const label=recorded.seen.size+" карт · "+recorded.worldDone.length+" мест · "+(recorded.veil?.cleared||0)+" побед";
      if(!confirm("Вернуть резервную копию? "+label+". Текущий прогресс будет скачан отдельно."))return;
      downloadSave();
      saveSession.replace(backup);
      resumeProfile();
    } catch (e) {
      toast(e.code==="conflict" ? "Изменения в другой вкладке. Перезагрузи игру." : "Не удалось восстановить резерв. Текущий прогресс сохранён.");
    }
  }
  function confirmNewGame() {
    openPanel(
      "Начать заново?",
      `<p>Текущий прогресс будет скачан перед началом новой игры.</p><div class="panel-actions"><button class="secondary" data-close>Продолжить игру</button><button class="primary" data-game-reset-confirm>Скачать и начать заново</button></div>`,
    );
  }
  async function importSave(file) {
    if (!file || file.size > 2000000)
      return toast("Выбери JSON сохранение размером до 2 МБ");
    try {
      let text = await file.text();
      let legacyOriginal = null;
      try {
        NextStorage.decode(text);
      } catch (error) {
        if (!window.NextLegacy) throw error;
        const old = NextLegacy.convert(text);
        legacyOriginal = text;
        text = NextStorage.encode(
          old.state,
          preferencesForSave(),
          old.savedAt,
        );
      }
      if (
        !confirm(
          "Заменить прогресс сохранением из файла? Текущий будет скачан отдельно.",
        )
      )
        return;
      downloadSave();
      if (legacyOriginal)
        localStorage.setItem(NextLegacy.archiveKey, legacyOriginal);
      saveSession.replace(text);
      resumeProfile();
    } catch {
      toast("Файл не является сохранением этой версии. Прогресс не изменён.");
    }
  }
  function boot() {
    fresh();
    if (!playing) return;
    $(".brand small").textContent = "Игра · автосохранение";
    document.title = "Пепельный архив";
    if(expedition){
      document.title="Пепельный архив · Последняя осень";
      $(".brand small").textContent="Последняя осень";
    }
    try {
      if(desk?.practice){$(".brand small").textContent="Учебная партия";return;}
      saveSession = NextStorage.open(localStorage);
      let loaded = saveSession.read();
      if (!loaded && window.NextLegacy) {
        const old = NextLegacy.find(localStorage);
        if (old) {
          localStorage.setItem(NextLegacy.archiveKey, old.original);
          saveSession.replace(NextStorage.encode(old.state, {}, old.savedAt));
          loaded = saveSession.read();
          toast(
            "Прогресс перенесён. Резервная копия прошлой версии сохранена.",
          );
        }
      }
      if (loaded) hydrate(loaded);
      if (
        tutorialActive() &&
        model.tutorial.step === 5 &&
        model.seen.has("lava")
      )
        setTimeout(() => inspect("lava", 0, true), 0);
      if (
        tutorialActive() &&
        model.tutorial.step === 6 &&
        model.seen.has("lava")
      )
        setTimeout(() => {
          inspect("lava", 0, true);
          $(".inspector").classList.add("long-story");
          $(".inspector .lore").textContent = E.content.stories.lava;
          $("[data-listen]")?.remove();
          const back = $(".inspector .panel-actions [data-close]");
          back.className = "primary";
          back.disabled = false;
          coach();
        }, 0);
      if (tutorialActive() && model.tutorial.step === 11 && !settingsVisible())
        setTimeout(atlas, 0);
      requestAnimationFrame(coach);
      saveReady = true;
      if(desk && model.lesson){
        const {id,q}=model.lesson;
        if(model.seen.size===5 && model.seen.has(id) && qty(id,q) && model.veil.tips!==false && !model.veil.run)inspect(id,q,true);
        else model.lesson=null;
      }
      persist();
      window.addEventListener("storage", (e) => {
        if (
          !saveBlocked && e.key === NextStorage.key &&
          localStorage.getItem(NextStorage.key) !== saveSession.raw
        )
          saveProblem(
            "Прогресс изменён другой вкладкой. Перезагрузи игру, чтобы продолжить с актуальным сохранением.",
            true, true,
          );
      });
    } catch {
      saveInvalid = true;
      saveProblem(
        "Сохранение недоступно или повреждено. Оно не перезаписано. Скачай файл и сохрани резервную копию перед восстановлением.",
        true,
      );
    }
  }
  document.addEventListener("change", (e) => {
    if (e.target.hasAttribute("data-save-import"))
      importSave(e.target.files[0]);
  });
  document.addEventListener("click", () => {
    queueMicrotask(() => persist());
  });
  window.TableLab = Object.freeze({
    engineVersion: "next/1",
    snapshot: () =>
      JSON.parse(
        JSON.stringify({
          ...model,
          seen: [...model.seen],
          awake: [...model.awake],
          inputs,
          batch,
          mode,
          busy,
        }),
      ),
    events: () => log.map((x) => ({ ...x })),
  });
  document.addEventListener("input", (e) => {
    if (e.target.hasAttribute("data-music-volume")) {
      musicVolume = +e.target.value;
      if (music) music.volume = musicVolume;
      if (musicVolume && !musicOn) { musicOn = true; startMusic(); }
      $("[data-music]").textContent = musicOn && musicVolume ? "Выключить музыку" : "Включить музыку";
      e.target.parentElement.querySelector("output").textContent =
        Math.round(musicVolume * 100) + "%";
      persist();
    }
    if (e.target.hasAttribute("data-volume")) {
      volume = +e.target.value;
      if (volume) sound = true;
      e.target.parentElement.querySelector("output").textContent = Math.round(volume * 100) + "%";
      $("[data-sound]").textContent = sound && volume ? "Выключить звук" : "Включить звук";
      if(!volume)window.ArchiveAudio?.stop?.();
      else if(sound)window.ArchiveAudio?.setVolume?.(volume);
      desk?.audioLabel();
      persist();
    }
  });
  function openVeil(){
    if (busy||saveBlocked)return;
    if(model.seen.size===4)return openPanel("Завеса молчит","<p>Девять стражей помнят Последнюю осень. Чтобы найти первого, создай карту. Соедини любые две разные стихии на столе.</p><div class='panel-actions'><button class='primary' data-close>К столу</button></div>","v-guide");
    atlasReturn=null;
    expedition.open();
  }
  const expedition=veilRules&&veilRules.mount({
    state:()=>model,panel:openPanel,card,artFor,close,draw:render,save:persist,tone,inspect,
    reset:()=>{if(!desk){inputs=[null,null];batch=1}},
    world:()=>{worldChapter=Math.min(2,Math.floor(model.worldDone.length/4));selectedSite=places[model.worldDone.length]?.id||"archive-heart";world()}
  });
  const desk = document.body.dataset.folio ? window.ArchiveDesk({
    $,card,artMarkup, names, R, E, expedition, state:()=>model, read:()=>({inputs,busy,saveBlocked,sound:sound&&volume>0}),
    render, close, panel:openPanel, inspect, atlas, collect, world:()=>{worldChapter=Math.min(2,Math.floor(model.worldDone.length/4));selectedSite=places[model.worldDone.length]?.id||"archive-heart";world()},
    openVeil,replaceSource,recipeHint,persist,updateScroll,showAwakening,prepareCopies,tone,
    sound:()=>setEffects(!(sound&&volume>0)),
    pick:choose,remove:i=>{if(inputs[i])tone(inputs[i].q,"return",inputs[i].id);inputs[i]=null;batch=1;render()},
    clear:()=>{const c=inputs.find(Boolean);if(c)tone(c.q,"return",c.id);inputs=inputs.map(()=>null);batch=1;render()},
    resizeFace:()=>{
      if(!viewer)return;
      if($(".inspector.a-reading"))Object.assign(viewer,{x:0,y:0,tx:0,ty:0,point:null});
      viewer.drawn=false;
    },
    flip:()=>{if(viewer)viewer.ty+=180},
    untrack:()=>{E.trackWorld(model);render();persist()},
  }):null;
  boot();
  setInterval(() => persist(), 2000);
  window.addEventListener("pagehide", () => persist());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) persist();
  });
  requestAnimationFrame(animate);
  emit("start", { width: innerWidth, height: innerHeight });
})();
