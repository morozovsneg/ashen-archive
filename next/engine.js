(function (root, factory) {
  const content =
    typeof module === "object" ? require("./content.js") : root.NextContent;
  const api = factory(content);
  if (typeof module === "object") module.exports = api;
  else root.NextEngine = api;
})(typeof globalThis === "object" ? globalThis : this, function (C) {
  "use strict";
  const ids = Object.keys(C.names),
    validQ = (q) => Number.isInteger(q) && q >= 0 && q <= 3;
  const integer = (n) => Number.isSafeInteger(n) && n >= 0;
  // The shared content files also describe the previous economy. Replace the
  // affected entries here so the live catalogue and the simulation agree.
  // The Veil has always allowed these two discoveries from rank I. Set the
  // rules before any UI scripts run, leaving the E4 importer on its own table.
  C.recipeRanks = {...C.recipeRanks, energy: 0, stone: 0};
  const oldTimes = new Map(C.world.map(site => [site.id, site.seconds]));
  const times = {
    hearth: 8, bridge: 20, tower: 35, garden: 35, rainwell: 30,
    greenhouse: 35, refuge: 40, "returning-grove": 45, "silent-gate": 35,
    "deep-belfry": 40, "star-hall": 45, "archive-heart": 60,
  };
  const gates = {
    hearth: "Повышение карт до II ранга",
    bridge: "Повышение карт до III ранга · третье место в Кузне",
    tower: "Повышение карт до IV ранга",
  };
  function forgeBonus({capacity = 0, speed = 0, ...rest} = {}, upgrade = false) {
    const points = upgrade ? {96: 2, 144: 3, 192: 4} : {144: 5, 288: 10, 576: 15};
    return {...rest, speed: (Math.round(speed * 100) + (points[capacity] || 0)) / 100};
  }
  function rewardText({speed, rarity, helper}) {
    return [
      speed && "Скорость Кузни +" + Math.round(100 * speed) + "%",
      helper && "Сила помощников +" + Math.round(100 * helper) + "%",
      rarity && "Шанс получить ранг источника +" + Math.round(100 * rarity) + " из 100",
    ].filter(Boolean).join(" · ");
  }
  C.world = C.world.map(site => {
    const bonus = forgeBonus(site.bonus);
    const upgradeBonus = forgeBonus(site.upgradeBonus, true);
    return {
      ...site, bonus, upgradeBonus,
      // After the garden, the greenhouse uses the kiln instead of repeating moss.
      cost:site.id==="greenhouse"?[["earth",80],["brick",12],["life",4]]:site.cost,
      seconds: times[site.id] ?? site.seconds,
      reward: [gates[site.id], rewardText(bonus)].filter(Boolean).join(" · "),
      upgradeEffect: rewardText(upgradeBonus) + " за ступень",
    };
  });
  C.helpers = Object.fromEntries(Object.entries(C.helpers).map(([id, {capacity, ...h}]) =>
    [id, capacity ? {...h, speed: (Math.round(h.speed * 100) + 10) / 100} : h]
  ));
  function create(seed = 12345) {
    const s = {
      economyVersion: 2,
      worldUpgrades: {},
      stock: {},
      seen: new Set(["fire", "earth", "water", "air"]),
      records: {},
      awake: new Set(["fire", "earth", "water", "air"]),
      sources: [],
      catalyst: null,
      capacity: 1440, // Retained for save compatibility. Production has no storage upgrade.
      xp: 0,
      gold: 0,
      seed: seed >>> 0,
      recovery: {},
      rescued: false,
      trackedWorld: null,
      trackedSpark: null,
      worldDone: [],
      thirdUnlocked: false,
      worldJob: null,
      world: false,
      pendingStory: null,
    };
    for (const id of ids) s.stock[id] = [0, 0, 0, 0];
    for (const id of s.seen) {
      s.stock[id][0] = 4;
      s.records[id] = 0;
    }
    s.sources = [];
    return s;
  }
  function recipe(inputs) {
    if (!Array.isArray(inputs) || inputs.some((x) => !x)) return null;
    const key = inputs
      .map((x) => x.id)
      .sort()
      .join("|");
    return (
      C.recipes.find((r) => r.slice(0, -1).sort().join("|") === key) || null
    );
  }
  function firstPageComplete(s) {
    return C.elements.slice(0, 16).every((id) => s.seen.has(id));
  }
  function triplesUnlocked(s) {
    return firstPageComplete(s) || s.seen.has("life");
  }
  function quote(s, inputs, count = 1) {
    if (!integer(count) || count < 1 || count > 100)
      return { ok: false, reason: "Недопустимое количество" };
    if (
      !Array.isArray(inputs) ||
      ![2, 3].includes(inputs.length) ||
      inputs.some(
        (x) =>
          !x ||
          (!C.elements.includes(x.id) && x.id !== "life") ||
          (x.drought !== undefined && (!integer(x.drought) || x.drought > 7)) ||
          !validQ(x.q),
      )
    )
      return { ok: false, reason: "Выбери две или три карты" };
    if (inputs.length === 3 && !triplesUnlocked(s))
      return {
        ok: false,
        reason:
          "Заполни первые три листа Атласа. Тогда сможешь соединять три карты и создать Жизнь.",
      };
    const cost = {};
    for (const x of inputs) {
      const k = x.id + ":" + x.q;
      cost[k] = (cost[k] || 0) + count;
    }
    for (const [k, n] of Object.entries(cost)) {
      const [id, q] = k.split(":");
      if ((s.stock[id]?.[q] || 0) < n)
        return { ok: false, reason: "Не хватает свободных карт" };
    }
    const r = recipe(inputs),
      id = r?.at(-1),
      rule = C.rules[id];
    if (r) {
      if (Math.max(...inputs.map((x) => x.q)) < (C.recipeRanks[id] || 0))
        return {
          ok: false,
          reason:
            "Нужен ингредиент ранга " +
            ["I", "II", "III", "IV"][C.recipeRanks[id]],
        };
      for (const [x, q] of Object.entries(rule?.requires || {}))
        if (!inputs.some((i) => i.id === x && i.q >= q))
          return {
            ok: false,
            reason: `Нужна карта «${C.names[x]}» ${["I", "II", "III", "IV"][q]} ранга`,
          };
    }
    return {
      ok: true,
      id: id || null,
      q: Math.min(...inputs.map((x) => x.q - (rule?.requires?.[x.id] || 0))),
      count,
      cost,
    };
  }
  // A rank-I building order has a fixed price. Reserve the other bars first,
  // then choose the least expensive full stacks allowed by the formula.
  function planRecipe(s,id,count=1,reserve=null){
    if (!s.seen.has(id) || !integer(count) || count<1 || count>100)return null;
    const formula=C.recipes.find(r=>r.at(-1)===id);
    if(!formula)return null;
    const min=C.rules[id]?.requires||{},rank=C.recipeRanks[id]||0;
    const budget=(key,q)=>s.stock[key][q]-(q===0&&reserve?reserve.find(([k])=>k===key)?.[1]||0:0);
    const pick=(key,lo)=>s.stock[key].findIndex((n,i)=>i>=lo&&budget(key,i)>=count);
    const choices=formula.slice(0,-1).map(key=>({id:key,q:pick(key,min[key]||0)}));
    if(choices.some(c=>c.q<0))return null;
    if(!choices.some(c=>c.q>=rank)){
      const upgrade=choices.map(c=>({c,q:pick(c.id,rank)}))
        .filter(x=>x.q>=rank).sort((a,b)=>a.q-b.q || b.c.q-a.c.q)[0];
      if(!upgrade)return null;
      upgrade.c.q=upgrade.q;
    }
    const result=quote(s,choices,count);
    if(!result.ok||result.id!==id)return null;
    // World shortcuts shouldn't suggest higher ranks just because they exist.
    if(reserve&&(result.q!==0||choices.some(c=>c.q>Math.max(rank,min[c.id]||0))))return null;
    return choices;
  }
  function craft(s, inputs, count = 1) {
    const q = quote(s, inputs, count);
    if (!q.ok) return q;
    const first = q.id && !s.seen.has(q.id);
    for (const [k, n] of Object.entries(q.cost)) {
      const [id, r] = k.split(":");
      s.stock[id][r] -= n;
    }
    if (q.id) {
      s.stock[q.id][q.q] += count;
      s.seen.add(q.id);
      if(first && q.id==="gold")s.gold=Math.min(Number.MAX_SAFE_INTEGER,s.gold+20);
      s.records[q.id] = Math.max(s.records[q.id] ?? -1, q.q);
      if (first) s.xp += 12;
    }
    return { ...q, first: !!first };
  }
  function quoteOffer(s, offer) {
    if (
      !offer ||
      !integer(offer.gold) ||
      !Array.isArray(offer.cost) ||
      offer.cost.length < 1 ||
      offer.cost.length > 3
    )
      return { ok: false, reason: "Повреждён заказ" };
    const cost = {};
    for (const pair of offer.cost) {
      if (
        !Array.isArray(pair) ||
        !ids.includes(pair[0]) ||
        !integer(pair[1]) ||
        pair[1] < 1 ||
        pair[1] > 1000
      )
        return { ok: false, reason: "Повреждён заказ" };
      cost[pair[0]] = (cost[pair[0]] || 0) + pair[1];
    }
    if (!Object.entries(cost).every(([id, n]) => s.stock[id][0] >= n))
      return { ok: false, reason: "Недостаточно карт" };
    return { ok: true, cost, gold: offer.gold };
  }
  function deliverOffer(s, id) {
    const offer = s.offers?.find((x) => x.id === id),
      result = quoteOffer(s, offer);
    if (!s.seen.has("gold") || !result.ok)
      return { ok: false, reason: result.reason || "Золото ещё не открыто" };
    for (const [card, n] of Object.entries(result.cost)) s.stock[card][0] -= n;
    s.gold += result.gold;
    s.offers = s.offers.filter((x) => x.id !== id);
    return result;
  }
  const promotionLimit = 10000;
  function promotion(s, id, q, count = 1, apply = false) {
    if (
      !ids.includes(id) ||
      !validQ(q) ||
      q === 3 ||
      !integer(count) ||
      count < 1 ||
      count > promotionLimit
    )
      return {
        ok: false,
        max: 0,
        reason: "Нельзя повысить это количество карт",
      };
    const gate = ["hearth", "bridge", "tower"][q],
      earned = Object.values(s.records).some((r) => r >= q + 1),
      unitCards = [4, 5, 6][q],
      unitGold = s.seen.has("gold") ? [1, 4, 12][q] : 0,
      cards = unitCards * count,
      gold = unitGold * count,
      quote = { cards, gold, q: q + 1, count };
    if (!earned && !s.worldDone.includes(gate))
      return {
        ok: false,
        ...quote,
        max: 0,
        reason: "Сначала создай: " + C.world.find((x) => x.id === gate).name,
      };
    const max = Math.max(
      0,
      Math.min(
        promotionLimit,
        Math.floor(s.stock[id][q] / unitCards),
        unitGold ? Math.floor(s.gold / unitGold) : promotionLimit,
        Number.MAX_SAFE_INTEGER - s.stock[id][q + 1],
        Math.floor((Number.MAX_SAFE_INTEGER - s.xp) / 8),
      ),
    );
    if (count > max)
      return {
        ok: false,
        ...quote,
        max,
        reason:
          s.stock[id][q] < cards
            ? "Не хватает карт ранга " + ["I", "II", "III"][q]
            : s.gold < gold
              ? "Не хватает монет"
              : "Слишком большое количество карт",
      };
    if (apply) {
      s.stock[id][q] -= cards;
      s.gold -= gold;
      s.stock[id][q + 1] += count;
      s.records[id] = Math.max(s.records[id] ?? -1, q + 1);
      s.xp += 8 * count;
    }
    return { ok: true, ...quote, max };
  }
  function setRank(s, set) {
    return Math.min(...set.cards.map((id) => s.records[id] ?? -1));
  }
  function bonuses(s) {
    let speed = 0, rarity = 0;
    for (const set of C.sets) {
      const q = setRank(s, set);
      if (q >= 0) speed += 0.03;
      if (q >= 1) speed += 0.05;
      if (q >= 2) rarity += 0.02;
    }
    for (const site of C.world) {
      if (!s.worldDone.includes(site.id)) continue;
      const bonus = site.bonus || {},
        u = site.upgradeBonus || {},
        level = s.worldUpgrades?.[site.id] || 0;
      speed += (bonus.speed || 0) + (u.speed || 0) * level;
      rarity += (bonus.rarity || 0) + (u.rarity || 0) * level;
    }
    return { speed, rarity };
  }
  function helperScale(s, id) {
    const affinity = C.sets.some(
      (g) => g.cards.includes(id) && setRank(s, g) >= 3,
    );
    let scale = 1 + (affinity ? 0.25 : 0);
    for (const site of C.world)
      if (s.worldDone.includes(site.id))
        scale +=
          (site.bonus?.helper || 0) +
          (site.upgradeBonus?.helper || 0) * (s.worldUpgrades?.[site.id] || 0);
    return scale;
  }

  function bonusText(set, q) {
    if (q === 0) return "+3% скорости Кузни";
    if (q === 1) return "+5% скорости Кузни";
    if (q === 2) return "Шанс карты ранга Кузни выше на 2 из 100";
    return set.cards.every((id) => C.helpers[id])
      ? "Помощники набора сильнее на 25%"
      : "Каждый десятый выпуск карт набора даёт вдвое больше копий";
  }
  function helperBoost(s, id, q) {
    return C.helpers[id].speed * (1 + q * 0.15) * helperScale(s, id);
  }
  function helperDescription(s, id, q = 0) {
    const h = C.helpers[id];
    if (!h || !validQ(q)) return "";
    const cards = h.targets.map(key => C.names[key]).join(", ");
    const value = Math.round(helperBoost(s, id, q) * 100);
    return cards + " · скорость +" + value + "%" +
      (id === "phoenix" ? " · Лава → Огонь + Земля" : "");
  }
  // Keep the old API for legacy consumers. The only limit is numeric precision.
  function cap() {
    return Number.MAX_SAFE_INTEGER;
  }
  const coolingAt = 120;
  // Only ready, unclaimed copies slow this source. Nothing ever stops. Clamp
  // the multiplier so a large legacy balance cannot create a years-long timer.
  function cooling(source) {
    return Math.min(5, Math.max(1, (source.bank || 0) / coolingAt)) ** 3;
  }
  function hotCycle(s, source, speed) {
    const base = C.rules[source.id]?.cycle || 6;
    const h = C.helpers[s.catalyst?.id];
    const boost = h?.targets.includes(source.id)
      ? helperBoost(s, s.catalyst.id, s.catalyst.q)
      : 0;
    return (
      (base * [1, 1, 1.05, 1.1][source.q]) / (1 + speed + boost) /
      (1 + Math.min(9, s.veil?.cleared || 0) * 0.15)
    );
  }
  function cycle(s, source) {
    return hotCycle(s, source, bonuses(s).speed) * cooling(source);
  }
  const weights = [
    [1],
    [0.72, 0.28],
    [0.4, 0.25, 0.35],
    [0.2, 0.22, 0.25, 0.33],
  ];
  function random(s) {
    s.seed = ((s.seed ?? 12345) * 1664525 + 1013904223) >>> 0;
    return s.seed / 4294967296;
  }
  function outputWeights(q, rarity) {
    const w = weights[q].slice(),
      extra = q ? Math.min(0.7 - w[q], rarity) : 0;
    if (q) {
      for (let i = 0; i < q; i++) w[i] *= (1 - w[q] - extra) / (1 - w[q]);
      w[q] += extra;
    }
    return w;
  }
  function outputRank(s, w) {
    let v = random(s);
    for (let i = 0; i < w.length; i++) {
      v -= w[i];
      if (v < 0) return i;
    }
    return w.length - 1;
  }
  function produce(s, seconds) {
    if (!s.sources.length || !seconds) return 0;
    let made = 0;
    const {speed, rarity} = bonuses(s);
    const limit = cap();
    for (const source of s.sources) {
      if (source.bank >= limit) continue;
      // Express remaining time in full-heat cycles. Crossing a threshold,
      // including a double release, changes the price of the next cycle.
      let duration = cooling(source);
      let time = source.progress * duration + seconds / hotCycle(s, source, speed);
      if (time < duration) {
        source.progress = time / duration;
        continue;
      }
      // These values do not change between consecutive releases. Compute once
      // even when a six-hour offline interval yields thousands of copies.
      const distribution = outputWeights(source.q, rarity);
      const mastery = C.sets.some((g) => g.cards.includes(source.id) && setRank(s, g) >= 3);
      const outs = source.origins && source.id === "lava" && s.catalyst?.id === "phoenix"
        ? ["fire", "earth"] : [source.id];
      const extra = mastery ? [...outs, ...outs] : outs;
      source.cargo ??= {};
      while (time >= duration && source.bank < limit) {
        time -= duration;
        let q = outputRank(s, distribution);
        source.drought = q === source.q ? 0 : (source.drought || 0) + 1;
        if (source.drought >= 8) {
          q = source.q;
          source.drought = 0;
        }
        source.cycles = ((source.cycles || 0) + 1) % 10;
        for (const id of source.cycles === 0 ? extra : outs) {
          if (source.bank >= limit) break;
          const k = id + ":" + q;
          source.cargo[k] = (source.cargo[k] || 0) + 1;
          source.bank++;
          made++;
        }
        duration = cooling(source);
      }
      source.progress = source.bank >= limit ? 0 : time / duration;
    }
    return made;
  }
  function tick(s, seconds) {
    if (!Number.isFinite(seconds) || seconds < 0)
      throw Error("Invalid elapsed time");
    seconds = Math.min(seconds, 6 * 3600);
    const before = s.worldJob ? Math.min(seconds, s.worldJob.remaining) : seconds;
    const made = produce(s, before);
    advanceRecovery(s, seconds);
    advanceWorld(s, seconds);
    // Crossing a construction deadline while away earns the new bonus too.
    return made + produce(s, seconds - before);
  }
  function collect(s) {
    let n = 0;
    for (const source of s.sources) {
      if (source.cargo) {
        const cargo = Object.entries(source.cargo).reduce(
          (a, [k, v]) => a + v,
          0,
        );
        if (cargo < source.bank)
          s.stock[source.id][source.q] += source.bank - cargo;
        for (const [k, v] of Object.entries(source.cargo)) {
          const [id, q] = k.split(":");
          s.stock[id][q] += v;
        }
        source.cargo = {};
      } else s.stock[source.id][source.q] += source.bank;
      n += source.bank;
      source.bank = 0;
    }
    return n;
  }
  // Three cheapest spare copies pay for a permanent unlock. The chosen source is never spent.
  function awakening(s, id, q, slot, spark = false, apply = false) {
    if ((!C.elements.includes(id) && id !== "life") || !s.seen.has(id) || !validQ(q) ||
        !s.stock[id][q] || s.awake.has(id) || typeof spark !== "boolean")
      return {ok:false, reason:"Выбери спящую стихию из руки"};
    const spare = s.stock[id].slice(), cost = [];
    spare[q]--;
    for(let i=0;i<4;i++) for(let j=0;j<spare[i] && cost.length<3;j++) cost.push(i);
    const plan = {cost, missing:3-cost.length, spark};
    if(spark && (!integer(s.veil?.sparks) || s.veil.sparks<1))
      return {...plan, ok:false, reason:"За победу над стражем ты получишь искру"};
    if(!spark && plan.missing) return {...plan, ok:false, reason:"Нужны четыре копии одной карты"};
    if(!Number.isInteger(slot) || slot<0 || slot>2 || slot>s.sources.length || (slot===2&&!s.thirdUnlocked))
      return {...plan, ok:false, reason:"Выбери место в Кузне"};
    if(apply) {
      // All input and slot preconditions of replace are validated above.
      if(spark)s.veil.sparks--;
      else for(const i of cost)s.stock[id][i]--;
      s.awake.add(id);
      plan.collected=collect(s);
      replace(s,slot,id,q);
    }
    return {...plan, ok:true};
  }
  function replace(s, i, id, q) {
    if (
      !ids.includes(id) ||
      !validQ(q) ||
      !Number.isInteger(i) ||
      i < 0 ||
      i > 2 ||
      i > s.sources.length ||
      s.stock[id][q] < 1 ||
      !s.awake.has(id) ||
      (!C.elements.includes(id) && id !== "life")
    )
      return { ok: false };
    if (i === 2 && !s.thirdUnlocked) return { ok: false };
    const old = s.sources[i];
    if (old) s.stock[old.id][old.q]++;
    s.stock[id][q]--;
    s.sources[i] = { id, q, bank: 0, progress: 0 };
    return { ok: true, lost: old?.bank || 0 };
  }
  function equip(s, id, q) {
    if (!C.helpers[id] || !validQ(q) || s.stock[id][q] < 1) return false;
    if (s.catalyst && !s.virtualCatalyst)
      s.stock[s.catalyst.id][s.catalyst.q]++;
    s.virtualCatalyst = false;
    s.stock[id][q]--;
    s.catalyst = { id, q };
    return true;
  }
  function quoteWorld(s, id, sparkCard) {
    const i = C.world.findIndex((x) => x.id === id),
      site = C.world[i];
    if (
      !site ||
      s.worldJob ||
      s.worldDone.includes(id) ||
      (i > 0 && !s.worldDone.includes(C.world[i - 1].id))
    )
      return { ok: false, reason: "Место ещё недоступно" };
    let cost = site.cost;
    if (sparkCard !== undefined) {
      if (!integer(s.veil?.sparks) || s.veil.sparks < 1)
        return { ok: false, reason: "Нужна искра из Завесы" };
      if (!s.seen.has(sparkCard) || !cost.some(([key, n]) => key === sparkCard && n > 1))
        return { ok: false, reason: "Выбери открытую карту, которой нужно хотя бы две копии" };
      cost = cost.map(([key, n]) => [key, key === sparkCard ? Math.ceil(n / 2) : n]);
    }
    if (cost.some(([key, n]) => s.stock[key][0] < n))
      return { ok: false, reason: "Не хватает карт", cost };
    return { ok: true, site, cost };
  }
  // Pinning is a plan, never a reservation. The same spark can still be spent
  // elsewhere. A lost discount cannot turn into a silent full-price purchase.
  function trackWorld(s, id, sparkCard) {
    if (id == null) {
      s.trackedWorld = s.trackedSpark = null;
      return true;
    }
    if (!quoteWorld(s, id, sparkCard).cost) return false;
    s.trackedWorld = id;
    s.trackedSpark = sparkCard ?? null;
    return true;
  }
  function trackedWorld(s) {
    if (!s.trackedWorld) return null;
    const site = C.world.find(p => p.id === s.trackedWorld);
    if (!site) return null;
    const spark = s.trackedSpark ?? undefined;
    const quote = quoteWorld(s, site.id, spark);
    const cost = quote.cost || quoteWorld(s, site.id).cost;
    if (!cost) return null;
    const missingSpark = !!spark && !quote.cost;
    return {...site, cost, sparkCard: missingSpark ? undefined : spark, missingSpark};
  }
  function startWorld(s, id, sparkCard, fullPrice = false) {
    if (s.trackedWorld === id && s.trackedSpark && sparkCard === undefined && fullPrice !== true)
      return {ok:false, reason:"Подтверди полную цену без искры"};
    const quote = quoteWorld(s, id, sparkCard);
    if (!quote.ok) return quote;
    for (const [key, n] of quote.cost) s.stock[key][0] -= n;
    if (sparkCard !== undefined) s.veil.sparks--;
    s.worldJob = { id, remaining: quote.site.seconds };
    trackWorld(s);
    return { ok: true };
  }
  function quoteUpgrade(s, id) {
    const site = C.world.find((x) => x.id === id),
      level = s.worldUpgrades?.[id] || 0;
    if (!site || !s.worldDone.includes(id) || level >= 3)
      return { ok: false, reason: "Улучшение недоступно" };
    const cost = site.upgradeCost.map(([id, n]) => [id, n * 2 ** level]);
    return {
      ok: cost.every(([id, n]) => s.stock[id][0] >= n),
      cost,
      level,
      reason: "Не хватает карт I ранга",
    };
  }
  function upgradeWorld(s, id) {
    const z = quoteUpgrade(s, id);
    if (!z.ok) return z;
    for (const [card, n] of z.cost) s.stock[card][0] -= n;
    s.worldUpgrades ??= {};
    s.worldUpgrades[id] = z.level + 1;
    return { ...z, level: z.level + 1 };
  }
  function advanceWorld(s, seconds) {
    if (!s.worldJob) return;
    s.worldJob.remaining -= seconds;
    if (s.worldJob.remaining <= 0) {
      const id = s.worldJob.id;
      if (!s.worldDone.includes(id)) {
        s.worldDone.push(id);
        s.xp += 20;
        if (id === "hearth") {
          s.world = true;
        }
        if (id === "bridge") s.thirdUnlocked = true;
      }
      s.worldJob = null;
      s.pendingStory = id;
    }
  }
  function recoverMissing(s) {
    s.recovery ??= {};
    const events = [];
    for (const id of ["fire", "earth", "water", "air"]) {
      if (s.stock[id].some((n) => n > 0) || s.sources.some((x) => x.id === id))
        continue;
      if (!s.rescued) {
        s.stock[id][0]++;
        s.rescued = true;
        events.push({ id, kind: "rescued" });
      } else if (!s.recovery[id]) {
        s.recovery[id] = 20;
        events.push({ id, kind: "recovery-start" });
      }
    }
    return events;
  }
  function advanceRecovery(s, seconds) {
    for (const id of Object.keys(s.recovery || {})) {
      s.recovery[id] -= seconds;
      if (s.recovery[id] <= 0) {
        delete s.recovery[id];
        s.stock[id][0]++;
      }
    }
  }
  function serialize(s) {
    return JSON.stringify({
      format: "ashen-next/1",
      data: { ...s, seen: [...s.seen], awake: [...s.awake] },
    });
  }
  function load(input) {
    if (typeof input === "string" && input.length > 2 * 1024 * 1024)
      throw Error("Save too large");
    const v = typeof input === "string" ? JSON.parse(input) : input;
    if (v.format !== "ashen-next/1")
      throw Error("Unsupported next-engine save");
    const d = v.data,
      s = create();
    for (const id of ids) {
      const a = d.stock[id] || [0, 0, 0, 0];
      if (!Array.isArray(a) || a.length !== 4 || a.some((n) => !integer(n)))
        throw Error("Invalid stock " + id);
      s.stock[id] = a.slice();
    }
    for (const k of ["xp", "gold", "capacity", "seed"]) {
      if (!integer(d[k])) throw Error("Invalid " + k);
      s[k] = d[k];
    }
    if (
      !Array.isArray(d.seen) ||
      !Array.isArray(d.awake) ||
      [...d.seen, ...d.awake].some((id) => !ids.includes(id))
    )
      throw Error("Invalid known card");
    s.seen = new Set(d.seen);
    s.awake = new Set(d.awake.filter((id) => ids.includes(id)));
    s.records = {};
    for (const [id, q] of Object.entries(d.records || {})) {
      if (!ids.includes(id) || !validQ(q)) throw Error("Invalid record");
      s.records[id] = q;
    }
    s.sources = (d.sources || []).map((x) => {
      if (
        (!C.elements.includes(x.id) && x.id !== "life") ||
        (x.drought !== undefined && (!integer(x.drought) || x.drought > 7)) ||
        !validQ(x.q) ||
        !integer(x.bank) ||
        !Number.isFinite(x.progress) ||
        x.progress < 0 ||
        x.progress > 1
      )
        throw Error("Invalid source");
      for (const [k, n] of Object.entries(x.cargo || {})) {
        const [id, q] = k.split(":");
        if (!ids.includes(id) || !validQ(+q) || !integer(n))
          throw Error("Invalid cargo");
      }
      if (Object.values(x.cargo || {}).reduce((a, b) => a + b, 0) > x.bank)
        throw Error("Cargo exceeds bank");
      return JSON.parse(JSON.stringify(x));
    });
    if (s.sources.length > 3) throw Error("Too many sources");
    s.thirdUnlocked = !!d.thirdUnlocked || d.worldDone?.includes("bridge");
    if (d.catalyst) {
      if (!C.helpers[d.catalyst.id] || !validQ(d.catalyst.q))
        throw Error("Invalid catalyst");
      s.catalyst = { ...d.catalyst };
    }
    s.virtualCatalyst = d.virtualCatalyst === true && !!s.catalyst;
    if (
      d.migration &&
      d.migration.version === 7 &&
      Number.isSafeInteger(d.migration.at)
    )
      s.migration = {
        version: 7,
        at: d.migration.at,
        starterGifts: (d.migration.starterGifts || []).filter((id) =>
          ["fire", "earth", "water", "air"].includes(id),
        ),
        virtualCompanion: d.migration.virtualCompanion === true,
      };
    s.worldDone = Array.isArray(d.worldDone) ? d.worldDone.slice() : [];
    if (s.worldDone.some((id, i) => C.world[i]?.id !== id))
      throw Error("Invalid world progression");
    // Balances are restored separately. Validate the planned material without
    // requiring the player to still own the spark.
    const goal=C.world[s.worldDone.length];
    if (goal && !d.worldJob && goal.id===d.trackedWorld) {
      s.trackedWorld=goal.id;
      if (s.seen.has(d.trackedSpark) && goal.cost.some(([id,n])=>id===d.trackedSpark && n>1))
        s.trackedSpark=d.trackedSpark;
    }
    if (d.worldJob) {
      const site = C.world.find((x) => x.id === d.worldJob.id);
      if (
        !site ||
        s.worldDone.includes(site.id) ||
        (C.world.indexOf(site) > 0 &&
          !s.worldDone.includes(C.world[C.world.indexOf(site) - 1].id)) ||
        !Number.isFinite(d.worldJob.remaining) ||
        d.worldJob.remaining <= 0 ||
        d.worldJob.remaining > oldTimes.get(site.id)
      )
        throw Error("Invalid world job");
      // Earlier builds took longer. Keep their cards and elapsed progress.
      s.worldJob = { ...d.worldJob, remaining: Math.min(d.worldJob.remaining, site.seconds) };
    }
    s.rescued = !!d.rescued;
    s.recovery = {};
    for (const [id, n] of Object.entries(d.recovery || {})) {
      if (
        !["fire", "earth", "water", "air"].includes(id) ||
        !Number.isFinite(n) ||
        n <= 0 ||
        n > 20
      )
        throw Error("Invalid recovery");
      s.recovery[id] = n;
    }
    s.worldUpgrades = {};
    for (const [id, n] of Object.entries(d.worldUpgrades || {})) {
      if (
        !C.world.some((x) => x.id === id) ||
        !integer(n) ||
        n > 3 ||
        !s.worldDone.includes(id)
      )
        throw Error("Invalid world upgrade");
      s.worldUpgrades[id] = n;
    }
    if (d.economyVersion !== 2 && s.worldDone.includes("hearth"))
      s.capacity = Math.max(0, s.capacity - 60);
    s.economyVersion = 2;
    for (const source of s.sources) {
      if (
        source.cycles !== undefined &&
        (!integer(source.cycles) || source.cycles > 9)
      )
        throw Error("Invalid production counter");
    }
    s.world = s.worldDone.includes("hearth");
    s.pendingStory = d.pendingStory || null;
    if (s.pendingStory && !s.worldDone.includes(s.pendingStory))
      throw Error("Invalid pending story");
    return s;
  }
  return {
    content: C,
    create,
    recipe,
    quote,
    planRecipe,
    firstPageComplete,
    triplesUnlocked,
    craft,
    promotion,
    promotionLimit,
    quoteOffer,
    deliverOffer,
    cycle,
    coolingAt,
    cooling,
    cap,
    bonuses,
    helperDescription,
    setRank,
    bonusText,
    quoteUpgrade,
    upgradeWorld,
    weights,
    tick,
    collect,
    replace,
    awakening,
    equip,
    serialize,
    load,
    recoverMissing,
    quoteWorld,
    trackWorld,
    trackedWorld,
    startWorld,
  };
});
