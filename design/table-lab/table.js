/* Isolated interaction prototype. No Game, Storage, cookies or network API. */
(() => {
  "use strict";
  const { names, recipes, lore, hints } = window.LabCatalog;
  const places = [
    {
      id: "hearth",
      name: "Первый очаг",
      icon: "fire",
      art: "fire",
      cost: [
        ["fire", 3],
        ["earth", 3],
      ],
      x: 22,
      y: 76,
      intro: "Без тепла пустота останется чужой. Дай первому пламени место.",
      reward: "Склад каждого места Кузни: +4 карты",
      story:
        "Пламя больше не висит в пустоте. У него появилось место. Ты садишься рядом — впервые с тех пор, как открыл глаза.",
    },
    {
      id: "bridge",
      name: "Немой мост",
      icon: "bridge",
      art: "mist",
      cost: [
        ["clay", 3],
        ["lava", 2],
      ],
      x: 67,
      y: 57,
      intro:
        "Созданный берег заканчивается туманом. Мост позволит продолжить путь.",
      reward: "Откроется путь к обсерватории",
      story:
        "Ты делаешь первый шаг. По ту сторону возникает берег, которому ещё не успели дать имя.",
    },
    {
      id: "tower",
      name: "Обсерватория",
      icon: "tower",
      art: "cloud",
      cost: [
        ["energy", 3],
        ["mist", 2],
      ],
      x: 31,
      y: 30,
      intro: "Над миром есть место для неба. Найди для него точку опоры.",
      reward: "Откроется последний участок карты",
      story:
        "Вместо воспоминаний на небе загораются новые созвездия. Одно из них похоже на твою ладонь.",
    },
    {
      id: "garden",
      name: "Сад без имени",
      icon: "leaf",
      art: "moss",
      cost: [
        ["earth", 4],
        ["water", 4],
      ],
      x: 76,
      y: 13,
      intro: "Земля и вода ждут первого зелёного следа.",
      reward: "Первая карта мира завершена",
      story:
        "В пустоте появился сад. Ты не вспоминаешь его название. На этот раз имя придётся придумать самому.",
    },
  ];
  let selectedSite = "hearth";
  const ui = window.ArchiveUI.create({ assets: "../../assets/", cards: names }),
    $ = (s) => document.querySelector(s),
    R = ["I", "II", "III", "IV"];
  let model,
    inputs = [null, null],
    batch = 1,
    busy = false,
    mode = "lane",
    sound = false,
    drag = null,
    pointer = null,
    modal = null,
    viewer = null,
    rafTime = 0,
    toastTimer,
    restoreFocus = null,
    context,
    generation = 0;
  const log = [];
  const emit = (type, data = {}) => {
    log.push({ at: Math.round(performance.now()), type, ...data });
    if (log.length > 600) log.shift();
  };
  function fresh(rich = false) {
    generation++;
    $(".ritual").classList.remove("forging");
    model = {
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
      capacity: 12,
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
  const card = (id, q, attrs = "") =>
    ui
      .card(id, q, attrs)
      .replace(`../../assets/art/${id}.webp`, window.LabArt.cards[id])
      .replace(
        '<span class="art">',
        '<span class="card-print"><span class="art">',
      )
      .replace('<span class="rank-mark">', '</span><span class="rank-mark">');
  function toast(text) {
    clearTimeout(toastTimer);
    $("#toast").textContent = text;
    $("#toast").classList.add("visible");
    toastTimer = setTimeout(
      () => $("#toast").classList.remove("visible"),
      2300,
    );
  }
  function tone(q = 0, kind = "drop") {
    if (!sound) return;
    try {
      context ??= new (window.AudioContext || window.webkitAudioContext)();
      context.resume();
      const t = context.currentTime,
        osc = context.createOscillator(),
        gain = context.createGain(),
        filter = context.createBiquadFilter();
      osc.type = "sine";
      osc.frequency.setValueAtTime((kind === "new" ? 145 : 85) + q * 28, t);
      osc.frequency.exponentialRampToValueAtTime(38 + q * 12, t + 0.22);
      filter.type = "lowpass";
      filter.frequency.value = 400 + q * 180;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.055 * volume, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(filter).connect(gain).connect(context.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    } catch {}
  }
  function render() {
    const scroll = $("#hand-rail").scrollLeft;
    $("#sources").innerHTML = model.sources
      .map(
        (s, i) =>
          `<div class="source ${s.bank >= sourceCap() ? "full" : ""}" data-source="${i}" aria-label="Кузня ${names[s.id]}"><div class="source-visual">${card(s.id, s.q, `data-inspect="${s.id}" data-q="${s.q}"`)}<b class="quantity source-quantity" data-bank="${i}">${s.bank}</b></div><div class="source-progress" aria-label="Прогресс производства"><i data-progress="${i}" style="width:${s.bank >= sourceCap() ? 100 : s.progress * 100}%"></i></div><small data-time="${i}"></small>${s.id === "lava" && model.catalyst?.id === "phoenix" ? `<button class="source-mode ${s.origins ? "active" : ""}" data-source-mode="${i}" aria-label="Выход Лавы: ${s.origins ? "Огонь и Земля" : "Лава"}" title="Изменить выход Кузни">⇄</button>` : ""}</div>`,
      )
      .join("");
    if (model.sources.length < 3)
      $("#sources").insertAdjacentHTML(
        "beforeend",
        `<button class="source source-vacant ${model.thirdUnlocked ? "" : "locked"}" ${model.thirdUnlocked ? 'data-source="2"' : "data-third-slot"} aria-label="${model.thirdUnlocked ? "Свободное третье место Кузни" : "Третье место Кузни: открой обсерваторию"}"><span>${ui.icon(model.thirdUnlocked ? "plus" : "lock")}</span></button>`,
      );
    $("#catalyst-mount").innerHTML = catalystSeat();
    $("#journal-open").innerHTML = ui.icon("flask");
    $("#formula-size").hidden =
      !model.seen.has("life") && !model.seen.has("moss");
    $("#formula-size").disabled =
      !model.seen.has("life") && !model.seen.has("moss");
    $("#formula-size").textContent = inputs.length + " карты";
    $("#settings-open").innerHTML = ui.icon("settings");
    $("#nav-business").hidden = !economy();
    $("#ingredients").innerHTML = inputs
      .map(
        (x, i) =>
          `${i ? '<span class="ingredient-plus" aria-hidden="true">+</span>' : ""}<div class="ingredient" data-slot="${i}" aria-label="Ингредиент ${i + 1}">${x ? card(x.id, x.q, `data-inspect="${x.id}" data-q="${x.q}"`) + `<button class="remove" data-remove="${i}" aria-label="Убрать ингредиент">×</button>` : ""}</div>`,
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
        return `<div class="stack ${n === 1 ? "last" : n === 2 ? "low" : ""}" style="--stack:${Math.min(10, n)}"><span class="stock-aura" aria-hidden="true"></span>${card(id, q, `data-hand="${id}" data-q="${q}"`)}<span class="quantity">${n}</span>${!model.awake.has(id) && LabCatalog.elements.includes(id) ? `<button class="moon-awaken" data-awake-open="${id}" data-q="${q}" aria-label="Пробудить ${names[id]}" title="Пробудить карту для Кузни">${ui.icon("moon")}</button>` : ""}<div class="rank-switch" style="${model.stock[id].filter((n) => n > 0).length === 1 ? "display:none" : ""}" aria-label="Ранг ${names[id]}">${R.map((r, v) => `<button data-rank="${id}" data-q="${v}" aria-label="${names[id]}, ранг ${r}, ${qty(id, v)} карт" aria-pressed="${v === q}" ${qty(id, v) ? "" : "disabled"}>${r}</button>`).join("")}</div></div>`;
      })
      .join("");
    $("#hand-rail").scrollLeft = scroll;
    $("#progress-open").innerHTML =
      arc(model.seen.size, 25, "Атлас") +
      `<span class="desktop-atlas"><strong>Атлас</strong><span>${model.seen.size} из 25 открытий</span><i class="collection-meter" aria-hidden="true"><em style="width:${(model.seen.size / 25) * 100}%"></em></i></span>`;
    update();
    requestAnimationFrame(updateScroll);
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
    const f = formula();
    if (
      f &&
      Math.max(...inputs.map((x) => x.q)) <
        (LabCatalog.recipeRanks[f.at(-1)] || 0)
    )
      return 0;
    const needed = {};
    for (const x of inputs) {
      const k = x.id + ":" + x.q;
      needed[k] = (needed[k] || 0) + 1;
    }
    return Math.min(
      25,
      ...Object.entries(needed).map(([k, n]) => {
        const [id, q] = k.split(":");
        return Math.floor(qty(id, +q) / n);
      }),
    );
  }
  function update() {
    const n = pending();
    $("#collect").disabled = n === 0 || busy;
    $("#ready-total").textContent = n;
    $("#collect").setAttribute("aria-label", `Забрать все готовые карты: ${n}`);
    model.sources.forEach((s, i) => {
      const t = $(`[data-time="${i}"]`);
      if (t) {
        $(`[data-bank="${i}"]`).textContent = s.bank;
        $(`[data-source="${i}"]`).setAttribute(
          "aria-label",
          `Кузня ${names[s.id]}, готово ${s.bank} из ${sourceCap()} карт`,
        );
        $(`[data-progress="${i}"]`).style.width =
          (s.bank >= sourceCap() ? 100 : s.progress * 100) + "%";
        t.textContent =
          s.bank >= sourceCap()
            ? "Полон"
            : Math.max(1, Math.ceil((1 - s.progress) * cycle(s))) + " сек.";
        $(`[data-source="${i}"]`).classList.toggle(
          "full",
          s.bank >= sourceCap(),
        );
      }
    });
    const max = maxBatch();
    batch = Math.max(1, Math.min(batch, max || 1));
    $("#batch").textContent = batch;
    $("#minus").disabled = batch <= 1 || busy;
    $("#plus").disabled = batch >= max || busy;
    $("#craft").disabled = !max || busy;
    $("#craft").textContent = busy
      ? "Проявляется…"
      : batch > 1
        ? "Соединить · " + batch
        : "Соединить";
    const f = formula();
    $("#recipe-hint").textContent = inputs.some((x) => !x)
      ? "Что родится между двумя началами?"
      : f
        ? model.seen.has(f.at(-1))
          ? names[f.at(-1)] + " · " + R[Math.min(...inputs.map((x) => x.q))]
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
    $("#tracked-quest").hidden = !tracked;
    if (tracked)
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
    return 4 + s.q * 2;
  }
  function collect() {
    if (busy || !pending()) return;
    const n = pending();
    for (const s of model.sources) {
      if (s.cargo) {
        for (const [k, n] of Object.entries(s.cargo)) {
          const [id, q] = k.split(":");
          model.stock[id][+q] += n;
        }
        s.cargo = {};
      } else model.stock[s.id][s.q] += s.bank;
      s.bank = 0;
    }
    model.collected = true;
    emit("collect", { count: n });
    tone(0);
    render();
    toast("В руке +" + n + " карт");
  }
  function choose(id, q) {
    if (busy || modal) return;
    if (LabCatalog.creatures.includes(id)) return setCatalyst(id, q);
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
    emit("ingredient", { id, q, slot: at });
    tone(q);
    render();
  }
  function put(slot, id, q) {
    if (busy) return;
    const other = inputs.filter(
      (x, i) => i !== slot && x?.id === id && x.q === q,
    ).length;
    if (qty(id, q) <= other) {
      toast("Не хватает свободных карт");
      return;
    }
    inputs[slot] = { id, q };
    emit("ingredient", { id, q, slot, drag: true });
    tone(q);
    render();
  }
  function replaceSource(i, id, q, confirmed = false) {
    if (busy || qty(id, q) < 1) return;
    const old = model.sources[i];
    if (i === 2 && !model.thirdUnlocked) return;
    if (!old) {
      model.stock[id][q]--;
      model.sources[i] = { id, q, bank: 0, progress: 0 };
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
    if (old.bank > 0 && !model.warned && !confirmed) {
      openPanel(
        "Сначала забери карты",
        `<div class="action-summary"><div class="action-card">${card(old.id, old.q)}<span class="quantity">${old.bank}</span></div><div><p><b class="loss-count">При замене карты пропадут.</b></p><small>Предупредим только в первый раз.</small></div></div><div class="panel-actions"><button class="primary" data-collect-replace="${i}" data-id="${id}" data-q="${q}">Собрать всё и заменить</button><button class="secondary" data-force-replace="${i}" data-id="${id}" data-q="${q}">Заменить с потерей</button></div>`,
      );
      return;
    }
    model.stock[old.id][old.q]++;
    model.stock[id][q]--;
    model.sources[i] = { id, q, bank: 0, progress: 0 };
    model.replaced = true;
    model.q[id] = q;
    emit("replace", { slot: i, id, q, lost: old.bank });
    tone(q);
    render();
    toast(names[id] + " теперь производит карты");
  }
  function showAwakening(i, id, q) {
    const total = model.stock[id].reduce((n, v) => n + v, 0),
      can = total >= 4;
    openPanel(
      "Открыть производство",
      `<div class="action-summary"><div class="action-card">${card(id, q)}</div><div><p>Потратить <b>3 карты</b></p><small>Ещё одна останется в Кузне.</small></div></div><div class="panel-actions"><button class="primary" data-awake="${i}" data-id="${id}" data-q="${q}" ${can ? "" : "disabled"}>Открыть · 3 карты</button><button class="secondary" data-close>Вернуться</button></div>${can ? "" : "<p>Нужно всего4карты, включая карту для Кузни.</p>"}`,
    );
  }
  function recoverable() {
    return ["fire", "earth", "water", "air"].filter(
      (id) =>
        !model.stock[id].some((n) => n > 0) &&
        !model.sources.some((s) => s.id === id),
    );
  }
  function checkLast() {
    const lost = recoverable();
    for (const id of lost) {
      if (!model.rescued) {
        model.stock[id][0]++;
        model.rescued = true;
        toast(
          "Последний " +
            names[id] +
            " возвращён. В следующий раз потребуется время.",
        );
        emit("rescue", { id });
      } else if (!model.recovery[id]) {
        model.recovery[id] = 20;
        emit("recovery-start", { id });
        toast(names[id] + ": восстановление за20секунд.");
      }
    }
  }
  function craft() {
    if (busy || !maxBatch()) return;
    busy = true;
    const ticket = generation;
    const used = inputs.map((x) => ({ ...x })),
      count = batch,
      f = formula();
    for (const x of used) model.stock[x.id][x.q] -= count;
    emit("craft-start", { inputs: used, count, success: !!f });
    $(".ritual").classList.add("forging");
    update();
    tone(Math.min(...used.map((x) => x.q)));
    setTimeout(() => {
      if (ticket !== generation) return;
      busy = false;
      $(".ritual").classList.remove("forging");
      inputs = used.map(() => null);
      batch = 1;
      if (f) {
        const id = f.at(-1),
          q = Math.min(...used.map((x) => x.q)),
          first = !model.seen.has(id);
        model.stock[id][q] += count;
        model.seen.add(id);
        model.records[id] = Math.max(model.records[id] ?? -1, q);
        if (first) model.xp += 12;
        model.experiments.push({ inputs: used, id, q });
        model.q[id] = q;
        model.crafted = true;
        checkLast();
        render();
        tone(q, "new");
        emit("craft-end", { id, q, count, first });
        if (first) inspect(id, q, true);
        else toast(names[id] + " " + R[q] + " · +" + count);
      } else {
        checkLast();
        render();
        toast("Сочетание распалось. Карты потрачены. Попробуй Огонь + Вода.");
        model.experiments.push({ inputs: used, id: null });
        emit("craft-failed");
      }
    }, 1250);
  }
  function openHTML(html) {
    restoreFocus = document.activeElement;
    $("#overlay").innerHTML = html;
    $("#overlay").hidden = false;
    modal = true;
    $("#overlay button")?.focus({ preventScroll: true });
  }
  function openPanel(title, body, kind = "") {
    viewer = null;
    openHTML(
      `<section class="panel ${kind}" role="dialog" aria-modal="true" aria-label="${title}"><header class="panel-header"><h2>${title}</h2>${kind === "atlas-panel" ? `<span class="collection-count">${model.seen.size} / 10</span>` : ""}<button class="close" data-close aria-label="Закрыть">×</button></header>${body}</section>`,
    );
  }
  function close() {
    if (!modal) return;
    $("#overlay").hidden = true;
    $("#overlay").innerHTML = "";
    viewer = null;
    modal = null;
    emit("close");
    if (restoreFocus?.isConnected) restoreFocus.focus({ preventScroll: true });
    else $("#nav-table").focus({ preventScroll: true });
  }
  function inspect(id, q, discovery = false) {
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
    openHTML(`<section class="panel inspector" role="dialog" aria-modal="true" aria-label="${names[id]}">
      <button class="close" data-close aria-label="Вернуться к столу">×</button>
      <div class="inspect-visual"><div class="inspect-stage" tabindex="0" aria-label="Вращай карту пальцем, мышью или стрелками клавиатуры"><div class="rotor rank-${q}">
        ${[-1.5, -0.8, 0, 0.8, 1.5].map((d) => `<div class="edge" style="--depth:${d}px"></div>`).join("")}
        <div class="face front">${card(id, q)}</div><div class="face back" aria-label="Чешуйчатая рубашка"></div>
      </div></div><svg class="rotate-cue" viewBox="0 0 110 25" aria-hidden="true"><path d="M7 7C20 25 90 25 103 7M7 7l1 9M7 7l9 1M103 7l-1 9M103 7l-9 1"/></svg></div>
      <div class="inspect-details">${ranks}
        <p class="lore">${lore[id]}</p>${LabCatalog.creatures.includes(id) ? `<button class="secondary" data-use-catalyst="${id}" data-q="${q}" ${qty(id, q) ? "" : "disabled"}>Помочь мастерской</button>` : ""}
        <div class="panel-actions">${discovery ? '<button class="primary listen-action" data-listen>Прислушаться</button>' : q < 3 ? `<button class="secondary promote-action" data-promote="${id}" data-q="${q}" ${qty(id, q) >= 4 ? "" : "disabled"}><span>Повысить до ${R[q + 1]}</span><span class="promotion-price">Стоимость: 4 × ${names[id]} ${R[q]}</span></button>` : ""}
          <button class="secondary" data-close>К столу</button></div>
      </div></section>`);
    viewer = { id, q, discovery, x: -5, y: -12, tx: -5, ty: -12, point: null };
    emit("inspect", { id, q, discovery });
  }
  function recipeHint(id) {
    model.atlasCoachSeen = true;
    if (!id) {
      const f = formula();
      id =
        f?.at(-1) ||
        recipes
          .find(
            (r) =>
              !model.seen.has(r.at(-1)) &&
              (!inputs[0] || r.includes(inputs[0].id)),
          )
          ?.at(-1) ||
        "lava";
    }
    openPanel(
      "След на полях",
      `<p class="hint-verse">${hints[id] || "Два одинаковых начала не всегда рождают новое. Попробуй разные стихии."}</p><div class="panel-actions"><button class="primary" data-close>Попробовать на столе</button></div>`,
      "hint-panel",
    );
    emit("hint", { id });
  }
  function world() {
    if (worldChapter === 1) return futureChapter();
    const site = places.find((p) => p.id === selectedSite) || places[0],
      index = places.indexOf(site),
      done = model.worldDone.includes(site.id),
      unlocked = index === 0 || model.worldDone.includes(places[index - 1].id),
      running = model.worldJob?.id === site.id;
    const can =
      unlocked &&
      !model.worldJob &&
      site.cost.every(([id, n]) => qty(id, 0) >= n);
    openPanel(
      "Мир из пустоты",
      chapters() +
        `<div class="world-layout-v3"><section class="quest-map" aria-label="Карта мест"><svg class="quest-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M22 76Q30 62 67 57T31 30Q47 13 76 13"/></svg>${places
          .map((p, i) => {
            const finished = model.worldDone.includes(p.id),
              available = i === 0 || model.worldDone.includes(places[i - 1].id);
            return `<button class="quest-node ${p.id === site.id ? "selected" : ""} ${available ? "" : "locked"}" data-site="${p.id}" style="--node-x:${p.x}%;--node-y:${p.y}%" aria-pressed="${p.id === site.id}"><span class="node-seal">${ui.icon(finished ? "check" : available ? p.icon : "lock")}</span><strong>${p.name}</strong><small>${finished ? "Создано" : model.worldJob?.id === p.id ? "Создаётся" : available ? "Следующее место" : "Ещё закрыто"}</small></button>`;
          })
          .join(
            "",
          )}<p class="map-motto">Мир начинается с твоих рук.</p></section>
      <section class="site-detail"><img class="site-hero" src="../../assets/art/${site.art}.webp" alt="" /><h3>${site.name}</h3><p class="site-intro">${site.intro}</p>
      ${unlocked ? `<div class="site-recipe" aria-label="Рецепт создания">${site.cost.map(([id, n]) => `<div class="recipe-card ${qty(id, 0) >= n ? "enough" : "missing"}">${model.seen.has(id) ? card(id, 0, `data-inspect="${id}" data-q="0"`) : `<button class="card back mystery-card" data-hint="${id}" aria-label="Подсказка неизвестного ингредиента">✧</button>`}<span><b>${qty(id, 0)}</b> / ${n}</span></div>`).join('<span class="cost-plus">+</span>')}</div><div class="site-reward">${ui.icon("star")}<span>${site.reward}</span></div>` : `<p class="site-lock">Сначала создай: ${places[Math.max(0, index - 1)].name}</p>`}
      <div class="site-command">${done ? `<button class="secondary" data-site-story="${site.id}">Прислушаться</button>` : running ? `<button class="primary" disabled>Создаётся…</button><span class="world-countdown">${Math.ceil(model.worldJob.remaining)} сек.</span>` : `<button class="primary" data-world-start="${site.id}" ${can ? "" : "disabled"}>Создать · ${site.name}</button><span class="site-duration">4 сек.</span>`}</div>
      ${!done && !running && unlocked && !can ? `<button class="text-link" data-world-goal="${site.id}">Отметить цель</button>` : ""}</section></div>`,
      "world-panel world-map-panel",
    );
    emit("world", { site: site.id });
  }
  function siteStory(id) {
    const site = places.find((p) => p.id === id);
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
  function arc(done, total, label = "") {
    const pct = Math.min(100, Math.max(0, (done / Math.max(1, total)) * 100));
    return `<span class="arc-progress ${pct === 100 ? "complete" : ""}" role="img" aria-label="${label}: ${done} из ${total}" style="--arc:${100 - pct}"><svg viewBox="0 0 100 90" aria-hidden="true"><path class="arc-track" d="M18 72A40 40 0 1 1 82 72" pathLength="100"/><path class="arc-fill" d="M18 72A40 40 0 1 1 82 72" pathLength="100"/></svg><b>${done}<small>/${total}</small></b>${label ? `<em>${label}</em>` : ""}</span>`;
  }
  function level() {
    return 1 + Math.min(7, Math.floor(Math.sqrt(model.xp / 12)));
  }
  function sourceCap() {
    return (
      model.capacity +
      (model.catalyst?.id === "golem" ? 8 * (model.catalyst.q + 1) : 0)
    );
  }
  function economy() {
    return LabCatalog.elements.every((id) => model.seen.has(id));
  }
  function catalystSeat() {
    const c = model.catalyst;
    const locked = !LabCatalog.creatures.some((id) => model.seen.has(id));
    return `<div class="catalyst-seat ${c ? "occupied" : locked ? "locked" : ""}" data-catalyst="true" aria-label="Место катализатора">${c ? card(c.id, c.q, `data-inspect="${c.id}" data-q="${c.q}"`) + `<button data-dismiss-catalyst class="remove" aria-label="Вернуть катализатор в руку">×</button>` : `<button data-catalyst-help aria-label="Выбрать катализатор">${ui.icon(locked ? "lock" : "companion")}<span>${locked ? "Нужно существо" : "Катализатор"}</span></button>`}</div>`;
  }
  function setCatalyst(id, q) {
    if (busy || qty(id, q) < 1 || !LabCatalog.creatures.includes(id)) return;
    if (!["golem", "phoenix"].includes(id)) {
      openPanel(
        names[id],
        '<p>Умение этого катализатора ещё проектируется. Сейчас можно примерить помощь Голема и Феникса.</p><div class="panel-actions"><button class="primary" data-close>К столу</button></div>',
      );
      return;
    }
    const old = model.catalyst;
    if (old) model.stock[old.id][old.q]++;
    model.stock[id][q]--;
    model.catalyst = { id, q };
    emit("catalyst", { id, q });
    render();
    toast(
      id === "golem"
        ? "Голем расширил склад Кузни"
        : id === "phoenix"
          ? "Феникс открыл разложение Лавы"
          : "Катализатор выбран",
    );
  }
  function catalystHelp() {
    const candidates = LabCatalog.creatures.filter((id) =>
      model.stock[id].some((n) => n > 0),
    );
    openPanel(
      "Катализатор",
      `<p>Одна карта существа помогает мастерской и остаётся в этом месте.</p><div class="catalyst-choices">${candidates.map((id) => `<div>${card(id, model.q[id], `data-use-catalyst="${id}" data-q="${model.q[id]}"`)}<small>${id === "golem" ? "Склад +8" : id === "phoenix" ? "Лава → Огонь + Земля" : "Особый приём"}</small></div>`).join("") || "<p>Открой Жизнь и создай первого помощника.</p>"}</div><p class="smallprint">Голем и Феникс показывают два варианта помощи. Остальные ветки ещё предстоит согласовать.</p>`,
    );
  }
  let atlasPage = "elements",
    atlasRank = 0,
    worldChapter = 0,
    music = null,
    volume = 0.5;
  function atlas() {
    const living = atlasPage === "life",
      ids = living ? ["life", ...LabCatalog.creatures] : LabCatalog.elements;
    const groups = living
      ? [
          { id: "spark", name: "Начало жизни", cards: ["life"] },
          { id: "beings", name: "Живые существа", cards: LabCatalog.creatures },
        ]
      : LabCatalog.sets;
    const coach =
      !model.atlasCoachSeen && ids.some((id) => !model.seen.has(id));
    const tabs = `<div class="atlas-toolbar"><div class="atlas-pages"><button data-atlas-page="elements" class="${!living ? "active" : ""}">Стихии</button><button data-atlas-page="life" class="${living ? "active" : ""}">Жизнь</button></div><div class="atlas-rank">${R.map((r, q) => `<button data-atlas-rank="${q}" class="${atlasRank === q ? "active" : ""}">${r}</button>`).join("")}</div><button class="text-link" data-mastery>Мастерство · ${level()}</button></div>`;
    const content = groups
      .map((g) => {
        const n = g.cards.filter(
          (id) => model.seen.has(id) && (model.records[id] ?? 0) >= atlasRank,
        ).length;
        return `<section class="album-set" aria-label="${g.name}"><h3>${g.name}</h3><div class="set-row"><div class="set-shelf"><div class="set-cards" style="--set-size:${g.cards.length}">${g.cards
          .map((id) => {
            const found = model.seen.has(id),
              q = model.records[id] ?? 0;
            return `<div class="atlas-entry ${found ? "" : "unknown"} ${found && q < atlasRank ? "missing-rank" : ""}">${found ? card(id, Math.min(q, atlasRank), `data-atlas-card="${id}" data-q="${Math.min(q, atlasRank)}"`) : `<button class="card back mystery-card" data-hint="${id}" aria-label="Подсказка неизвестной формулы"><span>✧</span></button>`}${found ? `<small class="quantity">${qty(id, Math.min(q, atlasRank))}</small>` : ""}</div>`;
          })
          .join(
            "",
          )}</div><input class="set-scroll" type="range" min="0" max="1000" value="0" step="1" aria-label="Листать набор ${g.name}" /></div><div class="set-progress">${arc(n, g.cards.length, n === g.cards.length ? "Собрано" : "Открыто")}<small>${atlasRank === 1 ? "Бонус набора" : atlasRank === 3 ? "Особый приём" : R[atlasRank] + " ранг"}</small></div></div></section>`;
      })
      .join("");
    openPanel(
      "Атлас",
      tabs +
        (coach
          ? `<aside class="atlas-coach" role="note"><span>Нажми на закрытую карту — она подскажет сочетание.</span><button data-dismiss-coach>Понятно</button></aside>`
          : "") +
        content +
        (living && model.seen.has("life")
          ? `<div class="specializations"><h3>Три пути</h3><button data-specialization="Существа">Существа · производство</button><button data-specialization="Флора">Флора · накопление</button><button data-specialization="Духи">Духи · сочетания</button></div>`
          : ""),
      "atlas-panel",
    );
    const header = $(".atlas-panel .panel-header");
    header.querySelector(".collection-count")?.remove();
    header.insertAdjacentHTML(
      "beforeend",
      arc(
        ids.filter((id) => model.seen.has(id)).length,
        ids.length,
        "Страница",
      ),
    );
    document.querySelectorAll(".set-shelf").forEach((shelf) => {
      const rail = shelf.querySelector(".set-cards"),
        control = shelf.querySelector(".set-scroll");
      const sync = () => {
        const max = rail.scrollWidth - rail.clientWidth;
        control.hidden = max <= 1;
        control.value = max > 0 ? (rail.scrollLeft / max) * 1000 : 0;
      };
      rail.addEventListener("scroll", sync, { passive: true });
      control.addEventListener("input", () => {
        rail.scrollLeft =
          (control.value / 1000) * (rail.scrollWidth - rail.clientWidth);
      });
      requestAnimationFrame(sync);
    });
    emit("atlas", { page: atlasPage, rank: atlasRank });
  }
  function mastery() {
    const l = level(),
      milestones = [
        "Первая запись",
        "Пакет из пяти",
        "Запас времени",
        "Третье место",
        "Прямая работа",
        "Редкое сочетание",
        "Живой мир",
        "Мастерская",
      ];
    openPanel(
      "Мастерство",
      `<div class="mastery-preview">${arc(model.xp, l * l * 12, "Опыт")}<strong>Уровень ${l}</strong></div><ol class="milestone-list">${milestones.map((t, i) => `<li class="${l > i ? "reached" : ""}"><span>${i + 1}</span><div><b>${t}</b><small>${i === 0 ? "Каждое открытие остаётся в Атласе" : i === 1 ? "Изготавливай несколько карт за один опыт" : i === 2 ? "Развивай запас Кузни" : i === 3 ? "Третье место открывает обсерватория" : "Следующая возможность мастерской"}</small></div>${ui.icon(l > i ? "check" : "lock")}</li>`).join("")}</ol><p class="smallprint">Награды ступеней здесь показывают структуру развития. Их окончательная связь с балансом ещё согласуется.</p>`,
      "mastery-panel",
    );
  }
  function chapters() {
    return `<div class="chapter-navigation"><button data-chapter-prev ${worldChapter === 0 ? "disabled" : ""} aria-label="Предыдущая глава">‹</button><div><b>Глава ${worldChapter ? "II" : "I"} · ${worldChapter ? "Жизнь" : "Четыре начала"}</b><small>${worldChapter ? "Следующая страница мира" : model.worldDone.length + " / 4 мест"}</small></div><button data-chapter-next ${worldChapter === 1 ? "disabled" : ""} aria-label="Следующая глава">›</button></div>`;
  }
  function futureChapter() {
    openPanel(
      "Мир из пустоты",
      chapters() +
        `<div class="quest-map chapter-preview" aria-label="Карта следующей главы">${[
          { name: "Корни", x: 22, y: 76 },
          { name: "Тихая вода", x: 67, y: 57 },
          { name: "Горные врата", x: 31, y: 30 },
          { name: "Круг духов", x: 76, y: 13 },
        ]
          .map(
            (p) =>
              `<button class="quest-node locked" style="--node-x:${p.x}%;--node-y:${p.y}%" disabled><span class="node-seal">${ui.icon("lock")}</span><strong>${p.name}</strong></button>`,
          )
          .join(
            "",
          )}</div><p class="chapter-next-note">Новая глава займёт следующую страницу. Её задания и история ещё готовятся.</p>`,
      "world-panel world-map-panel",
    );
  }
  function journal() {
    const entries = [...model.experiments].reverse();
    openPanel(
      "Опыты",
      `<div class="experiment-list">${entries.map((e, i) => `<article class="experiment-row"><div class="experiment-formula">${e.inputs.map((x, k) => `${k ? "<span>+</span>" : ""}${card(x.id, x.q)}`).join("")}<span>›</span>${e.id ? card(e.id, e.q) : '<span class="failed-result">✧</span>'}</div><div><small>${e.id ? "Найдено сочетание" : "Сочетание распалось"}</small><button class="secondary" data-replay-experiment="${model.experiments.length - 1 - i}">На стол</button></div></article>`).join("") || "<p>Первые сочетания появятся здесь. Повторить формулу можно одним действием.</p>"}</div>`,
      "journal-panel",
    );
  }
  function business() {
    if (!economy()) {
      openPanel(
        "Дела",
        `<p>Продажа излишков и поручения появятся после набора шестнадцати стихий.</p>`,
      );
      return;
    }
    ensureOffers();
    openPanel(
      "Дела",
      `<div class="business-heading"><b class="gold">${ui.icon("gold")} ${model.gold}</b><span>Обновление через <b data-offer-clock>${Math.ceil(model.offerTime)}</b> сек.</span></div><div class="orders-preview">${model.offers.map((o) => `<article><div class="order-cards">${o.cost.map(([id, n]) => `<div>${card(id, 0)}<span class="${qty(id, 0) >= n ? "enough" : "missing"}">${qty(id, 0)} / ${n}</span></div>`).join("")}</div><button class="primary" data-deliver-offer="${o.id}" ${o.cost.every(([id, n]) => qty(id, 0) >= n) ? "" : "disabled"}>Получить ${o.gold} золота</button></article>`).join("")}</div><div class="panel-actions"><button class="secondary" data-sale-open>Продать карты</button><button class="secondary" data-journal>Журнал опытов</button></div>`,
      "business-panel",
    );
  }
  function ensureOffers() {
    if (model.offersLoaded === model.offerEpoch) return;
    model.offersLoaded = model.offerEpoch;
    const ids = LabCatalog.elements.filter(
      (id) => model.seen.has(id) && model.awake.has(id),
    );
    model.offers = ids.slice(-4).reduce((a, id, i) => {
      if (i % 2 === 0)
        a.push({
          id: `${model.offerEpoch}-${i}`,
          cost: [
            [id, 4],
            [ids[i + 1] || "water", 3],
          ],
          gold: 20 + i * 5,
        });
      return a;
    }, []);
  }
  function sale() {
    openPanel(
      "Продажа",
      `<p class="gold">${ui.icon("gold")} ${model.gold}</p><div class="sale-preview">${Object.keys(
        names,
      )
        .filter((id) => model.stock[id].some((n) => n > 0))
        .map((id) => {
          const q = model.q[id];
          return `<div>${card(id, q, `data-sell-card="${id}" data-q="${q}"`)}<span class="quantity">${qty(id, q)}</span></div>`;
        })
        .join("")}</div>`,
      "sale-panel",
    );
  }
  function saleConfirm(id, q) {
    const price = (q + 1) ** 2;
    openPanel(
      "Продать карту",
      `<div class="action-summary"><div class="action-card">${card(id, q)}</div><div><p>В руке ${qty(id, q)}</p><button class="primary" data-sell-confirm="${id}" data-q="${q}">Продать · +${price} золота</button></div></div>`,
    );
  }
  function settings() {
    openPanel(
      "Настройки",
      `<div class="settings-row"><span>Управление рукой</span><div class="mode-options"><button data-mode="lane" class="${mode === "lane" ? "active" : ""}">Свободный перенос</button><button data-mode="direction" class="${mode === "direction" ? "active" : ""}">Свайп и перенос</button></div><small>${mode === "lane" ? "Перенос с карты, листание дорожкой." : "Свайп вбок листает, вверх берёт карту."} Удержание открывает осмотр.</small></div><div class="settings-row"><span>Шрифт</span><div class="mode-options"><button data-font="Root">PT Root UI</button><button data-font="Golos">Golos Text</button></div></div><div class="settings-row"><span>Узоры стола</span><button class="secondary" data-table-motion>${document.body.classList.contains("still-table") ? "Включить мерцание" : "Остановить мерцание"}</button></div><div class="settings-row"><span>Звук и музыка</span><div class="panel-actions"><button class="secondary" data-sound>${sound ? "Выключить" : "Включить"} звук</button><button class="secondary" data-music>${music && !music.paused ? "Выключить" : "Включить"} музыку</button></div><input data-volume type="range" min="0" max="1" step=".05" value="${volume}" aria-label="Громкость" /></div><div class="settings-row"><span>Экран · ${innerWidth} × ${innerHeight}</span><button class="secondary" data-fullscreen>Во весь экран</button></div><details class="tester-controls"><summary>Тестовые состояния</summary><div class="panel-actions"><button class="secondary" data-reset>Начало</button><button class="secondary" data-rich>Все карты и ранги</button><button class="secondary" data-debug-world>Глава I завершена</button><button class="secondary" data-debug-low>Мало карт</button><button class="secondary" data-export>Журнал действий</button></div><p class="smallprint">Макет работает в памяти вкладки и не меняет сохранения игры. Цены и темп демонстрационные.</p></details>`,
      "settings-panel",
    );
  }

  function help() {
    openPanel(
      "Попробуй один круг",
      `<ol class="help-steps"><li>Забери карты из Кузни сверху.</li><li>Перетащи Воду на Огонь: изменится производство.</li><li>Нажми Огонь и Землю в руке, затем «Соединить».</li><li>Повращай новую карту и вернись к столу.</li><li>На клавиатуре: Enter добавляет карту в формулу, Shift+Enter выбирает место Кузни.</li></ol><p>Удержание карты открывает её в Атласе. Ранг выбирается рядом со стопкой. После повышения новый ранг появляется там же.</p><p class="smallprint">А/Б управления переключаются в настройках. Таймеры, цены и восстановление ускорены для проверки; это не экономика следующего релиза.</p><div class="panel-actions"><button class="primary" data-close>Попробовать</button></div>`,
    );
  }
  function updateScroll() {
    const rail = $("#hand-rail"),
      width = rail.clientWidth,
      total = rail.scrollWidth,
      range = total - width;
    $("#scroll-thumb").style.width = Math.max(12, (width / total) * 100) + "%";
    $("#scroll-thumb").style.left =
      (total ? (rail.scrollLeft / total) * 100 : 0) + "%";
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
    if (target?.hasAttribute("data-catalyst")) return setCatalyst(d.id, d.q);
    if (target?.hasAttribute("data-slot")) put(+target.dataset.slot, d.id, d.q);
    else if (target?.hasAttribute("data-source"))
      replaceSource(+target.dataset.source, d.id, d.q);
    else emit("drag-return", { id: d.id });
  }
  document.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || busy || pointer) return;
    const stage = e.target.closest(".inspect-stage");
    if (stage && viewer) {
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
    else if (p.state === "pending" && !cancel) choose(p.id, p.q);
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
    if (b.hasAttribute("data-key-place")) {
      const { id, q, index } = b.dataset;
      close();
      replaceSource(+index, id, +q);
      return;
    }

    if (b.id === "tracked-quest") {
      selectedSite = model.trackedWorld || "hearth";
      return world();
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
        `<p>${b.dataset.specialization === "Существа" ? "Меняют работу Кузни. Голем и Феникс уже доступны для примерки." : b.dataset.specialization === "Флора" ? "Будут развивать накопление и длительные связи." : "Будут менять свойства сочетаний."}</p><p class="smallprint">Направление показано для проектирования; эффекты этой ветки ещё обсуждаются.</p>`,
      );
    if (b.id === "formula-size") {
      if (b.disabled) return;
      inputs = inputs.length === 2 ? [...inputs, null] : inputs.slice(0, 2);
      return render();
    }
    if (b.hasAttribute("data-catalyst-help")) return catalystHelp();
    if (b.dataset.useCatalyst) {
      const id = b.dataset.useCatalyst,
        q = +b.dataset.q;
      close();
      return setCatalyst(id, q);
    }
    if (b.hasAttribute("data-dismiss-catalyst")) {
      const c = model.catalyst;
      if (c) {
        model.stock[c.id][c.q]++;
        model.catalyst = null;
      }
      return render();
    }
    if (b.hasAttribute("data-third-slot")) {
      selectedSite = "tower";
      return world();
    }
    if (b.hasAttribute("data-chapter-next")) {
      worldChapter = 1;
      return world();
    }
    if (b.hasAttribute("data-chapter-prev")) {
      worldChapter = 0;
      return world();
    }
    if (b.id === "nav-business") return business();
    if (b.hasAttribute("data-journal") || b.id === "journal-open")
      return journal();
    if (b.dataset.replayExperiment !== undefined) {
      const entry = model.experiments[+b.dataset.replayExperiment];
      inputs = entry.inputs.map((x) => ({ ...x }));
      batch = 1;
      close();
      return render();
    }
    if (b.hasAttribute("data-sale-open")) return sale();
    if (b.dataset.sellCard)
      return saleConfirm(b.dataset.sellCard, +b.dataset.q);
    if (b.dataset.sellConfirm) {
      const id = b.dataset.sellConfirm,
        q = +b.dataset.q;
      if (!economy() || qty(id, q) < 1) return;
      model.stock[id][q]--;
      model.gold += (q + 1) ** 2;
      checkLast();
      render();
      return sale();
    }
    if (b.dataset.deliverOffer) {
      const o = model.offers.find((o) => o.id === b.dataset.deliverOffer);
      if (!o || !o.cost.every(([id, n]) => qty(id, 0) >= n)) {
        toast("Заказ обновился");
        return business();
      }
      for (const [id, n] of o.cost) model.stock[id][0] -= n;
      model.gold += o.gold;
      model.offers = model.offers.filter((x) => x !== o);
      checkLast();
      render();
      return business();
    }
    if (b.dataset.font) {
      document.documentElement.style.setProperty("--ui-font", b.dataset.font);
      return;
    }
    if (b.hasAttribute("data-music")) {
      music ??= new Audio("../../assets/audio/forest.mp3");
      music.loop = true;
      music.volume = volume * 0.3;
      if (music.paused)
        music.play().catch(() => toast("Нажми ещё раз для музыки"));
      else music.pause();
      return settings();
    }
    if (b.hasAttribute("data-debug-world")) {
      model.worldDone = places.map((p) => p.id);
      model.thirdUnlocked = true;
      model.capacity = 16;
      close();
      return render();
    }
    if (b.hasAttribute("data-debug-low")) {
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
    if (b.id === "craft") return craft();
    if (b.id === "minus") {
      batch = Math.max(1, batch - 1);
      return update();
    }
    if (b.id === "plus") {
      batch++;
      return update();
    }
    if (b.id === "settings-open") return settings();
    if (b.id === "help") return help();
    if (["atlas-top", "progress-open", "nav-atlas"].includes(b.id))
      return atlas();
    if (b.id === "nav-world") return world();
    if (b.id === "nav-table") return close();
    if (b.hasAttribute("data-close")) return close();
    if (b.dataset.remove !== undefined) {
      inputs[+b.dataset.remove] = null;
      return render();
    }
    if (b.dataset.rank) {
      model.q[b.dataset.rank] = +b.dataset.q;
      emit("rank", { id: b.dataset.rank, q: +b.dataset.q });
      return render();
    }
    if (b.dataset.inspect) return inspect(b.dataset.inspect, +b.dataset.q);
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
      sound = !sound;
      tone(1);
      return settings();
    }
    if (b.hasAttribute("data-reset") || b.hasAttribute("data-rich")) {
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
    if (b.dataset.awake !== undefined) {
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
    if (b.dataset.inspectRank !== undefined && viewer) {
      const { id, discovery } = viewer;
      return inspect(id, +b.dataset.inspectRank, discovery);
    }
    if (b.dataset.promote) {
      const id = b.dataset.promote,
        q = +b.dataset.q;
      if (q >= 3 || qty(id, q) < 4) return;
      model.stock[id][q] -= 4;
      model.stock[id][q + 1]++;
      model.records[id] = Math.max(model.records[id] ?? -1, q + 1);
      model.xp += 8;
      model.q[id] = q + 1;
      emit("promote", { id, from: q, to: q + 1 });
      render();
      inspect(id, q + 1);
      tone(q + 1, "new");
      toast("Новый ранг " + R[q + 1] + " появился в твоей руке");
      return;
    }
    if (b.hasAttribute("data-table-motion")) {
      document.body.classList.toggle("still-table");
      b.textContent = document.body.classList.contains("still-table")
        ? "Включить мерцание"
        : "Остановить мерцание";
      return;
    }
    if (b.hasAttribute("data-listen")) {
      $(".inspector").classList.toggle("long-story");
      $(".inspector .lore").textContent =
        "Ты ждал, что вспомнишь это место. Но воспоминания не пришли. Зато в пустоте появилось то, чего прежде не было. Возможно, твои руки знают больше, чем ты сам.";
      b.remove();
      return;
    }
    if (b.dataset.hint) return recipeHint(b.dataset.hint);
    if (b.id === "recipe-tip") return recipeHint();
    if (b.dataset.site) {
      selectedSite = b.dataset.site;
      if (model.worldDone.includes(selectedSite))
        return siteStory(selectedSite);
      return world();
    }
    if (b.hasAttribute("data-world-return")) return world();
    if (b.dataset.worldStart) return confirmWorld(b.dataset.worldStart);
    if (b.dataset.worldGoal) {
      model.trackedWorld = b.dataset.worldGoal;
      emit("world-goal", { id: b.dataset.worldGoal });
      close();
      render();
      toast("Цель отмечена на столе");
      return;
    }
    if (b.dataset.siteStory) return siteStory(b.dataset.siteStory);
    if (b.dataset.worldConfirm) {
      const site = places.find((p) => p.id === b.dataset.worldConfirm),
        i = places.indexOf(site);
      if (
        !site ||
        model.worldJob ||
        model.worldDone.includes(site.id) ||
        (i > 0 && !model.worldDone.includes(places[i - 1].id)) ||
        !site.cost.every(([id, n]) => qty(id, 0) >= n)
      ) {
        toast("Недостаточно карт для создания");
        return;
      }
      for (const [id, n] of site.cost) model.stock[id][0] -= n;
      model.worldJob = { id: site.id, remaining: 4 };
      model.trackedWorld = null;
      emit("world-start", { id: site.id });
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
      if (drag) {
        endDrag({}, true);
        if (pointer) clearTimeout(pointer.timer);
        pointer = null;
      } else close();
      return;
    }
    if (modal && e.key === "Tab") {
      const els = [
          ...$("#overlay").querySelectorAll(
            'button:not(:disabled),input:not(:disabled),[tabindex="0"]',
          ),
        ],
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
      choose(e.target.dataset.hand, +e.target.dataset.q);
    }
  });
  let lastTick = performance.now();
  function animate(now) {
    const dt = Math.min(0.05, (now - (rafTime || now)) / 1000);
    rafTime = now;
    if (drag) {
      const k = 1 - Math.exp(-26 * dt);
      drag.x += (drag.tx - drag.x) * k;
      drag.y += (drag.ty - drag.y) * k;
      drag.g.style.transform = `translate3d(${drag.x}px,${drag.y}px,0) rotate(${Math.max(-7, Math.min(7, (drag.tx - drag.x) * 0.07))}deg)`;
    }
    if (viewer) {
      const max = 180 * dt;
      viewer.x += Math.max(
        -max,
        Math.min(max, (viewer.tx - viewer.x) * Math.min(1, dt * 12)),
      );
      viewer.y += Math.max(
        -max,
        Math.min(max, (viewer.ty - viewer.y) * Math.min(1, dt * 12)),
      );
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
          (visual.clientHeight - 54) / Math.max(1, ph),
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
    if (now - lastTick >= 100) {
      const seconds = Math.min(2, (now - lastTick) / 1000);
      lastTick = now;
      for (const s of model.sources) {
        if (s.bank >= sourceCap()) continue;
        s.progress += seconds / cycle(s);
        while (s.progress >= 1 && s.bank < sourceCap()) {
          const split =
              s.id === "lava" && s.origins && model.catalyst?.id === "phoenix",
            n = split ? 2 : 1;
          if (s.bank + n > sourceCap()) {
            s.progress = 1;
            break;
          }
          s.progress--;
          s.bank += n;
          if (split) {
            s.cargo ??= {};
            for (const id of ["fire", "earth"]) {
              const k = id + ":" + s.q;
              s.cargo[k] = (s.cargo[k] || 0) + 1;
            }
          } else if (s.cargo) {
            const k = s.id + ":" + s.q;
            s.cargo[k] = (s.cargo[k] || 0) + 1;
          }
        }
        if (s.bank >= sourceCap()) s.progress = 0;
      }
      if (economy()) {
        model.offerTime -= seconds;
        document
          .querySelectorAll("[data-offer-clock]")
          .forEach(
            (n) => (n.textContent = Math.max(0, Math.ceil(model.offerTime))),
          );
        if (model.offerTime <= 0) {
          model.offerEpoch++;
          model.offerTime = 120;
          model.offers = [];
          if ($(".business-panel")) business();
        }
      }
      if (model.worldJob) {
        model.worldJob.remaining -= seconds;
        document
          .querySelectorAll(".world-countdown")
          .forEach(
            (n) =>
              (n.textContent =
                Math.max(0, Math.ceil(model.worldJob.remaining)) + " сек."),
          );
        if (model.worldJob.remaining <= 0) {
          const id = model.worldJob.id;
          model.worldDone.push(id);
          model.xp += 20;
          if (id === "tower") model.thirdUnlocked = true;
          model.worldJob = null;
          if (id === "hearth") {
            model.capacity += 4;
            model.world = true;
          }
          model.pendingStory = id;
          emit("world-complete", { id });
        }
      }
      if (
        model.pendingStory &&
        !busy &&
        !drag &&
        (!modal || document.querySelector(".world-map-panel"))
      ) {
        const id = model.pendingStory;
        model.pendingStory = null;
        siteStory(id);
      }
      for (const id of Object.keys(model.recovery)) {
        model.recovery[id] -= seconds;
        if (model.recovery[id] <= 0) {
          delete model.recovery[id];
          model.stock[id][0]++;
          model.q[id] = 0;
          emit("recovered", { id });
          render();
          toast(names[id] + " восстановлен");
        }
      }
      update();
    }
    requestAnimationFrame(animate);
  }
  window.TableLab = Object.freeze({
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
    if (e.target.hasAttribute("data-volume")) {
      volume = +e.target.value;
      if (music) music.volume = volume * 0.3;
    }
  });
  fresh();
  requestAnimationFrame(animate);
  emit("start", { width: innerWidth, height: innerHeight });
})();
