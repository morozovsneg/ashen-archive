(function (root, factory) {
  const api = factory(typeof module==='object'&&module.exports?require('./content.js'):root.ArchiveContent);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Alchemy = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (CONTENT) {
  'use strict';
  const {LORE,SITES}=CONTENT;
  const RANKS = ['I', 'II', 'III', 'IV'];
  const MATERIALS = ['Камень', 'Бронза', 'Серебро', 'Золото'];
  const BASES = ['fire', 'earth', 'water', 'air'];
  const CARDS = {
    fire: { name: 'Огонь', gen: 'Огня', depth: 0, color: '#dc935c' },
    earth: { name: 'Земля', gen: 'Земли', depth: 0, color: '#a5ac75' },
    water: { name: 'Вода', gen: 'Воды', depth: 0, color: '#8eb8cf' },
    air: { name: 'Воздух', gen: 'Воздуха', depth: 0, color: '#c4bbd4' },
    lava: { name: 'Лава', gen: 'Лавы', depth: 1, color: '#e58a4c' },
    steam: { name: 'Пар', gen: 'Пара', depth: 1, color: '#d9d1bc' },
    energy: { name: 'Энергия', gen: 'Энергии', depth: 1, color: '#dfc16d' },
    clay: { name: 'Глина', gen: 'Глины', depth: 1, color: '#c69374' },
    dust: { name: 'Пыль', gen: 'Пыли', depth: 1, color: '#c6b58b' },
    mist: { name: 'Туман', gen: 'Тумана', depth: 1, color: '#96b4b6' },
    stone: { name: 'Камень', gen: 'Камня', depth: 2, color: '#b1b3a8' },
    metal: { name: 'Металл', gen: 'Металла', depth: 3, color: '#a4b5c2' },
    lightning: { name: 'Молния', gen: 'Молнии', depth: 4, color: '#d2b8f1' },
    brick: { name: 'Кирпич', gen: 'Кирпича', depth: 2, color: '#bc8265' },
    cloud: { name: 'Облако', gen: 'Облака', depth: 2, color: '#cad3dc' },
    moss: { name: 'Мох', gen: 'Мха', depth: 2, color: '#8ba66b' }
  };
  const RECIPES = [
    ['fire', 'earth', 'lava'], ['fire', 'water', 'steam'], ['fire', 'air', 'energy'],
    ['earth', 'water', 'clay'], ['earth', 'air', 'dust'], ['water', 'air', 'mist'],
    ['lava', 'water', 'stone'], ['stone', 'fire', 'metal'], ['metal', 'energy', 'lightning'],
    ['clay', 'fire', 'brick'], ['steam', 'air', 'cloud'], ['mist', 'earth', 'moss']
  ];
  const HINTS = {
    lava: 'Что рождается, когда огонь встречает землю?', steam: 'Нагрей воду.',
    energy: 'Дай огню воздух.', clay: 'Вода делает землю податливой.',
    dust: 'Что ветер поднимает с земли?', mist: 'Раствори воду в воздухе.',
    stone: 'Остуди расплавленный мир.', metal: 'Пламя освобождает то, что скрыто в камне.',
    lightning: 'Металл проводит энергию.', brick: 'Обожги то, что можно лепить.',
    cloud: 'Подними пар выше.', moss: 'Влажный туман оживляет землю.'
  };
  const COLLECTIONS = [
    { id: 'origins', name: 'Четыре стихии', cards: BASES, bonus: .10 },
    { id: 'unions', name: 'Первые сочетания', cards: ['lava', 'steam', 'energy', 'clay', 'dust', 'mist'], bonus: .15 },
    { id: 'changes', name: 'Преображения', cards: ['stone', 'metal', 'lightning', 'brick', 'cloud', 'moss'], bonus: .20 }
  ];
  const PROMOTION_FEE = [10, 60, 300];
  const PROMOTION_COPIES = [4, 6, 8];
  const ELEMENTS = Object.keys(CARDS);
  const CREATURES = ['golem','dragon','phoenix','sylph','leviathan','dryad','chimera','wisp'];
  const living = {
    life:['Жизнь','#b8cc91'],golem:['Голем','#a2b08a'],dragon:['Дракон','#cf9061'],
    phoenix:['Феникс','#e0af76'],sylph:['Сильф','#b6cddd'],leviathan:['Левиафан','#8cb5bc'],
    dryad:['Дриада','#9aba86'],chimera:['Химера','#c2afc7'],wisp:['Болотный фонарь','#b8d8ba']
  };
  for(const [id,[name,color]] of Object.entries(living))CARDS[id]={name,gen:name,depth:id==='life'?3:5,color,living:true};
  const LIVING_RECIPES = [
    ['water','moss','energy','life'],['life','clay','stone','golem'],['life','lava','air','dragon'],
    ['life','fire','dust','phoenix'],['life','air','cloud','sylph'],['life','water','mist','leviathan'],
    ['life','earth','moss','dryad'],['life','metal','lightning','chimera'],['life','energy','steam','wisp']
  ];
  RECIPES.push(...LIVING_RECIPES);
  Object.assign(HINTS,{
    life:'Влага питает тихий зелёный ковёр. Но чтобы он вздохнул, нужна искра без пламени.',
    golem:'Дай дыхание тому, что можно вылепить, и тому, что переживёт века.',
    dragon:'Кто подарит дыхание расплавленной горе и поднимет её над землёй?',
    phoenix:'Пусть живое встретит пламя и то, что остаётся после распада.',
    sylph:'Живое дыхание ищет дом, плывущий выше башен.',
    leviathan:'Оживи глубину, спрятанную за влажной завесой.',
    dryad:'Зелёный ковёр на почве ждёт собственного сердца.',
    chimera:'Живому телу нужны выкованный скелет и приручённая гроза.',
    wisp:'Жизнь, чистая сила и дыхание нагретой воды танцуют над болотом.'
  });
  const ALBUM_LEVELS = [
    [0,'Первая запись','Каждое новое открытие навсегда остаётся в архиве.'],
    [12,'Ровная рука','Пакетный крафт до 5 карт · ранг II.'],
    [60,'Своя мастерская','Продажа излишков и заказы для собственной фермы.'],
    [130,'Ритм мастерской','Ещё +10% скорости всех источников.'],
    [230,'Серебряное знание','Ранг III · пакетный крафт до 25 карт.'],
    [330,'Запас времени','Склад всех источников увеличен на 20%.'],
    [460,'Единый замысел','Возвышение сразу в нужный ранг за полную стоимость.'],
    [620,'Золотое знание','Ранг IV · пакетный крафт до 100 карт.'],
    [820,'Глубокий ритм','Ещё +15% скорости источников.'],
    [1060,'Живой архив','Пробуждение жизни и существ стоит на 25% меньше золота.'],
    [1340,'Вместительное хранилище','Склад всех источников увеличен ещё на 25%.'],
    [1660,'Хранитель наследия','Ещё +20% скорости источников.']
  ];
  const FAMILIES={fire:['fire','lava','energy','brick'],earth:['earth','clay','stone','metal'],water:['water','steam','mist','moss'],air:['air','dust','cloud','lightning']};
  const CREATURE_POWER={dragon:1,phoenix:1,leviathan:1,chimera:2};
  const ABILITIES={
    golem:{name:'Память горы',text:'Принесёт Камень ×8, Металл ×3 и Кирпич ×4 ранга I.'},
    dragon:{name:'Дыхание печи',text:'Принесёт Огонь ×12, Лаву ×6 и Энергию ×3 ранга I.'},
    phoenix:{name:'Из пепла',text:'Вернёт по одной копии компонентов последнего обычного крафта. Один возврат на опыт.'},
    sylph:{name:'Попутный ветер',text:'Сократит активное восстановление места на минуту.'},
    leviathan:{name:'Прилив',text:'Принесёт Воду ×12, Пар ×8 и Туман ×6 ранга I.'},
    dryad:{name:'Пробуждение рощи',text:'Следующее пробуждение потребует вдвое меньше золота.'},
    chimera:{name:'Двойной след',text:'Следующее обычное сочетание даст одну дополнительную карту.'},
    wisp:{name:'Свет среди строк',text:'Подскажет один ингредиент ещё не открытой формулы. Полный рецепт останется загадкой.'}
  };
  const BENEFITS={
    fire:'Огонь и его превращения производятся на 5% быстрее.',earth:'Земные материалы производятся на 5% быстрее.',water:'Водные материалы производятся на 5% быстрее.',air:'Воздушные материалы производятся на 5% быстрее.',
    lava:'Пробуждение огненных материалов стоит на 10% меньше золота.',steam:'Склад источников вмещает на 15% больше копий.',energy:'Перезарядка навыка спутника сокращена на минуту.',clay:'Для пробуждения достаточно двух копий вместо трёх: одна остаётся.',dust:'Продажа обычных копий приносит на 10% больше золота.',mist:'Пакет крафта увеличен ещё на 5 карт.',stone:'Склад источников вмещает на 25% больше копий.',metal:'Возвышение требует на 10% меньше золота.',lightning:'Перезарядка навыка спутника сокращена ещё на минуту.',brick:'Склад источников вмещает на 25% больше копий.',cloud:'Склад источников вмещает на 50% больше копий.',moss:'Любое пробуждение стоит на 10% меньше золота.',life:'Существа могут стать спутниками. Одного можно активировать и использовать его навык.'
  };
  const cardExists=id=>typeof id==='string'&&Object.prototype.hasOwnProperty.call(CARDS,id);
  const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  const RECIPE_RANK={energy:1,stone:1,cloud:1,brick:2,metal:2,moss:2,lightning:3};
  const clone = x => JSON.parse(JSON.stringify(x));
  const key = (id, q = 0) => `${id}:${q}`;
  const parseKey = k => {if(typeof k!=='string'||!/^([a-z]+):([0-3])$/.test(k))throw new GameError('Некорректный ключ карты.');const [id,q]=k.split(':');if(!cardExists(id))throw new GameError('Неизвестная карта.');return {id,q:Number(q)};};
  const validRank = q => Number.isInteger(q) && q >= 0 && q < 4;
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
  class GameError extends Error {}
  class Game {
    static fresh() {
      return { version: 7, archive:{cards:{}}, world:{completed:{},memories:[],job:null,tracked:null}, story:{seen:[]}, inventory: { 'fire:0': 4, 'earth:0': 4 }, known: ['fire:0', 'earth:0'],
        awakened: [...BASES], sources: [], gold: 0, stage: 0, time: 0, savedAt: Date.now(),
        stats: { crafted: 0, collected: 0, promoted: 0, awakened: 0, sold: 0, contracts: 0 },
        milestones: [], contracts: { date: '', offers: [], done: [] } };
    }
    constructor(raw) { this.data = raw ? Game.validate(raw) : Game.fresh(); this.syncJournal();this.data.experiments??=[];this.data.clues??={};this.data.abilityReadyAt??=0;this.data.buffs??={};this.syncCollection(); }
    static validate(raw) {
      if (!raw || ![4,5,6,7].includes(raw.version)) throw new GameError('Это не сохранение раннего доступа.');
      const d = clone(raw);d.version=7;d.legacyThirdSlot=d.legacyThirdSlot===true;
      d.archive=d.archive||{cards:{}};if(!plain(d.archive)||!plain(d.archive.cards)||Object.entries(d.archive.cards).some(([id,q])=>!cardExists(id)||!validRank(q)))throw new GameError('Повреждена коллекция.');
      d.world=d.world||{completed:{},memories:[],job:null,tracked:null};
      if(!plain(d.world)||!plain(d.world.completed)||!Array.isArray(d.world.memories))throw new GameError('Повреждена глава.');
      const routeValid=(site,route)=>SITES.find(s=>s.id===site)?.routes.some(r=>r.id===route);
      if(Object.entries(d.world.completed).some(([site,route])=>!routeValid(site,route))||d.world.memories.some(k=>{const parts=typeof k==='string'?k.split(':'):[];return parts.length!==2||!routeValid(parts[0],parts[1]);}))throw new GameError('Неизвестная история.');
      d.world.memories=[...new Set(d.world.memories)];
      if(d.world.job&&(!routeValid(d.world.job.site,d.world.job.route)||!Number.isFinite(d.world.job.endsAt)||d.world.job.endsAt<0))throw new GameError('Повреждено восстановление.');
      if(d.world.tracked&&!routeValid(d.world.tracked.site,d.world.tracked.route))d.world.tracked=null;
      d.story=d.story&&Array.isArray(d.story.seen)?{seen:d.story.seen.filter(x=>typeof x==='string').slice(-100)}:{seen:[]};
      if (!d.inventory || typeof d.inventory !== 'object' || Array.isArray(d.inventory)) throw new GameError('Повреждён инвентарь.');
      for (const [k, n] of Object.entries(d.inventory)) {
        const { id, q } = parseKey(k);
        if (!cardExists(id) || !validRank(q) || !Number.isSafeInteger(n) || n < 0 || n > 1e9) throw new GameError('Некорректная карта в сохранении.');
      }
      if (!Array.isArray(d.known) || d.known.some(k => { const c = parseKey(k); return !cardExists(c.id) || !validRank(c.q); })) throw new GameError('Повреждён альбом.');
      d.known = [...new Set([...d.known, ...Object.keys(d.inventory).filter(k => d.inventory[k] > 0)])];if(raw.version===4&&ELEMENTS.every(id=>d.known.some(k=>parseKey(k).id===id)))d.legacyThirdSlot=true;
      if (!Number.isSafeInteger(d.gold) || d.gold < 0 || d.gold > 1e12) throw new GameError('Некорректное золото.');
      if (!Number.isInteger(d.stage) || d.stage < 0 || d.stage > 3 || !Number.isFinite(d.savedAt)) throw new GameError('Повреждён прогресс.');
      if (!Array.isArray(d.awakened) || d.awakened.some(id => !cardExists(id))) throw new GameError('Повреждены пробуждения.');
      d.awakened = [...new Set([...BASES, ...d.awakened])];
      if (!Array.isArray(d.sources) || d.sources.length > 3) throw new GameError('Повреждены источники.');
      for (const s of d.sources) {
        if (!s) continue;
        if (!cardExists(s.id) || !validRank(s.q) || !Number.isFinite(s.p) || s.p < 0 || !Number.isInteger(s.count) || s.count < 0 || !Array.isArray(s.bank) || s.bank.length !== 4 || s.bank.some(n => !Number.isInteger(n) || n < 0 || n > 100000)) throw new GameError('Повреждён источник.');
        if (s.bank.reduce((a,b)=>a+b,0)>100000) throw new GameError('Переполнен источник.');
        for(const field of ['storedSeconds','rareSeconds'])if(s[field]!==undefined&&(!Number.isFinite(s[field])||s[field]<0||s[field]>1e12))throw new GameError('Повреждено время источника.');
        if(s.output===undefined)s.output=0;if(!validRank(s.output)||s.output>s.q)throw new GameError('Повреждён ранг производства.');
        if (!d.awakened.includes(s.id)) throw new GameError('Источник не пробуждён.');
      }
      if (!plain(d.stats) || Object.values(d.stats).some(n => !Number.isSafeInteger(n) || n < 0)) throw new GameError('Повреждена статистика.');
      d.stats = { ...Game.fresh().stats, ...d.stats };
      if (!Array.isArray(d.milestones)||d.milestones.some(x=>typeof x!=='string')) throw new GameError('Повреждены достижения.');
      if (!plain(d.contracts) || typeof d.contracts.date !== 'string' || !Array.isArray(d.contracts.offers) || !Array.isArray(d.contracts.done)) throw new GameError('Повреждены поручения.');
      for (const o of d.contracts.offers) if (!cardExists(o.id) || !validRank(o.q) || !Number.isInteger(o.amount) || o.amount < 1 || !Number.isInteger(o.reward) || o.reward < 0) throw new GameError('Повреждено поручение.');
      if (!Number.isFinite(d.time) || d.time < 0) throw new GameError('Некорректное время.');
      if(d.companion&&(!CREATURES.includes(d.companion.id)||!validRank(d.companion.q)))throw new GameError('Повреждён спутник.');
      if(d.companion?.fromArchive&&d.archive.cards[d.companion.id]!==d.companion.q)throw new GameError('Спутник отсутствует в коллекции.');
      for(const [id,q] of Object.entries(d.archive.cards))if(!d.known.includes(key(id,q)))d.known.push(key(id,q));
      if(d.abilityReadyAt!==undefined&&(!Number.isFinite(d.abilityReadyAt)||d.abilityReadyAt<0))throw new GameError('Повреждена перезарядка.');
      d.experiments=Array.isArray(d.experiments)?d.experiments.filter(e=>e&&Array.isArray(e.inputs)&&e.inputs.length>=2&&e.inputs.length<=3&&e.inputs.every(c=>cardExists(c.id)&&validRank(c.q))&&(!e.result||cardExists(e.result))).slice(-1000):[];
      if(d.lastCommonCraft&&(!Array.isArray(d.lastCommonCraft.inputs)||d.lastCommonCraft.inputs.length<2||d.lastCommonCraft.inputs.length>3||d.lastCommonCraft.inputs.some(c=>!cardExists(c.id)||c.q!==0)||!Number.isSafeInteger(d.lastCommonCraft.amount)||d.lastCommonCraft.amount<1||!Number.isSafeInteger(d.lastCommonCraft.stamp)))delete d.lastCommonCraft;
      if(d.lastCraft&&(!Array.isArray(d.lastCraft.inputs)||d.lastCraft.inputs.length<2||d.lastCraft.inputs.length>3||d.lastCraft.inputs.some(c=>!cardExists(c.id)||!validRank(c.q))||!Number.isSafeInteger(d.lastCraft.amount)||d.lastCraft.amount<1||!Number.isSafeInteger(d.lastCraft.stamp)))delete d.lastCraft;
      d.craftSerial=Number.isSafeInteger(d.craftSerial)&&d.craftSerial>=0?d.craftSerial:0;
      d.clues=Object.fromEntries(Object.entries(d.clues||{}).filter(([id,input])=>cardExists(id)&&cardExists(input)));
      if(d.contracts.done.some(i=>!Number.isInteger(i)||i<0||i>2))throw new GameError('Повреждены выполненные заказы.');
      d.buffs=Object.fromEntries(['barters','awakens','echo'].map(k=>[k,Math.max(0,Math.min(6,Number.isSafeInteger(d.buffs?.[k])?d.buffs[k]:0))]));
      if(raw.version<6){for(const [id,q] of Object.entries(d.archive.cards))d.inventory[key(id,q)]=(d.inventory[key(id,q)]||0)+1;}
      return d;
    }
    static fromLegacy(raw) {
      if ([4,5,6,7].includes(raw.version)) return new Game(raw);
      if (raw.version !== 2 || !raw.inventory || !Array.isArray(raw.album)) throw new GameError('Формат сохранения не поддерживается.');
      const d = Game.fresh(); d.inventory = clone(raw.inventory); d.known = [...raw.album]; d.gold = raw.gold || 0;
      d.stage = (new Set(raw.album.map(k => parseKey(k).id)).size >= 6) ? 3 : Math.min(2,raw.stage || 0);
      d.sources = (raw.sources || []).map(s => ({ id:s.id, q:s.q, p:s.elapsed || 0, count:s.count || 0, bank:[0,1,2,3].map(q => s.ready?.[q] || 0) }));
      d.awakened = [...new Set([...BASES, ...d.sources.map(s=>s.id)])];
      d.stats = { ...d.stats, crafted:raw.crafted || 0, collected:raw.collected || 0, sold:raw.sold || 0, promoted:raw.upgrades || 0, awakened:d.awakened.length-4 };
      d.savedAt = Number.isFinite(raw.saved_at) ? raw.saved_at*1000 : Date.now();
      return new Game(d);
    }
    qty(id,q=0) { return this.data.inventory[key(id,q)] || 0; }
    get discovered() { return new Set(this.data.known.map(k=>parseKey(k).id)); }
    has(id,q=0) { return this.data.known.includes(key(id,q)); }
    get bonus() { return COLLECTIONS.reduce((n,c)=>n+(c.cards.every(id=>this.isArchived(id))?c.bonus:0),0)+(this.level>=4?.10:0)+(this.level>=9?.15:0)+(this.level>=12?.20:0)+(this.data.world.completed.hearth?.05:0)+(this.data.world.completed.garden==='channels'?.08:0); }
    get firstPageComplete() { return ELEMENTS.every(id=>this.discovered.has(id)); }
    get xp() {return this.data.known.reduce((n,k)=>{const c=parseKey(k);return n+(BASES.includes(c.id)&&c.q===0?0:[12,25,60,160][c.q]);},0)+this.data.awakened.filter(id=>!BASES.includes(id)).length*18+Object.entries(this.data.archive.cards).reduce((n,[id,q])=>n+(BASES.includes(id)&&q===0?0:[8,20,45,100][q]),0)+Object.keys(this.data.world.completed).length*20;}
    get level() {const xp=this.xp;return ALBUM_LEVELS.filter(r=>xp>=r[0]).length;}
    get maxRank() { return this.level>=8?3:this.level>=5?2:this.level>=2?1:0; }
    get batchLimit() { return (this.level>=8?100:this.level>=5?25:this.level>=2?5:1)+(this.isArchived('mist')?5:0); }
    get offlineWindow() {return 21600;}
    get capacity() {return 100000;}
    sourceCapacity(s) {const output=s.output??0;const bonus=1+(this.level>=6?.2:0)+(this.level>=11?.25:0)+(this.isArchived('steam')?.15:0)+(this.isArchived('stone')?.25:0)+(this.isArchived('brick')?.25:0)+(this.isArchived('cloud')?.5:0)+(this.data.world.completed.garden==='roots'?.5:0);return Math.ceil([96,48,24,12][output]*bonus);}
    sourceCycle(s){return this.cycle(s.id,s.q,s.output??0);}
    setSourceOutput(index,q){const s=this.data.sources[index];if(!s||!validRank(q)||q>s.q)throw new GameError('Недоступный ранг производства.');if(s.output===q)return;s.output=q;s.p=0;}
    cardBenefit(id) {return BENEFITS[id]||(ABILITIES[id]?`${ABILITIES[id].name}: ${ABILITIES[id].text}`:'Новое открытие остаётся в альбоме.');}
    promotionFee(q) {return Math.ceil(PROMOTION_FEE[q]*(this.isArchived('metal')?.9:1));}
    awakeningCopies() {return this.isArchived('clay')?2:3;}
    get skillCooldown() {return 480-(this.isArchived('energy')?60:0)-(this.isArchived('lightning')?60:0)-(this.data.world.completed.garden==='ashes'?60:0);}
    get skillRemaining() {return Math.max(0,(this.data.abilityReadyAt||0)-this.data.time);}
    experimentKey(pair) {return pair.map(c=>key(c.id,c.q)).sort().join('|');}
    recordExperiment(pair,result=null) {const k=this.experimentKey(pair);this.data.experiments=this.data.experiments.filter(e=>e.key!==k);this.data.experiments.push({key:k,inputs:clone(pair),result});this.data.experiments=this.data.experiments.slice(-1000);}
    recipePower(id) {return CREATURE_POWER[id]||0;}
    get slots() {return this.data.legacyThirdSlot||this.data.world.completed.tower||ELEMENTS.every(id=>this.isArchived(id))?3:2;}
    sourceDescription(q) {return `Источник ${RANKS[q]} создаёт одну копию выбранного ранга I–${RANKS[q]}. Склад ограничен; заполненный источник ждёт сбора.`;}
    cycle(id,q=0,output=q) {const affinity=Object.entries(FAMILIES).some(([base,ids])=>this.isArchived(base)&&ids.includes(id))?1.05:1;return (28+CARDS[id].depth*10)*[1,3,9,27][output]/((1+q*.3)*(1+this.bonus)*affinity*(output>0&&this.data.world.completed.tower?1.1:1));}
    price(id,q=0) {const raw=(1+CARDS[id].depth)*[1,5,35,300][q];return Math.ceil(raw*(q===0&&this.isArchived('dust')?1.1:1));}
    get recoverable(){return this.data.sources.some(Boolean)||Object.entries(this.data.inventory).some(([k,n])=>n>0&&this.isAwake(parseKey(k).id));}
    requireRecovery(costs,output=null){if(this.data.sources.some(Boolean))return;const remain=Object.entries(this.data.inventory).some(([k,n])=>n-(costs[k]||0)>0&&this.isAwake(parseKey(k).id));if(!remain&&!(output&&this.isAwake(output)))throw new GameError('Оставь хотя бы одну карту для источника. Без неё ферма остановится.');}
    recoverBases(){if(this.recoverable||this.data.stage<1)throw new GameError('У фермы уже есть источник.');this.add('fire');this.add('earth');this.place(0,'fire');this.place(1,'earth');return 'Огонь и Земля возвращены в источники.';}
    recipeRank(id){return RECIPE_RANK[id]||0;}
    craftRank(pair){const result=this.result(pair.map(c=>c.id));return Math.max(this.recipeRank(result),Math.min(...pair.map(c=>c.q)));}
    awakeningCost(id) {return Math.ceil(Math.max(12,CARDS[id].depth*12)*(CARDS[id].living&&this.level>=10?.75:1)*(this.isArchived('moss')?.9:1)*(this.isArchived('lava')&&FAMILIES.fire.includes(id)?.9:1)*(this.data.buffs?.awakens>0?.5:1));}
    isAwake(id) { return this.data.awakened.includes(id); }
    add(id,amount=1,q=0) {
      if (!cardExists(id) || !validRank(q) || !Number.isSafeInteger(amount) || amount < 0) throw new GameError('Некорректная карта.');
      this.data.inventory[key(id,q)] = this.qty(id,q)+amount;
      if (amount && !this.has(id,q)) this.data.known.push(key(id,q));
      if(amount)this.syncCollection();
    }
    take(id,amount=1,q=0) {
      if (!Number.isSafeInteger(amount) || amount < 0 || this.qty(id,q) < amount) throw new GameError('Не хватает свободных копий.');
      this.data.inventory[key(id,q)] = this.qty(id,q)-amount;
    }
    result(...ids) {
      if(Array.isArray(ids[0]))ids=ids[0];
      return RECIPES.find(r=>r.length===ids.length+1 && r.slice(0,-1).slice().sort().join('|')===ids.slice().sort().join('|'))?.at(-1)||null;
    }
    maxCraft(pair) {
      if(![2,3].includes(pair.length)||pair.some(c=>!c))return 0;const result=this.result(pair.map(c=>c.id));if(!result)return 0;if(pair.reduce((n,c)=>n+c.q,0)<this.recipePower(result)||Math.max(...pair.map(c=>c.q))<this.recipeRank(result))return 0;
      if(pair.length===3&&!this.firstPageComplete)return 0;
      if(pair.some(c=>c.q>this.maxRank))return 0;
      const costs={};for(const c of pair)costs[key(c.id,c.q)]=(costs[key(c.id,c.q)]||0)+1;
      return Math.min(this.batchLimit,...Object.entries(costs).map(([k,n])=>Math.floor((this.data.inventory[k]||0)/n)));
    }
    craft(pair,amount=1) {
      if(![2,3].includes(pair.length))throw new GameError('Выбери две карты или три для живого сочетания.');
      if(pair.length===3&&!this.firstPageComplete)throw new GameError('Третья печать откроется после первой страницы альбома.');
      if(!Number.isInteger(amount)||amount<1||amount>this.batchLimit)throw new GameError(`Альбом разрешает до ${this.batchLimit} карт за раз.`);
      
      if(pair.some(c=>c.q>this.maxRank))throw new GameError('Этот ранг откроется на следующей ступени альбома.');
      const result=this.result(pair.map(c=>c.id));
      if(!result){this.recordExperiment(pair);throw new GameError('Сочетание записано в журнал опытов. Карты сохранены.');}
      if(Math.max(...pair.map(c=>c.q))<this.recipeRank(result))throw new GameError(`Для этого превращения нужен хотя бы один ингредиент ${RANKS[this.recipeRank(result)]}. Улучши его в Атласе.`);
      const power=this.recipePower(result);if(pair.reduce((n,c)=>n+c.q,0)<power)throw new GameError(`Этой жизни нужна более сильная основа: ${power===1?'один ингредиент II':'два ингредиента II или один III'}. Остальные могут быть I. Карты сохранены.`);
      if(this.maxCraft(pair)<amount)throw new GameError('Не хватает копий для этого сочетания.');
      if(this.data.stage===0&&(this.qty('fire')<2||this.qty('earth')<2))throw new GameError('Сначала верни стартовые карты.');
      const first=!this.discovered.has(result),q=this.craftRank(pair);const recoveryCosts={};for(const c of pair)recoveryCosts[key(c.id,c.q)]=(recoveryCosts[key(c.id,c.q)]||0)+amount;this.requireRecovery(recoveryCosts,result);
      for(const c of pair)this.take(c.id,amount,c.q);
      let bonus=0;if(q===0&&this.data.buffs?.echo>0){bonus=1;this.data.buffs.echo--;}this.add(result,amount+bonus,q);this.data.stats.crafted+=amount;this.data.lastCraft={inputs:clone(pair),amount,stamp:(this.data.craftSerial||0)+1};this.data.craftSerial=this.data.lastCraft.stamp;if(pair.every(c=>c.q===0))this.data.lastCommonCraft=clone(this.data.lastCraft);this.recordExperiment(pair,result);if(first)this.data.gold+=5;
      if(this.data.stage===0){this.data.stage=1;this.place(0,'fire');this.place(1,'earth');for(const s of this.data.sources)if(s)s.p=Math.max(0,this.sourceCycle(s)-6);}
      return {id:result,q,first,amount,notices:this.settle()};
    }
    place(index,id,q=0) {
      if (this.data.stage<1 || !Number.isInteger(index) || index<0 || index>=this.slots || !cardExists(id) || !validRank(q)) throw new GameError('Источник пока недоступен.');
      if (!this.isAwake(id)) throw new GameError('Сначала открой производство этого элемента в Атласе. Одна копия останется для источника.');
      if (this.qty(id,q)<1) throw new GameError('Нужна одна свободная карта.');
      this.take(id,1,q);
      const old=this.data.sources[index];
      if (old) { this.collectSource(old);this.add(old.id,1,old.q); }
      this.data.sources[index]={id,q,output:q,p:0,count:0,bank:[0,0,0,0]};
    }
    removeSource(index) {
      const s=this.data.sources[index];if (!s) throw new GameError('Здесь нет карты.');
      this.collectSource(s);this.add(s.id,1,s.q);this.data.sources[index]=null;
    }
    awakeningPlan(id){if(!cardExists(id))throw new GameError('Неизвестная карта.');const copies=this.awakeningCopies(),owned=[0,1,2,3].reduce((n,q)=>n+this.qty(id,q),0),spend=[0,0,0,0];let remaining=copies-1;for(let q=0;q<4;q++){const reserve=q===Math.max(...[0,1,2,3].filter(i=>this.qty(id,i)>0))?1:0;spend[q]=Math.min(remaining,Math.max(0,this.qty(id,q)-reserve));remaining-=spend[q];}return {copies,owned,spend,gold:this.awakeningCost(id),can:owned>=copies&&remaining===0&&this.data.gold>=this.awakeningCost(id)&&!this.isAwake(id)};}
    awaken(id) {if(!cardExists(id)||this.isAwake(id))throw new GameError('Источник уже открыт.');const p=this.awakeningPlan(id);if(!p.can)throw new GameError(`Нужны ${p.copies} копии любого ранга и ${p.gold} золота. Одна карта останется.`);p.spend.forEach((n,q)=>{if(n)this.take(id,n,q);});this.data.gold-=p.gold;if(this.data.buffs?.awakens>0)this.data.buffs.awakens--;this.data.awakened.push(id);this.data.stats.awakened++;return this.settle();}
    promotionPlan(id,target,amount=1) {
      if(!cardExists(id)||!Number.isInteger(target)||target<1||target>3||!Number.isSafeInteger(amount)||amount<1||amount>10000)throw new GameError('Некорректное возвышение.');
      const spend=[0,0,0,0],missing=[0,0,0,0],made=[0,0,0,0];made[target]=amount;let gold=0;
      const need=(q,n)=>{
        const owned=Math.min(n,Math.max(0,this.qty(id,q)-spend[q]));spend[q]+=owned;const deficit=n-owned;
        if(!deficit)return;
        if(q===0){missing[0]+=deficit;return;}
        made[q]+=deficit;gold+=deficit*this.promotionFee(q-1);need(q-1,deficit*PROMOTION_COPIES[q-1]);
      };
      gold=amount*this.promotionFee(target-1);need(target-1,amount*PROMOTION_COPIES[target-1]);
      return {spend,missing,made,gold,can:this.data.stage>=1&&!missing.some(Boolean)&&this.data.gold>=gold&&target<=this.maxRank};
    }
    promoteTo(id,target,amount=1) {
      if(this.data.stage<1)throw new GameError('Сначала сделай первое открытие.');
      if(this.level<7)throw new GameError('Возвышение за один шаг открывается на уровне альбома 7.');
      if(target>this.maxRank)throw new GameError(`Ранг ${RANKS[target]} ещё не открыт альбомом.`);
      const p=this.promotionPlan(id,target,amount);
      if(p.missing.some(Boolean))throw new GameError(`Не хватает ещё ${p.missing[0]} карт I или их эквивалента.`);
      if(this.data.gold<p.gold)throw new GameError(`Нужно ${p.gold} золота.`);
      p.spend.forEach((n,q)=>{if(n)this.take(id,n,q);});this.data.gold-=p.gold;this.add(id,amount,target);p.made.forEach((n,q)=>{if(n&&!this.has(id,q))this.data.known.push(key(id,q));});this.data.stats.promoted+=amount;
      return this.settle();
    }
    promote(id,q=0,amount=1) {
      if(this.data.stage<1)throw new GameError('Сначала сделай первое открытие.');
      if(!cardExists(id)||!validRank(q)||q===3||!Number.isInteger(amount)||amount<1)throw new GameError('Выбери исходный ранг I, II или III.');
      if(q+1>this.maxRank)throw new GameError(`Ранг ${RANKS[q+1]} откроется на уровне альбома ${q===0?2:q===1?5:8}.`);
      const count=PROMOTION_COPIES[q]*amount,cost=this.promotionFee(q)*amount;
      if(this.qty(id,q)<count)throw new GameError(`Нужны ${count} карт ранга ${RANKS[q]}.`);
      if(this.data.gold<cost)throw new GameError(`Нужно ${cost} золота.`);
      this.take(id,count,q);this.data.gold-=cost;this.add(id,amount,q+1);this.data.stats.promoted+=amount;return this.settle();
    }
    maxPromote(id,q) {return this.data.stage<1||q>=3||q+1>this.maxRank?0:Math.min(Math.floor(this.qty(id,q)/PROMOTION_COPIES[q]),Math.floor(this.data.gold/this.promotionFee(q)));}
    advance(seconds) {if(!Number.isFinite(seconds)||seconds<=0)return;seconds=Math.min(seconds,21600);this.data.time+=seconds;for(const s of this.data.sources){if(!s)continue;const used=Math.max(0,s.storedSeconds||0),free=Math.max(0,this.sourceCapacity(s)-s.bank.reduce((n,x)=>n+x,0));if(!free)continue;const duration=this.sourceCycle(s),work=Math.min(seconds,Math.max(0,this.offlineWindow-used)),elapsed=s.p+work,cycles=Math.min(free,Math.floor(elapsed/duration));s.p=cycles===free?0:elapsed%duration;s.storedSeconds=used+work;s.count+=cycles;s.bank[s.output??0]+=cycles;}}
    collectSource(s) { const n=s.bank.reduce((a,b)=>a+b,0);s.bank.forEach((v,q)=>{if(v)this.add(s.id,v,q);});s.bank=[0,0,0,0];s.storedSeconds=0;return n; }
    get pending() { return this.data.sources.reduce((n,s)=>n+(s?s.bank.reduce((a,b)=>a+b,0):0),0); }
    collect() {
      if (!this.pending) throw new GameError('Следующая копия ещё создаётся.');
      let amount=0;for(const s of this.data.sources)if(s)amount+=this.collectSource(s);
      this.data.stats.collected+=amount;let gifts=false;
      if (this.data.stage===1) {this.data.stage=2;this.add('water',4);this.add('air',4);gifts=true;}
      return {amount,gifts,notices:this.settle()};
    }
    sell(id,q=0,amount=1) {
      if(this.data.stage<2 || !cardExists(id) || !validRank(q) || !Number.isInteger(amount) || amount<1)throw new GameError('Продажа пока недоступна.');
      this.requireRecovery({[key(id,q)]:amount});this.take(id,amount,q);const gold=this.price(id,q)*amount;this.data.gold+=gold;this.data.stats.sold+=amount;return gold;
    }
    barterQuote(from,to,q=0,amount=1) {
      if(from===to||!this.isAwake(from)||!this.isAwake(to)||!this.discovered.has(from)||!this.discovered.has(to)||!validRank(q)||!Number.isSafeInteger(amount)||amount<1||amount>10000)throw new GameError('Выбери две разные открытые и пробуждённые карты.');
      return {cost:Math.ceil(this.price(to,q)*amount*(this.data.buffs?.barters>0?1:this.isArchived('dust')?1.25:1.35)/this.price(from,q)),amount};
    }
    barter(){throw new GameError('Обмен карт отключён: нужные копии создаются в собственных источниках.');}
    abilityDescription(id,q=0) {
      const mult=q+1,bundles={golem:{stone:8,metal:3,brick:4},dragon:{fire:12,lava:6,energy:3},leviathan:{water:12,steam:8,mist:6}};
      if(bundles[id])return ABILITIES[id].name+': '+Object.entries(bundles[id]).map(([id,n])=>`${CARDS[id].name} ×${n*mult} I`).join(', ')+'.';
      if(id==='sylph')return `Сократит активную работу места на ${60+q*30} секунд.`;
      if(id==='dryad')return `Следующие ${1+q} пробуждения: −50% золота.`;
      if(id==='chimera')return `Следующие ${1+q} обычных сочетания дадут по дополнительной карте.`;
      if(id==='phoenix')return `Вернёт до ${mult} копии каждого компонента последнего крафта I. Один возврат на опыт.`;
      return `Подсветит по одному ингредиенту в ${mult} неоткрытых формулах. Загадки останутся.`;
    }
    activateCompanion(id,q=0) {
      if(this.projectLocksCompanion())throw new GameError('Спутник занят восстановлением. Дождись готовности места.');
      const archived=this.archivedRank(id)===q;
      if(!CREATURES.includes(id)||!validRank(q)||(!archived&&this.qty(id,q)<1))throw new GameError('Нужна свободная карта существа или его запись в альбоме.');
      if(!archived)this.take(id,1,q);
      if(this.data.companion&&!this.data.companion.fromArchive)this.add(this.data.companion.id,1,this.data.companion.q);
      this.data.companion={id,q,fromArchive:archived};this.data.buffs={};
    }
    dismissCompanion(){if(this.projectLocksCompanion())throw new GameError('Спутник ещё занят восстановлением.');if(this.data.companion){if(!this.data.companion.fromArchive)this.add(this.data.companion.id,1,this.data.companion.q);this.data.companion=null;this.data.buffs={};}}
    useAbility() {
      const c=this.data.companion;if(!c)throw new GameError('Сначала выбери одного спутника.');
      if(this.skillRemaining>0)throw new GameError(`Навык восстановится через ${Math.ceil(this.skillRemaining)} сек.`);
      const mult=c.q+1,bundles={golem:{stone:8,metal:3,brick:4},dragon:{fire:12,lava:6,energy:3},leviathan:{water:12,steam:8,mist:6}};
      let text=ABILITIES[c.id].name;
      if(bundles[c.id]){for(const [id,n] of Object.entries(bundles[c.id]))this.add(id,n*mult);text+=': '+Object.entries(bundles[c.id]).map(([id,n])=>`${CARDS[id].name} ×${n*mult}`).join(', ');}
      else if(c.id==='sylph'){if(!this.data.world.job||this.projectRemaining<=0)throw new GameError('Сначала начни восстановление места.');this.data.world.job.endsAt=Math.max(this.data.time,this.data.world.job.endsAt-(60+c.q*30));text='Попутный ветер сократил ожидание.';}
      else if(c.id==='dryad'){this.data.buffs.awakens=1+c.q;text='Следующие пробуждения: −50% золота · '+(1+c.q);}
      else if(c.id==='chimera'){this.data.buffs.echo=1+c.q;text='Следующие обычные сочетания дадут дополнительную копию · '+(1+c.q);}
      else if(c.id==='phoenix'){
        const last=this.data.lastCommonCraft||this.data.lastCraft;if(!last||last.stamp===this.data.phoenixStamp||!Array.isArray(last.inputs)||last.inputs.some(i=>!cardExists(i.id)||i.q!==0))throw new GameError('Сначала создай карту из обычных компонентов. Один опыт можно вернуть только один раз.');
        const n=Math.min(mult,last.amount);for(const input of last.inputs)this.add(input.id,n);this.data.phoenixStamp=last.stamp;text=`Из пепла: возвращено по ${n} копии компонентов последнего опыта.`;
      }else if(c.id==='wisp'){
        const found=RECIPES.filter(r=>!this.discovered.has(r.at(-1))&&!this.data.clues[r.at(-1)]).slice(0,mult);if(!found.length)throw new GameError('Все доступные загадки уже подсвечены или раскрыты.');
        for(const r of found)this.data.clues[r.at(-1)]=r[0];text=`Подсвечены ингредиенты ${found.length} загадок. Они сохранены в альбоме.`;
      }
      this.data.abilityReadyAt=this.data.time+this.skillCooldown;return text;
    }
    archivedRank(id){const q=this.data.archive.cards[id];return Number.isInteger(q)?q:-1;}
    isArchived(id,min=0){return this.archivedRank(id)>=min;}
    get archiveCount(){return Object.keys(this.data.archive.cards).length;}
    syncCollection(){
      for(const k of this.data.known){const {id,q}=parseKey(k);if(this.archivedRank(id)<q)this.data.archive.cards[id]=q;}
      const c=this.data.companion;if(c?.fromArchive)c.q=this.archivedRank(c.id);
    }
    canArchive(){return false;}
    archiveCard(id,q=0){if(!this.has(id,q))throw new GameError('Сначала открой эту карту.');this.syncCollection();return this.settle();}
    siteRoute(siteId,routeId){const site=SITES.find(s=>s.id===siteId),route=site?.routes.find(r=>r.id===routeId);if(!route)throw new GameError('Неизвестный путь.');return {site,route};}
    projectQuote(siteId,routeId){
      const {site,route}=this.siteRoute(siteId,routeId),w=this.data.world;
      const missingCollection=[...site.collection,...(route.companion?[route.companion]:[])].filter(id=>!this.isArchived(id));
      const costs=Object.entries(route.cost).map(([k,n])=>({...parseKey(k),amount:n,owned:this.data.inventory[k]||0}));
      const replay=!!w.completed[siteId],chapterDone=!!w.completed.garden,seen=w.memories.includes(siteId+':'+routeId),companionOK=!route.companion||this.data.companion?.id===route.companion;
      const unlocked=this.data.stage>=2&&(!site.after||!!w.completed[site.after]);
      return {site,route,costs,missingCollection,companionOK,unlocked,replay,seen,seconds:replay?Math.ceil(route.seconds/2):route.seconds,can:unlocked&&!w.job&&!seen&&(!replay||chapterDone)&&!missingCollection.length&&companionOK&&costs.every(c=>c.owned>=c.amount)};
    }
    trackProject(site,route){this.siteRoute(site,route);this.data.world.tracked={site,route};}
    startProject(siteId,routeId){
      const p=this.projectQuote(siteId,routeId);
      if(this.data.world.job)throw new GameError('Одно восстановление уже идёт.');
      if(!p.unlocked)throw new GameError('Сначала восстанови предыдущее место.');
      if(p.seen)throw new GameError('Этот оттиск уже в летописи.');
      if(p.replay&&!this.data.world.completed.garden)throw new GameError('Другие версии прошлого откроются после финала главы.');
      if(p.missingCollection.length)throw new GameError('Открой отмеченные карты. Их свойства сохраняются автоматически.');
      if(!p.companionOK)throw new GameError('Активируй спутника выбранного подхода.');
      if(!p.costs.every(c=>c.owned>=c.amount))throw new GameError('Не хватает материалов. Отметь план и настрой источники.');
      this.requireRecovery(Object.fromEntries(p.costs.map(c=>[key(c.id,c.q),c.amount])));for(const c of p.costs)this.take(c.id,c.amount,c.q);
      this.data.world.job={site:siteId,route:routeId,endsAt:this.data.time+p.seconds,replay:p.replay};this.trackProject(siteId,routeId);
    }
    get projectRemaining(){return this.data.world.job?Math.max(0,this.data.world.job.endsAt-this.data.time):0;}
    projectLocksCompanion(){const j=this.data.world.job;return !!(j&&this.projectRemaining>0&&this.siteRoute(j.site,j.route).route.companion);}
    claimProject(){
      const j=this.data.world.job;if(!j)throw new GameError('Нет готового восстановления.');if(this.projectRemaining>0)throw new GameError('Работа ещё идёт.');
      const {site,route}=this.siteRoute(j.site,j.route),first=!this.data.world.completed[j.site];
      if(!this.data.world.memories.includes(j.site+':'+j.route))this.data.world.memories.push(j.site+':'+j.route);
      if(first){this.data.world.completed[j.site]=j.route;this.data.gold+={hearth:20,bridge:40,tower:60,garden:100}[j.site];}
      this.data.world.job=null;if(this.data.world.tracked?.site===j.site&&this.data.world.tracked?.route===j.route)this.data.world.tracked=null;const notices=this.settle();
      return {site:site.id,route:route.id,first,notices};
    }
    get chapterComplete(){return !!this.data.world.completed.garden;}
    debug(command,id='fire') {
      if(command==='page-one') {for(const c of ELEMENTS)if(!this.discovered.has(c))this.add(c,3);this.data.stage=3;}
      else if(command==='rank-four'){if(!cardExists(id))throw new GameError('Неизвестная карта.');for(let q=0;q<4;q++)this.add(id,1,q);}
      else if(command==='supplies'){this.data.gold+=10000;for(const c of this.discovered)this.add(c,100);}
      else if(command==='album-max'){for(const c of Object.keys(CARDS))for(let q=0;q<4;q++)this.add(c,1,q);this.data.stage=3;}
      else if(command==='archive-page'){for(const c of ELEMENTS){if(this.qty(c)<1)this.add(c,1);if(!this.isArchived(c))this.archiveCard(c);}this.data.stage=3;}
      else if(command==='collection-max'){for(const c of Object.keys(CARDS)){this.add(c,1,3);if(!this.isArchived(c,3))this.archiveCard(c,3);}this.data.stage=3;}
      else if(command==='finish-project'){if(this.data.world.job)this.data.world.job.endsAt=this.data.time;}
      else if(command==='refresh-orders')this.data.contracts={date:'',offers:[],done:[]};
      else throw new GameError('Неизвестная команда.');
      return this.settle();
    }
    settle() {
      const notices=[];
      if(this.data.stage>=2 && this.discovered.size>=6)this.data.stage=3;
      const tests=[
        ['origins-bound',BASES.every(id=>this.isArchived(id)),10,'Четыре имени открыты'],
        ['spark',this.data.stats.crafted>0,8,'Первая искра'],
        ['six',this.discovered.size>=6,15,'Шесть элементов · мастерская растёт'],
        ['rank',this.data.stats.promoted>0,20,'Первое возвышение'],
        ['awake',this.data.stats.awakened>0,20,'Пробуждённый источник'],
        ['iron',this.discovered.has('metal'),30,'Секрет металла'],
        ['storm',this.discovered.has('lightning'),50,'Приручённая гроза'],
        ['archive',this.firstPageComplete,60,'Теперь мы открыли жизнь · третья печать и новый лист'],
        ['bestiary',CREATURES.every(id=>this.discovered.has(id)),120,'Бестиарий завершён']
      ];
      for(const [id,condition,gold,title] of tests)if(condition&&!this.data.milestones.includes(id)){
        this.data.milestones.push(id);this.data.gold+=gold;notices.push({id,title,gold});
      }
      this.syncJournal();return notices;
    }
    questList(){return [
      {id:'spark',title:'Первая искра',text:'Выбери Огонь и Землю. Соедини их — это будет твоё первое открытие.',done:this.data.stats.crafted>0||this.discovered.has('lava')},
      {id:'copies',title:'Домашнее тепло',text:'Забери первые копии слева. Откроются Вода и Воздух.',done:this.data.stage>=2},
      {id:'first-record',title:'Первое имя в книге',text:'Коллекция сохраняет каждое открытие автоматически.',done:this.archiveCount>0},
      {id:'origins',title:'Четыре начала',text:'Открой Огонь, Землю, Воду и Воздух. Дубликаты останутся материалом.',done:BASES.every(id=>this.isArchived(id))},
      {id:'hearth',title:'Погасший очаг',text:'Атлас → История: восстанови очаг, получи +5% скорости.',done:!!this.data.world.completed.hearth},
      {id:'bridge',title:'Берег по ту сторону',text:'Открой Камень и Глину. Атлас → История: верни мост для автосбора.',done:!!this.data.world.completed.bridge},
      {id:'tower',title:'Небо, которого нет',text:'Открой Облако и Молнию. Верни башню для третьего источника.',done:!!this.data.world.completed.tower},
      {id:'page-one',title:'Полная первая страница',text:'Открой все 16 стихий — появятся жизнь и третья печать.',done:ELEMENTS.every(id=>this.isArchived(id))},
      {id:'life',title:'Дыхание между строк',text:HINTS.life+' Открой Жизнь сочетанием трёх карт.',done:this.isArchived('life')},
      {id:'ally',title:'Тот, кто помнит',text:'Открой существо и выбери его спутником. Записанная карта тоже даёт активный навык.',done:!!this.data.companion?.fromArchive},
      {id:'garden',title:'Сад без имени',text:'Выбери Дриаду, Голема или Феникса. Твой подход изменит восстановленный сад.',done:this.chapterComplete},
      {id:'memories',title:'Иные версии прошлого',text:'Перечитай места другими способами. Собери все 9 оттисков памяти, не стирая первый выбор.',done:this.data.world.memories.length>=9},
      {id:'legacy',title:'Золотая летопись',text:'Получи все 25 типов карт ранга IV. Коллекция обновляется автоматически.',done:Object.keys(CARDS).every(id=>this.isArchived(id,3))}
    ];}
    syncJournal() {
      const tasks=this.questList(),valid=new Set(tasks.map(t=>t.id));
      let j=this.data.journal;
      if(!j||!Array.isArray(j.completed))j={completed:[],last:null};
      const previous=new Set(j.completed.filter(id=>valid.has(id))),completed=[];
      for(const t of tasks){if(t.done||previous.has(t.id))completed.push(t.id);else break;}
      j.completed=completed;j.last=completed.at(-1)||null;
      this.data.journal=j;
      return {previous:tasks.find(t=>t.id===j.last)||null,current:tasks.find(t=>!j.completed.includes(t.id))||null};
    }
    goal() {const q=this.syncJournal().current;return q?{...q,current:0,total:1}:{title:'Архив сохранён',text:'Все страницы и золотые версии собраны.',current:1,total:1};}
    contracts(now=Date.now()) {
      if(typeof now!=='number')now=Date.now();
      const period=Math.floor(now/7200000),date=String(period);
      if(this.data.contracts.date!==date) {
        const available=Object.keys(CARDS).filter(id=>this.discovered.has(id)&&this.isAwake(id));
        const pool=available.length?available:BASES;
        let seed=period>>>0;const offers=[];
        for(let i=0;i<3;i++){
          seed=(Math.imul(seed,1664525)+1013904223)>>>0;
          const unused=pool.filter(id=>!offers.some(o=>o.id===id)),choices=unused.length?unused:pool;
          const id=choices[seed%choices.length],amount=6+i*4;
          offers.push({offerId:date+':'+i,period:date,id,q:0,amount,reward:Math.ceil(this.price(id)*amount*1.7)});
        }
        this.data.contracts={date,offers,done:[]};
      }
      return {...this.data.contracts,refreshAt:(period+1)*7200000};
    }
    deliver(index,now=Date.now(),expected=null) {
      if(this.level<3||this.data.stage<1||!Number.isInteger(index)||index<0||index>2)throw new GameError('Поручение недоступно.');
      const c=this.contracts(now),offer=c.offers[index];if(!offer||!expected||expected.period!==c.date||expected.offerId!==(offer.offerId||c.date+':'+index))throw new GameError('Заказ обновился. Проверь новые условия перед передачей.');
      if(c.done.includes(index))throw new GameError('Награда уже получена.');
      this.requireRecovery({[key(offer.id,offer.q)]:offer.amount});this.take(offer.id,offer.amount,offer.q);this.data.gold+=offer.reward;this.data.contracts.done.push(index);this.data.stats.contracts++;return offer.reward;
    }
    snapshot(now=Date.now()) {const d=clone(this.data);d.savedAt=now;return d;}
  }
  return {Game,GameError,CARDS,BASES,RECIPES,HINTS,COLLECTIONS,RANKS,MATERIALS,PROMOTION_FEE,PROMOTION_COPIES,ELEMENTS,CREATURES,ALBUM_LEVELS,ABILITIES,BENEFITS,LORE,SITES,CONTENT,key,parseKey,today,RECIPE_RANK};
});
