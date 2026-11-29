(() => {
  'use strict';
  const A = window.Alchemy;
  const { Game, CARDS, BASES, RECIPES, HINTS, COLLECTIONS, RANKS, PROMOTION_FEE, PROMOTION_COPIES, ELEMENTS, CREATURES, ALBUM_LEVELS, ABILITIES, BENEFITS, LORE, SITES, CONTENT, parseKey, key } = A;
  const SAVE = 'ash-archive.main.e1', LEGACY='ash-archive.early-access.v4', PREFS = 'ash-archive.preferences.v4';
  const localLauncher=/^(localhost|127\.0\.0\.1|192\.168\.[\d.]+|10\.[\d.]+|172\.(1[6-9]|2\d|3[01])\.[\d.]+)$/.test(location.hostname);
  const hostedSite=/^https?:$/.test(location.protocol)&&!localLauncher;
  const $ = s => document.querySelector(s);
  const defaults = { body:'Root', heading:'Archive', cardFont:'Engraved', mono:'JetBrains', master:.75, music:.22, sfx:.7, motion:!matchMedia('(prefers-reduced-motion: reduce)').matches, effects:'high', scale:1, testMode:false };
  let settings = {...defaults}, game, storageOK=true, startupMessage='';
  const store=new ArchiveSaveStore(SAVE);let simulatedAt=Date.now(),stateGeneration=0;
  try { const p=JSON.parse(localStorage.getItem(PREFS)||'{}');for(const k of Object.keys(defaults))if(typeof p[k]===typeof defaults[k])settings[k]=p[k]; } catch {}
  settings.body=['Root','Golos'].includes(settings.body)?settings.body:'Root';
  settings.heading=['Archive','Engraved','Russo','Unbounded'].includes(settings.heading)?settings.heading:'Archive';
  settings.cardFont=['Engraved','Archive'].includes(settings.cardFont)?settings.cardFont:'Engraved';
  settings.mono=['JetBrains','IBMPlex'].includes(settings.mono)?settings.mono:'JetBrains';
  settings.scale=[.85,1,1.15].includes(settings.scale)?settings.scale:1;
  for(const k of ['master','music','sfx'])settings[k]=Math.max(0,Math.min(1,settings[k]));
  try {
    const raw=localStorage.getItem(SAVE),parsed=raw?JSON.parse(raw):null;game=parsed?new Game(parsed):new Game();store.accept(parsed);
    if(!raw&&localStorage.getItem(LEGACY))startupMessage='Начата основная экспериментальная история. Сохранение 0.8 осталось отдельно; импорт доступен в настройках.';
    if(raw){const elapsed=Math.min(21600,Math.max(0,(Date.now()-game.data.savedAt)/1000));game.advance(elapsed);let auto=0;if(elapsed>90&&game.data.world.completed.bridge&&game.pending)auto=game.collect().amount;if(elapsed>90)startupMessage=auto?'Мост перенёс накопленное в запас: '+auto+' карт.':'Источники сохранили копии, пока тебя не было.';}
  } catch(e) {game=null;let restored=false;try{localStorage.setItem(SAVE+'.damaged.'+Date.now(),localStorage.getItem(SAVE)||'');for(const backup of store.backups()){try{game=Game.fromLegacy(backup.data);restored=true;break;}catch{}}store.accept(store.read());}catch{}if(!game)game=new Game();if(restored)game.advance(Math.min(21600,Math.max(0,(Date.now()-game.data.savedAt)/1000)));startupMessage=restored?'Загружена резервная копия. Повреждённая запись сохранена отдельно.':'Сохранение недоступно. Используй экспорт или восстановление в настройках.';}

  let craftQuantity=1,inspector=null,lastCardSound=0,questChanged=false,loreScheduled=false;
  let slots=[null,null,null],rank=0,last=null,modal=null,busy=false,speed=1,drag=null,hover=null,sliderScroll=0,scrollTarget=0,pendingTouch=null,connection=null;
  let cardSerial=0,feedbackTimer,toastTimer,tooltipTimer,lastTick=performance.now(),lastSave=performance.now(),lastStats=0,focusBeforeModal=null;
  const shell=$('#app'),rail=$('#card-rail'),shelf=$('#card-shelf'),modalRoot=$('#modal-root'),tooltip=$('#tooltip');
  const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pairOf = node => ({id:node.dataset.card,q:Number(node.dataset.rank)});
  const fmt = n => new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(n);
  const secs = n => n<60?`${Math.ceil(n)} сек.`:`${Math.floor(n/60)} мин.`;
  const ready = condition => condition?'ready':'missing';
  function syncTime(){const now=Date.now();const elapsed=Math.max(0,(now-simulatedAt)/1000);simulatedAt=now;if(elapsed)game.advance(Math.min(21600,elapsed)*speed);}
  function adoptRemote(raw){try{const next=new Game(raw);stateGeneration++;busy=false;cancelDrag();$(".ritual-region").classList.remove("is-forging");game=next;store.accept(raw);simulatedAt=raw.savedAt||Date.now();syncTime();slots=[null,null,null];last=null;if(modal){modal=null;inspector=null;modalRoot.innerHTML='';document.body.style.overflow='';}render();feedback('Прогресс обновлён из другой вкладки.');}catch{}}
  store.onRemote=adoptRemote;
  function save(sync=false){syncTime();const payload=game.snapshot(simulatedAt);const done=ok=>{storageOK=ok;$('#save-warning').hidden=ok;$('#save-status').textContent=ok?'Прогресс сохранён на устройстве':'Изменения из другой вкладки загружены';return ok;};const fail=()=>{storageOK=false;$('#save-warning').hidden=false;$('#save-status').textContent='Не удалось сохранить · сделай экспорт';return false;};try{if(sync)return done(store.writeSync(payload));return store.write(payload).then(done).catch(fail);}catch{return fail();}}
  function replaceGame(next){stateGeneration++;busy=false;cancelDrag();$(".ritual-region").classList.remove("is-forging");const old=game.snapshot();try{store.backup(old);}catch{storageOK=false;}const latest=store.newer();if(latest)store.accept(latest);game=next;simulatedAt=game.data.savedAt||Date.now();syncTime();slots=[null,null,null];last=null;rank=0;modal=null;inspector=null;modalRoot.innerHTML='';document.body.style.overflow='';save(true);render();}
  function savePrefs(){try{localStorage.setItem(PREFS,JSON.stringify(settings));}catch{}}
  function applyPrefs(){
    document.documentElement.style.setProperty('--body',`${settings.body}, sans-serif`);
    document.documentElement.style.setProperty('--heading',`${settings.heading}, Georgia, serif`);
    document.documentElement.style.setProperty('--card-font',`${settings.cardFont}, Georgia, serif`);
    document.documentElement.style.setProperty('--mono',settings.mono);
    document.documentElement.style.fontSize=`clamp(${15*settings.scale}px,${.86*settings.scale}vw,${28*settings.scale}px)`;
    document.body.classList.toggle('reduced-motion',!settings.motion);document.body.classList.toggle('low-effects',settings.effects==='low');
  }
  const audio={started:false,context:null,gain:null,buffers:new Map(),music:null,
    unlock(){
      if(this.started){this.context?.resume().catch(()=>{});return;}
      this.started=true;
      try{
        this.music=new Audio('assets/audio/forest.mp3');this.music.loop=true;this.music.preload='auto';this.update();this.music.play().catch(()=>{});
        const Context=window.AudioContext||window.webkitAudioContext;
        if(Context){this.context=new Context();this.gain=this.context.createGain();this.gain.connect(this.context.destination);this.context.resume().catch(()=>{});this.update();
          const names=['craft','discover','collect','quest',...[0,1,2,3].flatMap(q=>[`pick-${q}`,`drop-${q}`])];
          for(const name of names)fetch(`assets/audio/${name}.wav?v=0.7.5`).then(r=>r.arrayBuffer()).then(b=>this.context.decodeAudioData(b)).then(b=>this.buffers.set(name,b)).catch(()=>{});
        }
      }catch{}
    },
    update(){if(this.music)this.music.volume=settings.master*settings.music;if(this.gain)this.gain.gain.value=settings.master*settings.sfx;},
    play(name,q){
      const gesture=name==='pick'||name==='drop';if(gesture&&performance.now()-lastCardSound<150)return;if(gesture)lastCardSound=performance.now();
      this.unlock();const id=q===undefined?name:`${name}-${q}`;
      try{const buffer=this.buffers.get(id);if(buffer&&this.context&&this.gain){const s=this.context.createBufferSource();s.buffer=buffer;s.connect(this.gain);if(gesture){try{this.cardVoice?.stop();}catch{}this.cardVoice=s;}s.start();}
      else{const a=new Audio(`assets/audio/${id}.wav?v=0.7.5`);a.volume=settings.master*settings.sfx;a.play().catch(()=>{});}}catch{}
    }
  };
  function feedback(text,error=false){
    clearTimeout(feedbackTimer);const el=$('#feedback');el.textContent=text;el.classList.toggle('error',error);el.classList.add('visible');feedbackTimer=setTimeout(()=>el.classList.remove('visible'),error?2800:2000);
  }
  function modalMessage(text,error=false){const el=$('.modal-message');if(el){el.textContent=text;el.classList.toggle('error',error);}else feedback(text,error);}
  function milestones(notices=[]){
    if(!notices.length)return;if(notices.some(n=>n.id==='archive')){openModal('life-unlock');return;}clearTimeout(toastTimer);$('.milestone-toast')?.remove();
    const n=notices[notices.length-1],el=document.createElement('div');el.className='milestone-toast';el.setAttribute('role','status');el.textContent=`${n.title} · +${n.gold} золота`;document.body.append(el);toastTimer=setTimeout(()=>el.remove(),3000);
  }
  let levelToastTimer;
  function celebrateLevel(previous){
    clearTimeout(levelToastTimer);$('.level-celebration')?.remove();
    const el=document.createElement('aside');el.className='level-celebration';el.setAttribute('role','status');
    const gained=ALBUM_LEVELS.slice(previous,game.level).map((r,i)=>`<li><span>✧ ${previous+i+1}</span><b>${r[1]}</b><small>${r[2]}</small></li>`).join('');
    el.innerHTML=`<button class="text-button level-dismiss" aria-label="Скрыть повышение уровня">×</button><span class="section-eyebrow">Новый уровень атласа</span><strong>${game.level}</strong><ul>${gained}</ul><span class="level-impact">⚡ Производство +${Math.round(game.bonus*100)}% · ⧉ крафт ×${game.batchLimit}</span>`;
    el.querySelector('button').onclick=()=>el.remove();document.body.append(el);shell.classList.remove('level-impact-flash');void shell.offsetWidth;shell.classList.add('level-impact-flash');
    levelToastTimer=setTimeout(()=>{el.remove();shell.classList.remove('level-impact-flash');},6500);
  }
  function run(action,success){
    try{const remote=store.newer();if(remote){adoptRemote(remote);throw new Error('Прогресс обновился в другой вкладке. Повтори действие.');}syncTime();const oldLevel=game.level,oldQuest=game.data.journal?.last,result=action();game.syncJournal();if(game.data.journal.last!==oldQuest){questChanged=true;audio.play('quest');}save();if(game.level>oldLevel)celebrateLevel(oldLevel);if(success)feedback(typeof success==='function'?success(result):success);return {ok:true,result};}
    catch(e){save();if(modal)modalMessage(e.message,true);else{feedback(e.message,true);renderSlots();}return {ok:false};}
  }
  function card(id,q=0,options={}){
    const uid='title-'+(++cardSerial),origin=options.origin||'display';
    const draggable=options.draggable&&game.qty(id,q)>0||origin==='slot'||origin==='source'&&game.data.stage>=2;
    return `<div class="card-face rank-${q}${options.selected?' selected':''}" data-card="${id}" data-rank="${q}" data-origin="${origin}"${options.slot!==undefined?` data-slot="${options.slot}"`:''} data-draggable="${draggable?'1':'0'}" tabindex="${options.focusable===false?'-1':'0'}" role="button" aria-label="${esc(CARDS[id].name)}, ранг ${RANKS[q]}${options.count!==undefined?', в запасе '+options.count:''}">
      <div class="card-portrait"><img src="assets/art/${id}.webp" alt="" draggable="false" decoding="async"></div>
      <img class="card-frame" src="assets/frames/neutral.png" alt="" draggable="false" decoding="async">
      <svg class="card-lettering" viewBox="0 0 1000 1820" aria-hidden="true"><defs><path id="${uid}" d="M105 1535 Q500 1392 895 1535"/></defs><text class="card-name" style="font-size:${CARDS[id].name.length>13?65:CARDS[id].name.length>9?78:96}px"><textPath href="#${uid}" startOffset="50%" text-anchor="middle">${esc(CARDS[id].name.toUpperCase())}</textPath></text></svg>
      <span class="card-rank">${RANKS[q]}</span><div class="card-foil"></div><div class="card-rim"></div></div>`;
  }
  function titleBlock(title,subtitle){return `<header class="modal-header"><div><h2 class="modal-title">${title}</h2><p class="modal-subtitle">${subtitle}</p></div><button class="close-button" data-action="close-modal" aria-label="Закрыть">×</button></header>`;}
  function modalFrame(content,narrow=false){return `<div class="modal-backdrop"><section class="modal${narrow?' narrow':''}" role="dialog" aria-modal="true" tabindex="-1">${content}<p class="modal-message" role="status" aria-live="polite"></p></section></div>`;}
  function fitLayout(){
    const compact=matchMedia('(max-width:1100px), (max-height:759px)').matches;document.body.classList.toggle('compact-layout',compact);
    const board=$('.table-board'),ritual=$('.ritual-region'),source=$('.source-region');if(!board)return;
    document.documentElement.style.fontSize=Math.max(14,Math.min(22,innerWidth*.0086,innerHeight*.023))*settings.scale+'px';
    const hand=$('.inventory-region'),head=$('.shelf-heading');document.documentElement.style.setProperty('--fit-hand-width',Math.max(35,Math.min(175,(shelf.clientHeight-84)/1.82))+'px');
    const h=board.clientHeight,rs=ritual.clientWidth,n=game.firstPageComplete?3:2;
    document.documentElement.style.setProperty('--desk-ritual-width',Math.max(38,Math.min(180,(h-(innerHeight<=540?18:130))/1.82,(rs-40)/n-12))+'px');
    document.documentElement.style.setProperty('--desk-source-width',Math.max(40,Math.min(145,(h-100)/1.82,(source.clientWidth-24)/game.slots-12))+'px');
  }
  function setPane(pane){document.body.dataset.pane=pane;document.querySelectorAll('.mobile-nav [data-pane]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.pane===pane)));requestAnimationFrame(fitLayout);}
  function render(){
    hover=null;hideTooltip();
    const level=game.level,start=ALBUM_LEVELS[level-1][0],next=ALBUM_LEVELS[level]?.[0],progress=next?Math.max(0,Math.min(100,(game.xp-start)/(next-start)*100)):100;
    $('#album-level-label').textContent=`Атлас · уровень ${level}`;
    $('#album-xp-label').textContent=next?`${game.xp} / ${next} XP`:`${game.xp} XP · мастерство завершено`;
    $('#album-xp-fill').style.width=progress+'%';$('.album-progress-track').setAttribute('aria-valuenow',String(Math.round(progress)));
    $('#album-next-label').textContent=`В коллекции ${game.archiveCount}/25 · открыто ${game.discovered.size}`+(next?' · '+ALBUM_LEVELS[level][1]:'');
    $('#trade-button').hidden=true;$('#world-button').hidden=true;
    $('#gold-display').hidden=game.data.gold===0&&game.data.stage===0;$('#gold-display').textContent=fmt(game.data.gold);
    renderQuests();maybeLore();
    $('#first-lesson').hidden=game.data.stage>0;$('#source-heading').textContent=game.data.stage?'Источники копий':'Искусство открытия';
    $('#source-note').hidden=game.data.stage<1;$('#source-note').textContent=game.data.stage<2?'Забери первые копии. Дальше появятся новые стихии.':`${game.slots} места. Источник создаёт копии, пока его склад не заполнится.`;
    renderSources();renderSlots();renderShelf();renderDiscovery();renderCompanion();updateStats();requestAnimationFrame(fitLayout);
  }
  function renderQuests(){
    const q=game.syncJournal(),el=$('#quest-panel');
    el.innerHTML=`<span class="section-eyebrow">Задания летописца</span>${q.previous?`<div class="quest-done ${questChanged?'just-completed':''}"><span>✓</span><s>${esc(q.previous.title)}</s></div>`:''}${q.current?`<div class="quest-current"><span class="quest-current-mark">◇</span><div><small>Текущее задание</small><h3>${esc(q.current.title)}</h3><p>${esc(q.current.text)}</p></div></div>`:'<div class="quest-current"><div><h3>Летопись завершена</h3><p>Все открытия и золотые версии сохранены.</p></div></div>'}`;
    el.innerHTML+=projectHUD();questChanged=false;
  }
  function maybeLore(){
    if(!game.firstPageComplete||game.data.loreSeen||modal||loreScheduled)return;
    loreScheduled=true;requestAnimationFrame(()=>{loreScheduled=false;if(!modal&&game.firstPageComplete&&!game.data.loreSeen)openModal('life-unlock');});
  }
  function choiceTile(id,q,action,active=false,extra=''){
    return `<button class="workshop-choice ${active?'active':''}" data-action="${action}" data-card="${id}" ${extra} aria-label="${esc(CARDS[id].name)}, ${RANKS[q]}, в запасе ${game.qty(id,q)}"><span class="choice-thumb" aria-hidden="true">${card(id,q,{origin:'selector',focusable:false})}</span><span class="choice-copy"><b>${esc(CARDS[id].name)}</b><span class="quantity-white">×${fmt(game.qty(id,q))}</span></span></button>`;
  }
  function renderSources(){
    if(game.data.stage===0){$('#sources').innerHTML='';$('#collect-button').hidden=true;return;}
    $('#collect-button').hidden=false;
    $('#sources').innerHTML=Array.from({length:game.slots},(_,i)=>{
      const s=game.data.sources[i];return `<div class="source-well drop-zone" data-source="${i}">${s?card(s.id,s.q,{origin:'source',slot:i}):'<button class="source-empty" data-action="pick-source" data-source="'+i+'"><span>Поставь<br>пробуждённую карту</span></button>'}${s?`<div class="source-output" aria-label="Ранг выпуска">${Array.from({length:s.q+1},(_,q)=>`<button class="${q===(s.output??0)?'active':''}" data-action="source-output" data-source="${i}" data-rank="${q}" aria-label="Производить ранг ${RANKS[q]}">${RANKS[q]}</button>`).join('')}</div>`:''}<div class="source-track"><i></i></div><div class="source-timer" data-timer="${i}"></div><div class="source-ready" data-ready="${i}"></div></div>`;
    }).join('');
  }
  function renderSlots(){
    document.querySelectorAll('.ritual-slot').forEach((el,i)=>{el.hidden=i===2&&!game.firstPageComplete;el.innerHTML=slots[i]?card(slots[i].id,slots[i].q,{origin:'slot',slot:i,selected:true}):'<span class="empty-sigil">✦</span>';});
    $('.ritual-slots').classList.toggle('three-slots',game.firstPageComplete);
    $('#third-plus').hidden=!game.firstPageComplete;
    const chosen=slots.filter(Boolean),result=game.result(chosen.map(c=>c.id));
    $('#recipe-preview').textContent=chosen.length>=2?(result&&game.discovered.has(result)?CARDS[result].name:'Что родится из этого сочетания?'):(game.data.stage===0?'Выбери Огонь и Землю внизу':game.firstPageComplete?'Две карты для стихий · три для жизни.':'Выбери две карты из запаса');
    $('#craft-button').disabled=busy||chosen.length<2;
    if(result&&Math.max(...chosen.map(c=>c.q))<game.recipeRank(result))$('#recipe-preview').textContent='Нужен один ингредиент '+RANKS[game.recipeRank(result)]+' · улучшение в Атласе';
    const tried=game.data.experiments.find(e=>e.key===game.experimentKey(chosen));if(tried&&!tried.result)$('#recipe-preview').textContent='Уже пробовали — сочетание не сработало. Записано в журнал.';
    const n=Math.max(1,game.maxCraft(chosen));craftQuantity=Math.max(1,Math.min(craftQuantity,n));
    $('#batch-controls').hidden=game.data.stage<2||game.batchLimit===1;$('#craft-quantity').textContent=craftQuantity;$('#craft-limit').textContent=`из ${n}`;
    $('#craft-minus').disabled=craftQuantity<=1;$('#craft-plus').disabled=craftQuantity>=n;
    $('#craft-button').textContent=craftQuantity>1?`Соединить ×${craftQuantity}`:'Соединить';
  }
  function plannedNeed(id,q){const t=game.data.world.tracked;if(!t||game.data.world.job)return 0;const cost=game.siteRoute(t.site,t.route).route.cost[key(id,q)]||0;return Math.max(0,cost-game.qty(id,q));}
  function renderShelf(){
    const old=shelf.scrollLeft;
    const entries=Object.keys(CARDS).filter(id=>game.qty(id,rank)>0);
    rail.innerHTML=entries.length?entries.map(id=>`<div class="inventory-item ${plannedNeed(id,rank)>0?'needed-for-plan':''}">${card(id,rank,{origin:'hand',draggable:true,count:game.qty(id,rank),selected:slots.some(s=>s?.id===id&&s.q===rank)})}<div class="inventory-count">${plannedNeed(id,rank)>0?`<small class="plan-needed">Для плана ещё ${plannedNeed(id,rank)}</small>`:''}<span class="mobile-card-name">${CARDS[id].name}</span><span>×${fmt(game.qty(id,rank))}</span>${!game.isAwake(id)?`<button class="sleep-seal" data-action="open-awaken" data-card="${id}" data-rank="${rank}" title="Открыть производство: ${CARDS[id].name}" aria-label="Открыть производство: ${CARDS[id].name}"><span aria-hidden="true">☾</span> Источник</button>`:''}</div></div>`).join(''):
      `<div class="empty-inventory">${rank?'В этом ранге пока нет свободных копий. Переключись на I или забери добычу.':'Свободных копий пока нет. Источники создают новые.'}</div>`;
    $('#rank-filter').hidden=game.data.stage<3;
    $('#rank-filter').innerHTML=RANKS.map((r,q)=>`<button data-action="set-rank" data-rank="${q}" aria-pressed="${rank===q}" aria-label="Карты ранга ${r}">${r}</button>`).join('');
    $('#shelf-hint').textContent=matchMedia('(pointer: coarse)').matches?'Касайся для выбора · удерживай для переноса':'Возьми карту и перетащи в центр';
    shelf.scrollLeft=old;scrollTarget=Math.min(old,Math.max(0,shelf.scrollWidth-shelf.clientWidth));updateShelfPosition();
  }
  function updateShelfPosition(){const max=shelf.scrollWidth-shelf.clientWidth;$('#shelf-position').textContent=max>8?`${Math.round(shelf.scrollLeft/max*100)}% коллекции`:'Все свободные карты перед тобой';}
  function renderDiscovery(reveal=false){
    const el=$('#discovery-region');el.classList.toggle('new-discovery',reveal);
    if(!last){el.innerHTML='<span class="section-eyebrow">Ещё не написанная история</span><div class="undiscovered-seal" aria-hidden="true">✧</div><p class="discovery-empty">Каждое сочетание<br>оставляет след.</p>';return;}
    const awake=game.isAwake(last.id),q=last.q;
    el.innerHTML=`<span class="section-eyebrow">${last.first?'Новое открытие':'В твоём архиве'}</span>${card(last.id,q,{origin:'result',draggable:true})}<h2>${CARDS[last.id].name}</h2><p class="discovery-description">${game.cardBenefit(last.id)}</p><button class="button ${awake?'ghost':'primary'}" data-action="${awake?'choose-place':'open-awaken'}" data-card="${last.id}" data-rank="${q}">${awake?'Производить копии':'Открыть источник'}</button><button class="text-button" data-action="card-details" data-card="${last.id}" data-rank="${q}">⌁ История и улучшение ↗</button>${ABILITIES[last.id]?`<button class="button primary" data-action="companion-activate" data-card="${last.id}" data-rank="${q}" ${game.qty(last.id,q)>0?'':'disabled'}>${game.data.companion?.id===last.id?'Спутник выбран':'Выбрать спутником'}</button>`:''}`;
  }
  function renderCompanion(){
    const panel=$('#companion-panel');panel.hidden=true;panel.innerHTML='';
    const c=game.data.companion,b=$('#companion-skill');b.hidden=!c;if(c){b.dataset.card=c.id;b.textContent=CARDS[c.id].name+' · '+(game.skillRemaining>0?secs(game.skillRemaining):'Применить навык');b.disabled=game.skillRemaining>0;b.title=game.abilityDescription(c.id,c.q);}
  }

  function companionsHTML(){
    const c=game.data.companion,entries=CREATURES.flatMap(id=>RANKS.map((_,q)=>({id,q}))).filter(c=>game.qty(c.id,c.q)>0||game.archivedRank(c.id)===c.q);
    return titleBlock('Спутник','Один помощник из коллекции. Его навык запускается вручную; это не отдельный источник.')+`${c?`<div class="companion-current">${card(c.id,c.q,{focusable:false})}<div><h3>${CARDS[c.id].name} · ${RANKS[c.q]}</h3><p>${esc(game.abilityDescription(c.id,c.q))}</p><button class="button primary" data-action="companion-use" id="companion-modal-use" ${game.skillRemaining>0?'disabled':''}>${game.skillRemaining>0?'Навык · '+secs(game.skillRemaining):'Использовать навык'}</button><button class="button ghost" data-action="companion-dismiss">Убрать спутника</button></div></div>`:'<p class="notice">Выбери открытое существо. Пробуждение не требуется.</p>'}<div class="companion-picker">${entries.map(c=>`<article class="companion-option"><div class="companion-card">${card(c.id,c.q,{focusable:false})}</div><div><h3>${CARDS[c.id].name} · ${RANKS[c.q]}</h3><p>${esc(game.abilityDescription(c.id,c.q))}</p><button class="button" data-action="companion-activate" data-card="${c.id}" data-rank="${c.q}">Сделать спутником</button></div></article>`).join('')||'<p>Других свободных существ пока нет. Загадки ждут на втором листе.</p>'}</div>`;
  }
  function experimentsHTML(){
    const entries=game.data.experiments.slice(-50).reverse();
    return `<div class="experiment-list">${entries.map((e,i)=>`<article class="experiment ${e.result?'succeeded':'failed'}"><span class="experiment-status">${e.result?'✦':'—'}</span><div><p>${e.inputs.map(c=>`${CARDS[c.id].name} ${RANKS[c.q]}`).join(' + ')}</p><small>${e.result?'Получено: '+CARDS[e.result].name:'Сочетание не найдено · карты сохранены'}</small></div><button class="button ghost" data-action="repeat-experiment" data-index="${game.data.experiments.length-1-i}">На стол</button></article>`).join('')||'<p class="notice">Здесь сохраняются успешные и неудачные опыты. Повторять их по памяти не нужно.</p>'}</div>`;
  }
  function updateStats(){
    for(const selector of ['#companion-use','#companion-modal-use','#companion-skill']){const b=$(selector);if(b){b.disabled=game.skillRemaining>0;b.textContent=(selector==='#companion-skill'&&game.data.companion?CARDS[game.data.companion.id].name+' · ':'')+(game.skillRemaining>0?secs(game.skillRemaining):'Применить навык');}}
    const btn=$('#collect-button');btn.disabled=busy||game.pending===0;btn.textContent=game.pending?`Забрать ${game.pending} коп.`:'Копии создаются';$('#recover-button').hidden=game.recoverable||game.data.stage<1;
    document.querySelectorAll('[data-timer]').forEach(el=>{
      const i=Number(el.dataset.timer),s=game.data.sources[i],well=el.closest('.source-well');
      if(!s){el.textContent='';well.style.setProperty('--p',0);return;}
      const duration=game.sourceCycle(s),n=s.bank.reduce((a,b)=>a+b,0);well.style.setProperty('--p',s.p/duration);
      el.textContent=(s.storedSeconds||0)>=game.offlineWindow||n>=game.sourceCapacity(s)?(innerWidth<520?'Полон':'Забери накопленное'):innerWidth<520?secs(duration-s.p):`${secs(duration-s.p)} до копии`;
      const readyEl=well.querySelector('[data-ready]');readyEl.textContent=`${n}/${game.sourceCapacity(s)} на складе`;
    });
  }
  function tidySelection(){slots=slots.map(s=>s&&game.qty(s.id,s.q)>0?s:null);}
  async function craft(){
    if(busy)return;audio.unlock();const chosen=slots.filter(Boolean);const amount=craftQuantity;
    const out=run(()=>game.craft(chosen,amount));if(!out.ok)return;
    const generation=stateGeneration;busy=true;$('#craft-button').disabled=true;$('.ritual-region').classList.add('is-forging');audio.play('craft');
    await new Promise(r=>setTimeout(r,settings.motion?590:30));
    if(generation!==stateGeneration)return;tidySelection();last=out.result;busy=false;$('.ritual-region').classList.remove('is-forging');rank=last.q;render();renderDiscovery(true);audio.play(last.first?'discover':'drop',last.first?undefined:last.q);milestones(out.result.notices);
    if(last.first&&!modal)openModal('card-lore',{id:last.id,q:last.q});if(!last.first)feedback(`${CARDS[last.id].name} · +${amount}`);
  }
  function collect(){const out=run(()=>game.collect());if(!out.ok)return;audio.play('collect');render();milestones(out.result.notices);feedback(out.result.gifts?'Вода и Воздух открыты. Коллекция ускоряет источники.':`В запас добавлено ${out.result.amount} карт.`);}
  function openModal(type,args={}){
    if(type==='world'){type='album';args={...args,view:'world'};}if(type==='trade'){type='album';args={...args,view:'trade'};}
    if(drag)cancelDrag();hideTooltip();focusBeforeModal=document.activeElement;modal={type,...args};renderModal();document.body.style.overflow='hidden';
    requestAnimationFrame(()=>$('.modal .close-button')?.focus({preventScroll:true}));
  }
  function closeModal(){if(modal?.type==='life-unlock')game.data.loreSeen=true;if(modal?.type==='prologue'&&!game.data.story.seen.includes('prologue'))game.data.story.seen.push('prologue');if(['inspect','archive'].includes(modal?.type)&&modal.back){modal=modal.back;inspector=null;renderModal();return;}inspector=null;modal=null;modalRoot.innerHTML='';document.body.style.overflow='';focusBeforeModal?.isConnected&&focusBeforeModal.focus({preventScroll:true});save();maybeLore();}
  function albumHTML(){
    const view=modal.view||'cards',page=modal.page||1,level=game.level,start=ALBUM_LEVELS[level-1][0],next=ALBUM_LEVELS[level]?.[0],progress=next?(game.xp-start)/(next-start):1;
    const levels=ALBUM_LEVELS.map(([xp,title,desc],i)=>`<li class="mastery-step ${level>i?'unlocked':''} ${level===i+1?'current':''}"><span class="step-level">${i+1}</span><span class="step-gem">${level>i?'◆':'◇'}</span><div><h3>${title}</h3><p>${desc}</p></div><small>${xp} XP</small></li>`).join('');
    const side=`<aside class="album-mastery"><span class="section-eyebrow">Мастерство</span><div class="mastery-ring" style="--progress:${progress*100}%"><span>✧<b>${level}</b></span></div><p class="mastery-xp">${game.xp}${next?' / '+next:''} XP</p><div class="mastery-summary"><span title="Скорость источников">⚡ +${Math.round(game.bonus*100)}%</span><span title="Карт за одно сочетание">Крафт ×${game.batchLimit}</span><span title="Доступный ранг">◆ ${RANKS[game.maxRank]}</span></div><ol class="mastery-path" tabindex="0" aria-label="Уровни мастерства, можно прокручивать">${levels}</ol></aside>`;
    const nav=`<nav class="modal-tabs atlas-tabs" aria-label="Атлас"><button data-action="album-view" data-view="cards" class="${view==='cards'?'active':''}">⧉ Коллекция <small>${game.archiveCount}/25</small></button><button data-action="album-view" data-view="world" class="${view==='world'?'active':''}">⌁ История <small>${Object.keys(game.data.world.completed).length}/4</small></button><button data-action="album-view" data-view="trade" class="${view==='trade'?'active':''}">Дела</button></nav>`;
    const ids=page===1?ELEMENTS:['life',...CREATURES];
    const grid=ids.map(id=>{const found=game.discovered.has(id),q=Math.max(0,game.archivedRank(id));return `<div class="album-entry ${found?'recorded':'unrecorded'}">${found?card(id,q,{origin:'album'}):`<button class="card-back" data-action="hint" data-card="${id}" aria-label="Загадка неизвестной карты">✧</button>`}<span>${found?CARDS[id].name:'Неизвестно'}</span>${found?`<small class="album-state">${RANKS[q]} · <span class="quantity-white">×${game.qty(id,q)}</span>${!game.isAwake(id)?' · ☾':''}</small><button class="text-button" data-action="card-details" data-card="${id}" data-rank="${q}">${q<3?'↑ Улучшить':'✧ Подробнее'}</button>`:''}</div>`;}).join('');
    const pages=`<div class="album-pages"><button class="button ghost ${page===1?'active':''}" data-action="album-page" data-page="1">I · Стихии</button><button class="button ghost ${page===2?'active':''}" data-action="album-page" data-page="2" ${game.firstPageComplete?'':'disabled'}>II · ${game.firstPageComplete?'Жизнь':'♙ Не открыта'}</button></div>`;
    const collection=pages+(page===2&&CREATURES.some(id=>game.discovered.has(id))?`<button class="button companion-manage" data-action="companions">Спутник · ${game.data.companion?CARDS[game.data.companion.id].name:"выбрать помощника"}</button><p class="atlas-caption">Один спутник даёт навык. Нажимай его кнопку рядом со сбором; это необязательная помощь.</p>`:"")+`<p class="atlas-caption">✧ Каждое открытие остаётся в коллекции. Нажми карту: свойства, история и улучшение.</p><div class="album-grid ${page===2?'living-page':''}">${grid}</div><p class="album-hint" id="album-hint" role="status">Неизвестные карты хранят загадки рецептов.</p>`;
    return titleBlock('Атлас','Коллекция · история · дела')+`<div class="album-layout atlas-layout">${side}<div class="album-content">${nav}${view==='world'?worldHTML():view==='trade'?tradeHTML():collection}</div></div>`;
  }

  function inspectHTML(){
    const id=modal.id,q=modal.q||0;
    inspector={x:0,y:0,tx:0,ty:0,pointer:null,lastX:0,lastY:0};
    const r=RECIPES.find(r=>r.at(-1)===id),knownRanks=RANKS.map((n,i)=>game.has(id,i)?`<button class="button ghost" data-action="inspect-rank" data-rank="${i}" aria-pressed="${i===q}">${n}</button>`:'').join('');
    return titleBlock(CARDS[id].name,`Ранг ${RANKS[q]} · веди пальцем или мышью, чтобы рассмотреть обе стороны.`)+`<div class="inspect-layout"><div class="inspect-stage" tabindex="0" aria-label="Вращать карту. Стрелки влево и вправо также поворачивают её."><div class="inspect-rotor rank-${q}">${Array.from({length:9},(_,i)=>`<div class="card-lamina" style="--layer:${i-4}" aria-hidden="true"></div>`).join('')}<div class="inspect-front">${card(id,q,{origin:'inspection',focusable:false})}</div><div class="inspect-back scale-back rank-${q}" aria-label="Чешуйчатая рубашка ранга ${RANKS[q]}"><div class="scale-relief"></div><div class="scale-sheen"></div></div></div></div><aside class="inspect-copy"><span class="section-eyebrow">${CARDS[id].living?'Живая летопись':'Стихии мира'} · ${RANKS[q]}</span><h3>${CARDS[id].name}</h3><div class="inspect-ranks">${knownRanks}</div><p class="card-benefit">✧ ${esc(game.cardBenefit(id))}</p><div class="card-facts"><span title="Свободные копии">⧉<b class="quantity-white">${game.qty(id,q)}</b><small>в запасе</small></span><span title="Скорость производства">◷<b>${fmt(game.cycle(id,q))}с</b><small>за цикл</small></span><span title="Копии выбранного ранга за цикл">✦<b>1 × ${RANKS[q]}</b><small>выход</small></span></div>${promotionPanel(id,q)}${ABILITIES[id]?`<button class="button" data-action="companion-activate" data-card="${id}" data-rank="${q}">✧ Выбрать спутником</button>`:''}${!game.isAwake(id)?`<button class="button sleep-pill" data-action="card-awaken" data-card="${id}" data-rank="${q}">☾ Открыть источник · ${game.awakeningCopies()} коп. + ◇ ${game.awakeningCost(id)}</button>`:''}<details class="card-story" open><summary>⌁ История карты</summary><p class="card-lore">${esc(LORE[id]||'')}</p></details><details class="card-recipe"><summary>⚗ Формула</summary><p>${r?r.slice(0,-1).map(c=>CARDS[c].name).join(' + '):'Первичная стихия'}</p></details><div class="settings-actions"><button class="button ghost" data-action="inspect-turn" data-delta="-180" aria-label="Повернуть карту влево">↶</button><button class="button ghost" data-action="inspect-turn" data-delta="180" aria-label="Повернуть карту вправо">↷</button><button class="button ghost" data-action="atlas-trade">Дела</button></div></aside></div>`;
  }
  function promotionPanel(id,q){
    const target=modal.targetRank&&game.level>=7?Number(modal.targetRank):Math.min(3,q+1),direct=target!==q+1||!!modal.direct;
    if(q===3)return '<div class="promotion-panel"><b>Высший ранг IV</b><small>Такой источник может создавать I, II, III или IV на выбор.</small></div>';
    const amount=Math.max(1,Math.min(100,modal.promoteAmount||1)),p=game.promotionPlan(id,target,amount),fee=direct?p.gold:game.promotionFee(q)*amount,can=direct?p.can:game.maxPromote(id,q)>=amount;
    const req=direct?p.spend.map((n,i)=>({q:i,n:n+(p.missing[i]||0)})).filter(c=>c.n):[{q,n:PROMOTION_COPIES[q]*amount}];
    return `<section class="promotion-panel"><div class="promotion-heading"><b>${RANKS[q]} → ${RANKS[target]} · ${amount} коп.</b>${game.level>=7?`<div class="target-ranks">${[1,2,3].filter(i=>i>q).map(i=>`<button class="button ghost ${i===target?'active':''}" data-action="card-target" data-rank="${i}">${RANKS[i]}</button>`).join('')}</div>`:''}</div><div class="quantity-control promotion-quantity"><button class="button" data-action="promotion-quantity" data-delta="-1" aria-label="На одну копию меньше">−</button><output>${amount}</output><button class="button" data-action="promotion-quantity" data-delta="1" aria-label="На одну копию больше">+</button><button class="button ghost" data-action="promotion-max">Макс.</button></div><div class="cost-tokens">${req.map(c=>`<span class="cost-token ${ready(game.qty(id,c.q)>=c.n)}">${RANKS[c.q]} · <b class="quantity-white">${game.qty(id,c.q)}/${c.n} коп.</b></span>`).join('')}<span class="cost-token ${ready(game.data.gold>=fee)}">◇ <b class="gold-value">${fee}</b></span></div><p class="upgrade-result">Откроет производство ${RANKS[target]}; можно выбрать и младшие ранги.</p><button class="button primary" data-action="card-promote" data-target="${target}" data-direct="${direct?'1':'0'}" ${can?'':'disabled'}>${target>game.maxRank?'Нужен уровень '+({1:2,2:5,3:8}[target]):can?'Создать '+amount+' × '+RANKS[target]+' · ◇ '+fee:'Не хватает копий или золота'}</button><small>${game.qty(id,target)} коп. ${RANKS[target]} в запасе · исходный ранг останется выбранным</small></section>`;
  }

  function resourceToken(id,q,n,owned,action='world-card'){
    const found=game.discovered.has(id);return `<button class="resource-token ${ready(owned>=n)}" data-action="${action}" data-card="${id}" data-rank="${q}" title="${found?CARDS[id].name:'Неизвестный элемент'} ${RANKS[q]}">${found?`<img src="assets/art/${id}.webp" alt="">`:'<span class="unknown-token">?</span>'}<span>${found?CARDS[id].name:'???'} <small>${RANKS[q]}</small><b class="quantity-white">${owned}/${n}</b></span></button>`;
  }
  function projectHUD(){
    const j=game.data.world.job,t=game.data.world.tracked;if(!j&&!t)return '';
    const p=game.projectQuote((j||t).site,(j||t).route);
    return `<div class="project-hud compact-project"><span>${p.site.icon}</span><div><b>${p.site.name}</b>${j?`<small class="project-clock">${game.projectRemaining>0?secs(game.projectRemaining):'Готово'}</small>`:`<small>${p.costs.filter(c=>c.owned<c.amount).map(c=>`${CARDS[c.id].name} ×${c.amount-c.owned}`).join(' · ')||'Можно начать'}</small>`}</div><button class="button ${j?'project-hud-action':''}" data-action="${j&&game.projectRemaining<=0?'project-claim':'world-open'}">${j&&game.projectRemaining<=0?'✦ Забрать':'↗'}</button></div>`;
  }

  function worldHTML(){
    const w=game.data.world,site=SITES.find(s=>s.id===(modal.site||w.job?.site||w.tracked?.site))||SITES.find(s=>!w.completed[s.id])||SITES[3];modal.site=site.id;
    const route=site.routes.find(r=>r.id===(modal.route||w.job?.route||w.tracked?.route))||site.routes[0];modal.route=route.id;
    const rewards={hearth:['⚡ +5%','◇ 20'],bridge:['✦ Автосбор','◇ 40'],tower:['⧉ +1 источник','◇ 60'],garden:['✧ Навык мира','◇ 100']};
    const lane=(i,label)=>`<div class="story-lane"><div class="lane-heading"><b>${i?'✧ Путь открытия':'⌁ Путь созидания'}</b><small>${label}</small></div><div class="story-track">${SITES.map((s,n)=>{const r=s.routes[i],p=game.projectQuote(s.id,r.id),selected=s.id===site.id&&r.id===route.id,running=w.job?.site===s.id&&w.job.route===r.id;return `<button class="story-step ${p.seen?'claimed':''} ${selected?'selected':''} ${!p.unlocked?'locked':''}" data-action="story-select" data-site="${s.id}" data-route="${r.id}" aria-label="${s.name}, ${r.name}"><span class="story-level">${n+1}</span><span class="story-step-icon">${p.seen?'✓':s.icon}</span><b>${s.name}</b><span class="story-reward">${rewards[s.id][0]}</span><span class="gold-value">${rewards[s.id][1]}</span><small class="${p.can?'ready':''}">${p.seen?'Получено':running?'◷ Работа':!p.unlocked?'♙ Закрыто':p.can?'✦ Готово':'⧉ Нужны карты'}</small></button>`;}).join('')}</div></div>`;
    const p=game.projectQuote(site.id,route.id),running=w.job?.site===site.id&&w.job.route===route.id,missing=p.missingCollection;
    const routes=site.routes.length>2?`<div class="garden-routes">${site.routes.map(r=>`<button class="button ${route.id===r.id?'active':''}" data-action="story-select" data-site="${site.id}" data-route="${r.id}">${r.companion&&game.discovered.has(r.companion)?CARDS[r.companion].name:'◇ Особый путь'}</button>`).join('')}</div>`:'';
    const status=!p.unlocked?'♙ Сначала предыдущее место':p.seen?'✓ Оттиск уже получен':p.replay&&!game.chapterComplete?'♙ Другой путь после финала':missing.length?'Открой отмеченные карты':!p.companionOK?'Выбери спутника этого пути':w.job&&!running?'◷ Другая работа уже идёт':'';
    return `<div class="story-topline"><h3>Верни миру четыре места</h3><span>${w.memories.length}/9 оттисков</span></div><p class="atlas-caption">Выбери один из двух путей. Карты → восстановление → постоянная награда.</p><div class="story-pass">${lane(0,'Больше простых материалов')}${lane(1,'Другие формулы и старшие ранги')}</div>${routes}<section class="story-detail"><div class="story-detail-heading"><img src="assets/art/${site.art}.webp" alt=""><div><small>Этап ${SITES.indexOf(site)+1} / 4</small><h3>${route.name}</h3><div class="story-prize">${rewards[site.id].map(r=>`<span>${r}</span>`).join('')}<span>⌁ Оттиск</span></div></div><button class="text-button" data-action="site-lore" data-site="${site.id}">⌁ Лор</button></div>${route.perk?`<p class="route-perk">${route.perk}</p>`:''}<div class="story-price"><span>⧉ Цена</span><div class="resource-tokens">${p.costs.map(c=>resourceToken(c.id,c.q,c.amount,c.owned)).join('')}</div><span class="story-duration">◷ ${secs(p.seconds)}</span></div>${missing.length?`<div class="story-prereqs"><small>Открой: </small>${missing.map(id=>`<button class="text-button" data-action="world-card" data-card="${id}">${game.discovered.has(id)?CARDS[id].name:'◇ Загадка'}</button>`).join('')}</div>`:''}${route.companion?`<button class="button ghost" data-action="companions">✧ ${game.discovered.has(route.companion)?CARDS[route.companion].name:'Неизвестный спутник'} ${p.companionOK?'✓':'→ выбрать'}</button>`:''}<div class="story-actions">${running?`<span class="project-clock">${game.projectRemaining>0?secs(game.projectRemaining):'Готово'}</span><button class="button primary project-hud-action" data-action="${game.projectRemaining>0?'world-open':'project-claim'}" ${game.projectRemaining>0?'disabled':''}>${game.projectRemaining>0?'Восстановление…':'✦ Получить награду'}</button>`:`<span class="story-status">${status||'Материалы расходуются один раз'}</span><button class="button ghost" data-action="project-track" data-site="${site.id}" data-route="${route.id}">◇ В план</button><button class="button primary" data-action="project-start" data-site="${site.id}" data-route="${route.id}" ${p.can?'':'disabled'}>${p.seen?'✓ Получено':'✦ Восстановить'}</button>`}</div></section><details class="memory-shelf"><summary>⌁ Мои оттиски · ${w.memories.length}/9</summary><div class="world-memories">${w.memories.map(k=>{const [id,r]=k.split(':'),d=game.siteRoute(id,r);return `<button class="memory-token" data-action="memory-read" data-site="${id}" data-route="${r}">◆ ${d.route.memory}</button>`;}).join('')||'<p>Пока пусто</p>'}${w.memories.length===9?`<p>${CONTENT.EPILOGUE}</p>`:''}</div></details>`;
  }

  function memoryHTML(){const {site,route}=game.siteRoute(modal.site,modal.route);return titleBlock(route.memory,site.name+' · '+route.name)+`<div class="memory-scene ${modal.first===true?'reward-arrival':''}"><img src="assets/art/${site.art}.webp" alt="">${modal.first===true?`<div class="reward-banner"><b>✦ Место восстановлено</b><span>◇ ${{hearth:20,bridge:40,tower:60,garden:100}[site.id]}</span><span>${{hearth:'⚡ +5% скорости',bridge:'✦ Автосбор',tower:'⧉ Третий источник',garden:'✧ Свойство мира'}[site.id]}</span></div>`:''}<p class="lore-paragraph">${route.lore}</p><p class="route-perk">${modal.first===true?site.reward:'Оттиск сохранён в летописи. Награды и первое решение повторно не меняются.'}</p>${game.chapterComplete?'<p class="notice">Глава завершена. Теперь места можно перечитать другими способами и собрать остальные оттиски.</p>':''}<button class="button primary" data-action="world-open" data-site="${site.id}">Вернуться к миру</button></div>`;}
  function awakenHTML(){
    const id=modal.id,q=modal.q||0,p=game.awakeningPlan(id);
    return titleBlock('Открыть источник: '+CARDS[id].name,'Открытие карты даёт рецепт. Источник создаёт её копии со временем.')+`<div class="awakening-layout">${card(id,q)}<div class="awakening-copy"><h3>Из открытия — в производство</h3><div class="cost-tokens"><span class="cost-token ${ready(p.owned>=p.copies)}"><b class="quantity-white">${p.owned}/${p.copies} коп.</b> любого ранга</span><span class="cost-token ${ready(game.data.gold>=p.gold)}">◇ <b class="gold-value">${p.gold}</b></span></div><p class="atlas-caption">Расход: ${p.copies-1} коп. Самая старшая карта остаётся для установки.</p><button class="button primary" data-action="awaken" ${p.can?'':'disabled'}>${modal.target!==undefined?'Открыть и установить':'Открыть источник'}</button></div></div>`;
  }

  function contractsHTML(){
    const c=game.contracts();modal.contractPeriod=c.date;
    return `<p class="field-label">Новые поручения каждые 2 часа. До обновления: <b id="contract-countdown">${secs((c.refreshAt-Date.now())/1000)}</b>. Выполненные заказы не повторяются до обновления.</p><div class="contract-grid">${c.offers.map((o,i)=>{const done=c.done.includes(i),n=game.qty(o.id,o.q);return `<article class="contract"><img src="assets/art/${o.id}.webp" alt=""><h3>${CARDS[o.id].name} для каравана</h3><p>Передай <b class="quantity-white">${o.amount}</b> карт ранга ${RANKS[o.q]}. <span class="${ready(n>=o.amount)}">${n>=o.amount?'✓':'Не хватает'}</span> · у тебя <b class="quantity-white">${n}</b>.</p><span class="reward">+${o.reward} золота</span><button class="button ${done?'':'primary'}" data-action="deliver" data-index="${i}" data-period="${c.date}" data-offer="${o.offerId||c.date+':'+i}" ${!done&&n>=o.amount&&game.level>=3&&game.data.stage>=1?'':'disabled'}>${done?'Выполнено':game.level<3?'Уровень Атласа 3':'Передать карты'}</button></article>`;}).join('')}</div><p class="notice">Поручения создают спрос на копии. Выбирай источник под заказ или используй запас для открытия новых элементов.</p>`;
  }
  function tradeHTML(){
    const tab=modal.tab||'contracts';
    const sell=()=>{const id=modal.id&&game.discovered.has(modal.id)?modal.id:'fire',q=modal.q||0;modal.id=id;const n=game.qty(id,q),amount=modal.quantity||1;return `<div class="rank-tabs">${RANKS.map((r,i)=>`<button class="${i===q?'active':''}" data-action="exchange-rank" data-rank="${i}">${r}</button>`).join('')}</div><div class="sale-layout"><div class="workshop-picker">${Object.keys(CARDS).filter(c=>game.discovered.has(c)).map(c=>choiceTile(c,q,'exchange-pick',c===id)).join('')}</div><section><h3>${CARDS[id].name} · ${RANKS[q]}</h3><p class="gold-value">◇ ${game.price(id,q)} за копию</p><div class="quantity-control"><button class="button" data-action="trade-quantity" data-delta="-1">−</button><output class="quantity-white">${amount}</output><button class="button" data-action="trade-quantity" data-delta="1">+</button><button class="button ghost" data-action="trade-max">Все</button></div><p class="quantity-white">⧉ ${n} в запасе</p><button class="button primary" data-action="sell-selected" ${n>=amount?'':'disabled'}>Продать → ◇ ${game.price(id,q)*amount}</button></section></div>`;};
    return `<nav class="trade-subnav" aria-label="Заказы, продажа и опыты">${[['contracts','Заказы'],['sale','Продажа'],['experiments','Опыты']].map(([id,label])=>`<button class="button ghost ${tab===id?'active':''}" data-action="trade-tab" data-tab="${id}">${label}</button>`).join('')}</nav>`+(tab==='experiments'?experimentsHTML():tab==='sale'?sell():contractsHTML());
  }

  function settingsHTML(){
    const opts=(values,current)=>Object.entries(values).map(([v,label])=>`<option value="${v}" ${String(current)===v?'selected':''}>${label}</option>`).join('');
    return titleBlock('Настройки','Atlas E3 · свой источник, понятный прогресс и безопасные сохранения.')+`<div class="settings-grid"><section class="settings-section"><h3>Экран и движение</h3><p>Сейчас ${innerWidth} × ${innerHeight} · плотность ${fmt(devicePixelRatio)}×. Поддерживается 3840 × 2160 и выше.</p><button class="button" data-action="fullscreen">${document.fullscreenElement?'Вернуться в окно':'На весь экран'}</button><label class="setting-row">Масштаб интерфейса<select data-setting="scale">${opts({'0.85':'85%','1':'100%','1.15':'115%'},settings.scale)}</select></label><label class="setting-row">Плавные анимации<input type="checkbox" data-setting="motion" ${settings.motion?'checked':''}></label><label class="setting-row">Блики и отражения<select data-setting="effects">${opts({high:'Полные',low:'Упрощённые'},settings.effects)}</select></label><p class="subtle-note">Браузер сам использует разрешение экрана. F11 — штатный полный экран на компьютере. На телефоне можно играть без него.</p></section><section class="settings-section"><h3>Звук</h3>${[['master','Общая громкость'],['music','Музыка'],['sfx','Карты и интерфейс']].map(([k,label])=>`<label class="volume-label" for="volume-${k}">${label}<output id="out-${k}">${Math.round(settings[k]*100)}%</output></label><input id="volume-${k}" data-setting="${k}" type="range" min="0" max="100" value="${Math.round(settings[k]*100)}">`).join('')}<div class="sound-audition">${RANKS.map((r,q)=>`<button class="button ghost" data-action="preview-sound" data-rank="${q}">Звук ${r}</button>`).join('')}</div><p class="subtle-note">Cathedral in the forest · congusbongus · CC0</p></section><section class="settings-section"><h3>Типографика</h3><label class="setting-row">Интерфейс<select data-setting="body">${opts({Root:'PT Root UI',Golos:'Golos Text'},settings.body)}</select></label><label class="setting-row">Заголовки<select data-setting="heading">${opts({Archive:'Cormorant Garamond',Engraved:'Cormorant SC',Russo:'Russo One',Unbounded:'Unbounded'},settings.heading)}</select></label><label class="setting-row">Гравировка карт<select data-setting="cardFont">${opts({Engraved:'Cormorant SC',Archive:'Cormorant Garamond'},settings.cardFont)}</select></label><label class="setting-row">Цифры<select data-setting="mono">${opts({JetBrains:'JetBrains Mono',IBMPlex:'IBM Plex Mono'},settings.mono)}</select></label><p class="subtle-note">Названия рисуются по дуге на рамке. Картинки, рамки и текст — отдельные слои.</p></section><section class="settings-section"><h3>Твой архив</h3><p>Игра хранится в этом браузере. Сделай экспорт, чтобы перенести коллекцию на телефон или другой компьютер.</p><div class="settings-actions"><button class="button" data-action="export">Экспорт прогресса</button><button class="button" data-action="import">Импорт</button><button class="button ghost" data-action="legacy-import">Скопировать прогресс 0.8</button><button class="button ghost" data-action="new-game">Новая игра</button><button class="button ghost" data-action="restore-backup">Восстановить резервную копию</button></div><p class="notice"><b>Играть с телефона</b><br>${hostedSite?`Открой этот же адрес на телефоне:<br><a href="${esc(location.href.split('?')[0])}">${esc(location.href.split('?')[0])}</a>`:connection?.phoneUrls?.length?`Открой в браузере телефона в той же Wi-Fi сети:<br>${connection.phoneUrls.map(url=>`<a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a>`).join('<br>')}`:'Запусти START.cmd на компьютере. Здесь появится адрес для телефона в той же Wi-Fi сети.'}<br><small>Для переноса коллекции используй экспорт и импорт. Синхронизации между устройствами пока нет.</small></p><label class="setting-row">Режим тестировщика<input type="checkbox" data-setting="testMode" ${settings.testMode?'checked':''}></label>${settings.testMode?`<div class="test-controls">${[1,5,20].map(s=>`<button class="button" data-action="test-speed" data-speed="${s}">×${s}${speed===s?' · активно':''}</button>`).join('')}<button class="button" data-action="test-advance">+60 секунд</button></div><div class="debug-panel"><label class="field-label">Карта для команды<select id="debug-card">${Object.keys(CARDS).filter(id=>game.discovered.has(id)).map(id=>`<option value="${id}">${CARDS[id].name}</option>`).join('')}</select></label><div class="test-controls"><button class="button" data-action="debug" data-command="rank-four">Выдать карту IV</button><button class="button" data-action="debug" data-command="page-one">Открыть 16 стихий</button><button class="button" data-action="debug" data-command="supplies">+100 копий и 10 000 золота</button><button class="button" data-action="debug" data-command="album-max">Открыть все формулы</button><button class="button" data-action="debug" data-command="archive-page">Открыть 16 стихий</button><button class="button" data-action="debug" data-command="collection-max">Коллекция IV</button><button class="button" data-action="debug" data-command="finish-project">Завершить работу места</button><button class="button" data-action="debug" data-command="refresh-orders">Обновить поручения</button></div><small>Команды меняют текущее сохранение. Экспортируй его перед тестом.</small></div>`:''}<p class="subtle-note">Режим тестировщика ускоряет производство. Поручения обновляются каждые 2 часа по реальному времени.</p></section></div><div class="modal-footer"><span>${storageOK?'Настройки применяются сразу и сохраняются.':'Браузер ограничил сохранение. Используй экспорт.'}</span><button class="button primary" data-action="close-modal">Готово</button></div>`;
  }
  function helpHTML(){
    return titleBlock('Искусство алхимии','Открывать, сохранять, пробуждать. Затем строить собственную цепочку производства.')+`<div class="help-grid">${[
      ['Сочетай','На компьютере перетащи две карты в круг. На телефоне можно перетащить пальцем или выбрать их двумя касаниями. Кнопка «Соединить» тратит по одной копии; неудача сохраняет карты.'],
      ['Открывай производство','Новое открытие сразу даёт свойство. Для производства нужны копии любого ранга и золото. После открытия Глины достаточно двух копий: одна расходуется, одна остаётся. Четыре начальные стихии уже пробуждены.'],
      ['Возвышай','В досье карты атласа 4 карты I превращаются в II, 6 карт II — в III, 8 карт III — в IV. Альбом открывает ранги и возвышение за один шаг. Цена и недостающие копии видны перед сделкой. Это единственная система рангов.'],
      ['Используй спутника','Одна карта существа занимает отдельный активный слот. Используй её навык, когда нужны материалы, ускорение восстановления мира или помощь с формулой. Смена спутника не сбрасывает общую перезарядку.'],
      ['Выбирай источники','Места ограничены. Источник создаёт одну копию выбранного ранга: от I до своего ранга. Старшие копии дольше создаются, но заменяют целую цепочку возвышений. Открой источник нового элемента, чтобы не собирать его с нуля.'],
      ['Заполняй альбом','Разделы дают +10%, +15% и +20% скорости навсегда. Открой все 16 стихий или восстанови обсерваторию для третьего источника. Коллекция сохраняет открытия автоматически.'],
      ['Играй в своём темпе','У каждого источника ограниченный склад. Заполненный склад останавливает выпуск до сбора. Вместимость растёт с открытиями и мастерством. Поручения необязательны. Нет энергии, серий входа и наказаний за пропуск.']
    ].map(([h,p])=>`<section><h3>${h}</h3><p>${p}</p></section>`).join('')}</div><div class="modal-footer"><span>Колесо мыши или свайп — листать запас. Esc — закрыть окно или убрать выбор.</span><button class="button primary" data-action="close-modal">Вернуться к открытиям</button></div>`;
  }
  function pickSourceHTML(){
    const p=modal.pair;
    if(p)return titleBlock('Куда поставить карту?',`${CARDS[p.id].name} · ранг ${RANKS[p.q]}. Прежняя карта и готовые копии вернутся в запас.`)+`<div class="shop-grid">${Array.from({length:game.slots},(_,i)=>{const s=game.data.sources[i];return `<article class="shop-item"><h3>Источник ${i+1}</h3><p>${s?CARDS[s.id].name+' · '+RANKS[s.q]:'Свободен'}</p><button class="button primary" data-action="place-picked" data-source="${i}">Поставить сюда</button></article>`;}).join('')}</div>`;
    const entries=Object.keys(game.data.inventory).filter(k=>game.data.inventory[k]>0);
    return titleBlock('Выбери источник','Пробуждённые карты создают собственные копии. Спящие сначала потребуют пробуждения.')+`<div class="exchange-picker">${entries.map(k=>{const p=parseKey(k);return `<button class="choice-card" data-action="source-choice" data-card="${p.id}" data-rank="${p.q}"><img src="assets/art/${p.id}.webp" alt=""><span>${CARDS[p.id].name} · ${RANKS[p.q]}</span><small>×${game.qty(p.id,p.q)} · ${game.isAwake(p.id)?'пробуждён':'спит'}</small></button>`;}).join('')}</div>`;
  }
  function renderModal(){
    if(!modal)return;
    let content='',narrow=false;
    if(modal.type==='world')content=worldHTML();
    else if(modal.type==='backups'){narrow=true;content=titleBlock('Резервные копии','Восстановление заменит текущий прогресс; он тоже будет сохранён.')+`<div class="backup-list">${modal.backups.map((b,i)=>`<button class="button" data-action="backup-load" data-index="${i}">${new Date(b.date).toLocaleString('ru-RU')} · ${b.data.known?.length||0} открытых рангов</button>`).join('')}</div>`;}
    else if(modal.type==='story-start'){narrow=true;const site=SITES.find(s=>s.id===modal.site);content=titleBlock(site.name,'Глава I · '+(SITES.indexOf(site)+1))+`<div class="memory-scene"><img src="assets/art/${site.art}.webp" alt=""><p class="lore-paragraph">${site.intro}</p><button class="button primary" data-action="project-confirm" data-site="${site.id}" data-route="${modal.route}">✦ Начать восстановление</button></div>`;}
    else if(modal.type==='card-lore'){narrow=true;content=titleBlock(CARDS[modal.id].name,'Новое имя в атласе')+`<div class="discovery-lore">${card(modal.id,modal.q,{focusable:false})}<div><p class="lore-paragraph">${esc(LORE[modal.id])}</p><p class="card-benefit">✧ ${esc(game.cardBenefit(modal.id))}</p><button class="button primary" data-action="close-modal">Продолжить</button></div></div>`;}
    else if(modal.type==='site-lore'){narrow=true;const site=SITES.find(s=>s.id===modal.site);content=titleBlock(site.name,'Сохранено в атласе')+`<p class="lore-paragraph">${site.intro}</p><button class="button" data-action="world-open" data-site="${site.id}">Вернуться</button>`;}
    else if(modal.type==='memory'){content=memoryHTML();narrow=true;}
    else if(modal.type==='prologue'){narrow=true;content=titleBlock('Дом без адреса','Глава I · первая строка')+`<div class="life-announcement"><span>✧</span><p class="lore-paragraph">${CONTENT.PROLOGUE}</p><p>Начни с двух имён. Первое открытие будет твоим.</p><button class="button primary" data-action="close-modal">Открыть первую страницу</button></div>`;}
    else if(modal.type==='companions')content=companionsHTML();
    else if(modal.type==='album')content=albumHTML();
    else if(modal.type==='inspect')content=inspectHTML();
    else if(modal.type==='life-unlock'){narrow=true;content=titleBlock('Теперь мы открыли жизнь','Из ненаписанной главы Пепельного архива')+`<div class="life-announcement"><span>✧</span><p class="lore-paragraph">Шестнадцать имён легли на мёртвые страницы. И всё же этой ночью из-под переплёта донеслось дыхание — будто кто-то по ту сторону впервые узнал, что существует.</p><p class="lore-paragraph">На чистом листе проступили три следа. Архив больше не просит назвать мир. Он просит его разбудить.</p><p>${HINTS.life}</p><p class="notice">Открыты третья печать сочетания, третий источник и новый лист альбома.</p><button class="button primary" data-action="life-page">Открыть новый лист</button></div>`;}
    else if(modal.type==='trade')content=tradeHTML();
    else if(modal.type==='awaken'){content=awakenHTML();narrow=true;}
    else if(modal.type==='source'){content=pickSourceHTML();narrow=true;}
    else if(modal.type==='settings')content=settingsHTML();
    else if(modal.type==='help')content=helpHTML();
    else if(modal.type==='reset'){narrow=true;content=titleBlock('Новая история?','Текущий архив будет сохранён в резервную копию этого браузера. Для переноса лучше сначала сделать экспорт.')+`<div class="settings-actions"><button class="button" data-action="export">Экспортировать</button><button class="button primary" data-action="confirm-reset">Начать заново</button></div>`;}
    modalRoot.innerHTML=modalFrame(content,narrow);
    if(modal.type==='inspect')$('.modal').classList.add('inspector-modal');if(modal.type==='album'){$('.modal').classList.add('atlas-modal');if(innerWidth<=760){const path=$('.mastery-path'),step=$('.mastery-step.current');if(path&&step)path.scrollLeft=Math.max(0,step.offsetLeft-path.offsetLeft);}}
  }
  function hint(id){
    if(!game.discovered.has(id)){$('#album-hint').textContent=(HINTS[id]||'Одна из первичных стихий.')+(game.data.clues[id]?' Свет среди строк: один ингредиент — '+CARDS[game.data.clues[id]].name+'.':'');return;}
    const r=RECIPES.find(r=>r.at(-1)===id);
    $('#album-hint').textContent=(r?`${r.slice(0,-1).map(c=>CARDS[c].name).join(' + ')} = ${CARDS[id].name}. `:'Первичная стихия. ')+(game.isAwake(id)?'Пробуждён для производства.':`Пробуждение: ${game.awakeningCopies()} копии любого ранга и ${game.awakeningCost(id)} золота.`);
  }
  function promote(){
    const id=modal.id,q=modal.q||0,target=modal.direct&&game.level>=7?Number(modal.targetRank||q+1):q+1;
    const out=run(()=>modal.direct?game.promoteTo(id,target):game.promote(id,q));
    if(!out.ok)return;rank=target;last={id,q:target,first:false};audio.play('discover');milestones(out.result);render();renderModal();modalMessage(`Получено: ${CARDS[id].name} ${RANKS[target]}. ${game.sourceDescription(target)}`);
  }
  function selectPair(p,index){
    const old=slots.findIndex(s=>s?.id===p.id&&s.q===p.q);
    if(index===undefined){if(old!==-1){slots[old]=null;return;}index=slots.findIndex((s,i)=>s===null&&(i<2||game.firstPageComplete));if(index<0){slots=[null,null,null];index=0;}}
    if(old!==-1)slots[old]=null;slots[index]={...p};
  }
  function place(index,p){
    if(!game.isAwake(p.id)){openModal('awaken',{id:p.id,q:p.q,target:index});return false;}
    const out=run(()=>game.place(index,p.id,p.q));if(!out.ok)return false;
    slots=slots.map(s=>s?.id===p.id&&s.q===p.q?null:s);audio.play('drop',p.q);render();return true;
  }
  function startStory(site,route){
    const out=run(()=>game.startProject(site,route));if(out.ok){if(!game.data.story.seen.includes('site:'+site))game.data.story.seen.push('site:'+site);tidySelection();save();render();openModal('album',{view:'world',site,route});audio.play('craft');}
  }
  function exportSave(){
    save();const blob=new Blob([JSON.stringify(game.snapshot(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`pepelny-archive-${A.today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);modalMessage('Файл архива подготовлен. Его можно импортировать на другом устройстве.');
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-action]');if(!button||button.disabled)return;
    audio.unlock();const action=button.dataset.action,id=button.dataset.card,q=Number(button.dataset.rank||0);
    if(action==='desk-pane'){if(button.dataset.pane==='atlas')openModal('album');else setPane(button.dataset.pane);}
    else if(action==='world-open')openModal('world',{site:button.dataset.site});
    else if(action==='world-site'){modal.site=button.dataset.site;renderModal();}
    else if(action==='world-card'){if(game.discovered.has(id))openModal('inspect',{id,q,back:{...modal}});else{openModal('album',{page:ELEMENTS.includes(id)?1:2});hint(id);}}
    else if(action==='project-track'){run(()=>game.trackProject(button.dataset.site,button.dataset.route));render();renderModal();modalMessage('План отмечен. Нужные карты подсвечены в запасе.');}
    else if(action==='project-start'){const site=button.dataset.site,route=button.dataset.route;if(!game.data.story.seen.includes('site:'+site))openModal('story-start',{site,route});else startStory(site,route);}
    else if(action==='project-confirm')startStory(button.dataset.site,button.dataset.route);
    else if(action==='site-lore')openModal('site-lore',{site:button.dataset.site});
    else if(action==='story-select'){modal.site=button.dataset.site;modal.route=button.dataset.route;renderModal();}
    else if(action==='card-details')openModal('inspect',{id,q,back:modal?{...modal}:null});
    else if(action==='promotion-quantity'){modal.promoteAmount=Math.max(1,Math.min(100,(modal.promoteAmount||1)+Number(button.dataset.delta)));renderModal();}
    else if(action==='promotion-max'){const target=modal.targetRank||Math.min(3,(modal.q||0)+1);let n=0;for(let i=1;i<=100;i++){if((modal.direct?game.promotionPlan(modal.id,target,i).can:game.maxPromote(modal.id,modal.q||0)>=i))n=i;else break;}modal.promoteAmount=Math.max(1,n);renderModal();}
    else if(action==='card-target'){modal.targetRank=q;modal.direct=true;modal.promoteAmount=1;renderModal();}
    else if(action==='card-promote'){const target=Number(button.dataset.target),direct=button.dataset.direct==='1',out=run(()=>direct?game.promoteTo(modal.id,target,modal.promoteAmount||1):game.promote(modal.id,modal.q||0,modal.promoteAmount||1));if(out.ok){modal.promoteAmount=1;tidySelection();render();renderModal();audio.play('discover');milestones(out.result);}}
    else if(action==='card-awaken'){const out=run(()=>game.awaken(id));if(out.ok){render();renderModal();audio.play('discover');milestones(out.result);}}
    else if(action==='atlas-trade')openModal('album',{view:'trade',tab:'contracts'});
    else if(action==='project-claim'){const out=run(()=>game.claimProject());if(out.ok){render();openModal('memory',out.result);audio.play('discover');}}
    else if(action==='memory-read')openModal('memory',{site:button.dataset.site,route:button.dataset.route});
    else if(action==='legacy-import'){try{const raw=localStorage.getItem(LEGACY);if(!raw)throw new Error('Нет сохранения 0.8 в этом браузере.');replaceGame(Game.fromLegacy(JSON.parse(raw)));feedback('Прогресс скопирован.');}catch(e){modalMessage(e.message,true);}}
    else if(action==='companions')openModal('companions');
    else if(action==='companion-activate'){const out=run(()=>game.activateCompanion(id,q));if(out.ok){render();if(modal){renderModal();modalMessage(`${CARDS[id].name} — твой спутник.`);}else feedback(`${CARDS[id].name} — твой спутник.`);}}
    else if(action==='companion-dismiss'){run(()=>game.dismissCompanion());render();renderModal();}
    else if(action==='companion-use'){const out=run(()=>game.useAbility());if(out.ok){render();if(modal){renderModal();modalMessage(out.result);}else feedback(out.result);audio.play('collect');}}
    else if(action==='repeat-experiment'){const e=game.data.experiments[Number(button.dataset.index)];if(e){slots=[...e.inputs.map(c=>({...c})),null].slice(0,3);closeModal();renderSlots();renderShelf();feedback('Сочетание на столе. Недостающие копии нужно собрать.');}}
    else if(action==='close-modal')closeModal();
    else if(action==='set-rank'){rank=q;scrollTarget=0;shelf.scrollLeft=0;render();}
    else if(action==='hint')hint(id);
    else if(action==='promotion-target'){modal.targetRank=q;renderModal();}
    else if(action==='album-view'){modal.view=button.dataset.view;renderModal();}
    else if(action==='album-page'){modal.page=Number(button.dataset.page);renderModal();}
    else if(action==='life-page'){game.data.loreSeen=true;save();openModal('album',{page:2});}
    else if(action==='inspect-rank'){modal.q=q;modal.quantity=1;modal.promoteAmount=1;modal.targetRank=null;modal.direct=false;renderModal();}
    else if(action==='inspect-turn'&&inspector){inspector.ty=inspector.y+Number(button.dataset.delta);}
    else if(action==='trade-quantity'){modal.quantity=Math.max(1,Math.min(game.qty(modal.id,modal.q||0)||1,(modal.quantity||1)+Number(button.dataset.delta)));renderModal();}
    else if(action==='trade-max'){modal.quantity=Math.max(1,game.qty(modal.id,modal.q||0));renderModal();}
    else if(action==='sell-selected'){const out=run(()=>game.sell(modal.id,modal.q||0,modal.quantity||1));if(out.ok){tidySelection();render();renderModal();modalMessage(`Продано · +${out.result} золота.`);audio.play('collect');}}
    else if(action==='debug'&&settings.testMode){const out=run(()=>game.debug(button.dataset.command,$('#debug-card').value));if(out.ok){tidySelection();render();renderModal();modalMessage('Команда выполнена.');if(game.firstPageComplete&&!game.data.loreSeen){modal=null;openModal('life-unlock');}}}

    else if(action==='open-awaken')openModal('awaken',{id,q});
    else if(action==='choose-place'){if(game.qty(id,q)<1)feedback('Нужна свободная копия этой карты.',true);else openModal('source',{pair:{id,q}});}
    else if(action==='pick-source')openModal('source',{target:Number(button.dataset.source)});
    else if(action==='source-choice'){if(place(modal.target,{id,q}))closeModal();}
    else if(action==='place-picked'){if(place(Number(button.dataset.source),modal.pair))closeModal();}
    else if(action==='awaken'){
      const ctx={...modal},out=run(()=>game.awaken(ctx.id));if(out.ok){milestones(out.result);if(ctx.target!==undefined)run(()=>game.place(ctx.target,ctx.id,ctx.q||0));closeModal();audio.play('discover');last={id:ctx.id,q:ctx.q||0,first:false};tidySelection();render();feedback(`${CARDS[ctx.id].name}: производство пробуждено.`);}
    }
    else if(action==='trade-tab'){modal.tab=button.dataset.tab;renderModal();}
    else if(action==='exchange-pick'){modal.id=id;modal.quantity=1;renderModal();}
    else if(action==='exchange-rank'){modal.q=q;modal.quantity=1;modal.promoteAmount=1;modal.targetRank=null;modal.direct=false;renderModal();}
    else if(action==='promote')promote();else if(action==='promote-many')promote(true);
    else if(action==='deliver'){const out=run(()=>game.deliver(Number(button.dataset.index),Date.now(),{period:button.dataset.period,offerId:button.dataset.offer}));if(out.ok){tidySelection();render();renderModal();modalMessage(`Поручение выполнено. +${out.result} золота.`);audio.play('collect');}}
    else if(action==='fullscreen'){
      const request=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.();
      if(request)request.then(()=>{if(modal?.type==='settings')renderModal();}).catch(()=>modalMessage('Этот браузер не разрешает полный экран. Используй разворот окна или F11.',true));
      else modalMessage('На этом телефоне игра адаптируется к экрану без полноэкранного режима.');
    }
    else if(action==='preview-sound')audio.play('drop',q);
    else if(action==='restore-backup'){const backups=store.backups();if(!backups.length)modalMessage('Резервных копий пока нет.');else openModal('backups',{backups});}
    else if(action==='backup-load'){try{const raw=store.backups()[Number(button.dataset.index)]?.data;if(!raw)throw new Error('Копия не найдена.');replaceGame(Game.fromLegacy(raw));feedback('Резервная копия восстановлена.');}catch(e){modalMessage(e.message,true);}}
    else if(action==='recover-bases'){const out=run(()=>game.recoverBases());if(out.ok){render();feedback(out.result);}}
    else if(action==='source-output'){run(()=>game.setSourceOutput(Number(button.dataset.source),q));render();}
    else if(action==='export')exportSave();else if(action==='import')$('#import-input').click();
    else if(action==='new-game')openModal('reset');
    else if(action==='confirm-reset'){
      try{localStorage.setItem(SAVE+'.backup',JSON.stringify(game.snapshot()));}catch{}
      speed=1;replaceGame(new Game());openModal('prologue');
    }
    else if(action==='test-speed'){speed=Number(button.dataset.speed);renderModal();modalMessage(`Скорость теста ×${speed}.`);}
    else if(action==='test-advance'){game.advance(60);save();updateStats();modalMessage('Производство продвинуто на 60 секунд.');}
  });
  modalRoot.addEventListener('click',e=>{if(e.target.classList.contains('modal-backdrop'))closeModal();});
  document.addEventListener('input',e=>{
    const setting=e.target.dataset.setting;if(!setting)return;
    if(['master','music','sfx'].includes(setting)){settings[setting]=Number(e.target.value)/100;$('#out-'+setting).textContent=e.target.value+'%';audio.unlock();audio.update();savePrefs();}
  });
  document.addEventListener('change',e=>{
    if(['direct-promotion','promotion-target'].includes(e.target.id)){const k={'direct-promotion':'direct','promotion-target':'targetRank'}[e.target.id];modal[k]=e.target.type==='checkbox'?e.target.checked:['targetRank'].includes(k)?Number(e.target.value):e.target.value;renderModal();return;}
    if(e.target.id==='sell-select'){modal.sellKey=e.target.value;renderModal();return;}
    const k=e.target.dataset.setting;if(!k||['master','music','sfx'].includes(k))return;
    settings[k]=e.target.type==='checkbox'?e.target.checked:k==='scale'?Number(e.target.value):e.target.value;
    if(k==='testMode'&&!settings.testMode)speed=1;
    applyPrefs();savePrefs();if(k==='testMode')renderModal();
  });
  $('#import-input').addEventListener('change',async e=>{
    const file=e.target.files[0];if(!file)return;
    try{if(file.size>2e6)throw new Error('Файл слишком большой для сохранения.');const next=Game.fromLegacy(JSON.parse(await file.text()));
      try{localStorage.setItem(SAVE+'.backup',JSON.stringify(game.snapshot()));}catch{}
      next.advance(Math.min(21600,Math.max(0,(Date.now()-next.data.savedAt)/1000)));next.data.savedAt=Date.now();next.settle();replaceGame(next);feedback('Коллекция импортирована. Резервная копия сохранена.');
    }catch(err){modalMessage('Импорт не выполнен: '+err.message,true);}e.target.value='';
  });
  $('#craft-button').addEventListener('click',()=>craft());$('#craft-minus').addEventListener('click',()=>{craftQuantity=Math.max(1,craftQuantity-1);renderSlots();});$('#craft-plus').addEventListener('click',()=>{craftQuantity++;renderSlots();});$('#collect-button').addEventListener('click',collect);
  $('#world-button').addEventListener('click',()=>openModal('world'));$('#album-button').addEventListener('click',()=>openModal('album'));$('#trade-button').addEventListener('click',()=>openModal('album',{view:'trade',tab:'contracts'}));$('#settings-button').addEventListener('click',()=>openModal('settings'));$('#help-button').addEventListener('click',()=>openModal('help'));
  $('.wordmark').addEventListener('click',e=>{e.preventDefault();if(modal)closeModal();});

  // Pointer capture keeps a held card attached when the pointer leaves its original element.
  function startDrag(node,e){
    if(busy||drag)return;hideTooltip();
    const rect=node.getBoundingClientRect(),ghost=node.cloneNode(true);ghost.classList.remove('selected','drag-origin');ghost.classList.add('held');ghost.removeAttribute('tabindex');ghost.setAttribute('aria-hidden','true');
    const wrap=document.createElement('div');wrap.className='drag-ghost';wrap.style.width=rect.width+'px';wrap.append(ghost);$('#drag-layer').append(wrap);
    drag={node,wrap,ghost,rect,pair:pairOf(node),origin:node.dataset.origin,slot:Number(node.dataset.slot),pointer:e.pointerId,startX:e.clientX,startY:e.clientY,targetX:e.clientX,targetY:e.clientY,
      x:rect.left,y:rect.top,offsetX:e.clientX-rect.left,offsetY:e.clientY-rect.top,lastX:e.clientX,lastY:e.clientY,lastT:performance.now(),vx:0,vy:0,rx:0,ry:0,roll:0,vrx:0,vry:0,vroll:0,moved:false,started:performance.now(),touch:e.pointerType==='touch',longPressed:false};
    node.classList.add('drag-origin');shell.setPointerCapture(e.pointerId);
  }
  function dropZones(point){return [...document.querySelectorAll('.drop-zone')].find(el=>{const r=el.getBoundingClientRect();return point.x>=r.left-10&&point.x<=r.right+10&&point.y>=r.top-10&&point.y<=r.bottom+10;});}
  function endDrag(e){
    if(!drag)return;const d=drag,p={x:e.clientX,y:e.clientY};drag=null;d.node.classList.remove('drag-origin');try{shell.releasePointerCapture(d.pointer);}catch{}
    document.querySelectorAll('.drop-hover').forEach(el=>el.classList.remove('drop-hover'));
    let target=d.rect,success=false;
    const moved=d.moved||Math.hypot(p.x-d.startX,p.y-d.startY)>7;
    if(!moved&&!d.longPressed){
      d.wrap.remove();
      if(d.origin==='hand'||d.origin==='result'){selectPair(d.pair);audio.play('drop',d.pair.q);renderSlots();renderShelf();}
      else if(d.origin==='slot'){slots[d.slot]=null;renderSlots();renderShelf();}
      else if(d.origin==='source')openModal('source',{target:d.slot});
      return;
    }
    const zone=dropZones(p);
    if(zone?.classList.contains('ritual-slot')){
      if(d.origin==='source'){const out=run(()=>game.removeSource(d.slot));success=out.ok;}
      else success=true;
      if(success){const index=Number(zone.dataset.slot),previous=slots[index];if(d.origin==='slot')slots[d.slot]=previous;selectPair(d.pair,index);target=zone.getBoundingClientRect();}
    }else if(zone?.dataset.source!==undefined&&game.data.stage>=2){
      const index=Number(zone.dataset.source);
      if(d.origin==='source'){
        const old=game.data.sources[index];game.data.sources[index]=game.data.sources[d.slot];game.data.sources[d.slot]=old||null;success=true;
      }else if(!game.isAwake(d.pair.id)){
        d.wrap.remove();openModal('awaken',{id:d.pair.id,q:d.pair.q,target:index});return;
      }else{const out=run(()=>game.place(index,d.pair.id,d.pair.q));success=out.ok;}
      if(success){slots=slots.map(s=>s?.id===d.pair.id&&s.q===d.pair.q?null:s);target=zone.querySelector('.card-face')?.getBoundingClientRect()||zone.getBoundingClientRect();}
    }else if(p.y>=shelf.getBoundingClientRect().top&&p.y<=shelf.getBoundingClientRect().bottom){
      if(d.origin==='slot'){slots[d.slot]=null;success=true;}
      if(d.origin==='source'){success=run(()=>game.removeSource(d.slot)).ok;}
      if(success){const r=shelf.getBoundingClientRect();target={left:r.left+r.width/2-d.rect.width/2,top:r.top+10,width:d.rect.width,height:d.rect.height};}
    }
    audio.play('drop',d.pair.q);if(success){save();render();}
    land(d,target);
  }
  function land(d,target){
    const from=d.wrap.getBoundingClientRect(),duration=settings.motion?230:1;
    d.wrap.className='landing-card';d.wrap.style.width=d.rect.width+'px';
    const transform=(x,y,s)=>`translate3d(${x}px,${y}px,0) scale(${s})`;
    const animation=d.wrap.animate([{transform:transform(from.left,from.top,from.width/d.rect.width),opacity:1},{transform:transform(target.left,target.top,(target.width||d.rect.width)/d.rect.width),opacity:.72}],{duration,easing:'cubic-bezier(.18,.8,.24,1)',fill:'forwards'});
    animation.onfinish=()=>d.wrap.remove();
  }
  function cancelDrag(){
    if(inspector){inspector.pointer=null;inspector.tx=inspector.x;inspector.ty=inspector.y;}
    if(pendingTouch){clearTimeout(pendingTouch.timer);try{shell.releasePointerCapture(pendingTouch.pointer);}catch{}pendingTouch=null;}
    if(!drag)return;const d=drag;drag=null;d.node.classList.remove('drag-origin');try{shell.releasePointerCapture(d.pointer);}catch{}d.wrap.remove();document.querySelectorAll('.drop-hover').forEach(el=>el.classList.remove('drop-hover'));
  }
  function touchToDrag(){
    const p=pendingTouch;if(!p||p.mode==='pan')return;clearTimeout(p.timer);pendingTouch=null;
    startDrag(p.node,{pointerId:p.pointer,clientX:p.x,clientY:p.y,pointerType:'touch'});
    drag.targetX=p.latestX;drag.targetY=p.latestY;drag.moved=Math.hypot(p.latestX-p.x,p.latestY-p.y)>7;drag.longPressed=true;
  }
  document.addEventListener('pointerdown',e=>{
    audio.unlock();if(e.button!==0)return;if(modal?.type==='inspect'&&e.target.closest('.inspect-stage')){e.preventDefault();inspector.pointer=e.pointerId;inspector.lastX=e.clientX;inspector.lastY=e.clientY;e.target.closest('.inspect-stage').setPointerCapture(e.pointerId);return;}if(modal||busy)return;
    const node=e.target.closest('.card-face[data-draggable="1"]');if(node){
      e.preventDefault();
      if(e.pointerType==='touch'){
        pendingTouch={node,pointer:e.pointerId,x:e.clientX,y:e.clientY,latestX:e.clientX,latestY:e.clientY,prevX:e.clientX,mode:'maybe'};
        pendingTouch.timer=setTimeout(touchToDrag,180);shell.setPointerCapture(e.pointerId);
      }else startDrag(node,e);
    }
  });
  document.addEventListener('pointermove',e=>{
    if(inspector?.pointer===e.pointerId){inspector.ty=Math.max(inspector.y-65,Math.min(inspector.y+65,inspector.ty+Math.max(-12,Math.min(12,(e.clientX-inspector.lastX)*.5))));inspector.tx=Math.max(-35,Math.min(35,inspector.tx-(e.clientY-inspector.lastY)*.22));inspector.lastX=e.clientX;inspector.lastY=e.clientY;return;}
    if(pendingTouch&&e.pointerId===pendingTouch.pointer){
      const p=pendingTouch;p.latestX=e.clientX;p.latestY=e.clientY;const dx=e.clientX-p.x,dy=e.clientY-p.y;
      if(p.mode==='pan'||p.node.dataset.origin==='hand'&&Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)*1.15){
        p.mode='pan';clearTimeout(p.timer);scrollTarget=Math.max(0,Math.min(shelf.scrollWidth-shelf.clientWidth,scrollTarget+p.prevX-e.clientX));p.prevX=e.clientX;return;
      }
      if(Math.abs(dy)>9||Math.abs(dx)>9)touchToDrag();else return;
    }
    if(drag){
      if(!drag.sounded&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>7){drag.sounded=true;audio.play('pick',drag.pair.q);}
      const now=performance.now(),delta=Math.max(1,now-drag.lastT);drag.vx=(e.clientX-drag.lastX)/delta*1000;drag.vy=(e.clientY-drag.lastY)/delta*1000;drag.lastT=now;drag.lastX=e.clientX;drag.lastY=e.clientY;drag.targetX=e.clientX;drag.targetY=e.clientY;
      if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>7)drag.moved=true;return;
    }
    const node=e.target.closest('.card-face');
    if(node&&node.dataset.origin!=='display'){
      if(hover?.node!==node){resetHover();hover={node,rect:node.getBoundingClientRect(),x:e.clientX,y:e.clientY};tooltipTimer=setTimeout(()=>showTooltip(node),650);}
      else{hover.x=e.clientX;hover.y=e.clientY;}
    }else resetHover();
  });
  document.addEventListener('pointerup',e=>{
    if(inspector?.pointer===e.pointerId){inspector.pointer=null;inspector.ty=inspector.y;inspector.tx=inspector.x;return;}
    if(pendingTouch&&e.pointerId===pendingTouch.pointer){
      const p=pendingTouch;clearTimeout(p.timer);pendingTouch=null;try{shell.releasePointerCapture(p.pointer);}catch{}
      if(p.mode!=='pan'){
        if(p.node.dataset.origin==='hand'||p.node.dataset.origin==='result'){selectPair(pairOf(p.node));audio.play('drop',Number(p.node.dataset.rank));renderSlots();renderShelf();}
        else if(p.node.dataset.origin==='slot'){slots[Number(p.node.dataset.slot)]=null;renderSlots();renderShelf();}
        else if(p.node.dataset.origin==='source')openModal('source',{target:Number(p.node.dataset.slot)});
      }
    }
    if(drag&&e.pointerId===drag.pointer)endDrag(e);
  });
  document.addEventListener('pointercancel',cancelDrag);window.addEventListener('blur',cancelDrag);
  document.addEventListener('click',e=>{
    const node=e.target.closest('.card-face');if(!node)return;
    if(node.dataset.origin==='album')openModal('inspect',{id:node.dataset.card,q:Number(node.dataset.rank),back:{...modal}});
  });
  function resetHover(){if(hover?.node){hover.node.style.setProperty('--rx','0deg');hover.node.style.setProperty('--ry','0deg');}hover=null;hideTooltip();}
  function hideTooltip(){clearTimeout(tooltipTimer);tooltip.hidden=true;}
  function showTooltip(node){
    if(drag||modal||!node.isConnected)return;
    const {id,q}=pairOf(node),sleep=!game.isAwake(id),r=node.getBoundingClientRect();
    tooltip.innerHTML=`<strong>${CARDS[id].name} · ${RANKS[q]}</strong>${sleep?'Производство закрыто. Нужны '+game.awakeningCopies()+' копии любого ранга и '+game.awakeningCost(id)+' золота для производства.':'Источник: копия каждые '+fmt(game.cycle(id,q))+' сек.'}<small>${game.sourceDescription(q)}</small>`;
    tooltip.hidden=false;const t=tooltip.getBoundingClientRect();tooltip.style.left=Math.max(10,Math.min(innerWidth-t.width-10,r.left+r.width/2-t.width/2))+'px';tooltip.style.top=Math.max(10,r.top-t.height-12)+'px';
  }
  shelf.addEventListener('wheel',e=>{
    const max=shelf.scrollWidth-shelf.clientWidth;if(max<=4)return;e.preventDefault();hideTooltip();const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    scrollTarget=Math.max(0,Math.min(max,scrollTarget+delta*(e.deltaMode===1?18:1.1)));
  },{passive:false});
  shelf.addEventListener('scroll',()=>{updateShelfPosition();if(!sliderScroll)scrollTarget=shelf.scrollLeft;},{passive:true});
  shelf.addEventListener('touchstart',()=>{scrollTarget=shelf.scrollLeft;},{passive:true});
  document.addEventListener('keydown',e=>{
    if(inspector&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();inspector.ty=inspector.y+(e.key==='ArrowLeft'?-90:90);return;}
    if(e.key==='Escape'){if(drag)cancelDrag();else if(modal)closeModal();else{slots=[null,null,null];renderSlots();renderShelf();}return;}
    if(modal&&e.key==='Tab'){
      const els=[...modalRoot.querySelectorAll('button:not(:disabled),select,input,summary,[tabindex="0"]')].filter(el=>el.offsetParent!==null),first=els[0],last=els[els.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
    }
    const node=e.target.closest('.card-face');
    if(node&&(e.key==='Enter'||e.key===' ')){
      e.preventDefault();if(node.dataset.origin==='album'){openModal('inspect',{id:node.dataset.card,q:Number(node.dataset.rank),back:{...modal}});return;}
      if(!modal&&game.qty(node.dataset.card,Number(node.dataset.rank))>0){selectPair(pairOf(node));renderSlots();renderShelf();}
    }
  });
  window.addEventListener('resize',()=>{fitLayout();cancelDrag();resetHover();scrollTarget=Math.min(scrollTarget,shelf.scrollWidth-shelf.clientWidth);if(modal?.type==='settings')renderModal();});
  window.addEventListener('pagehide',()=>save(true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden){save(true);cancelDrag();}else{const next=store.newer();if(next)adoptRemote(next);else syncTime();}});


  function frame(now){
    const elapsed=Math.max(0,(now-lastTick)/1000),dt=Math.min(.032,elapsed);lastTick=now;syncTime();
    if(drag){
      const d=drag;
      if(d.touch&&now-d.started>180)d.longPressed=true;
      const lift=settings.motion?Math.min(1,(now-d.started)/130)*14:0,follow=1-Math.exp(-48*dt);
      const tx=d.targetX-d.offsetX,ty=d.targetY-d.offsetY-lift;d.x+=(tx-d.x)*follow;d.y+=(ty-d.y)*follow;
      const trX=Math.max(-9,Math.min(9,d.vy/180)),trY=Math.max(-12,Math.min(12,-d.vx/150)),trZ=Math.max(-8,Math.min(8,-d.vx/230));
      const spring=(value,velocity,target)=>{velocity+=(target-value)*260*dt;velocity*=Math.exp(-24*dt);return [value+velocity*dt,velocity];};
      [d.rx,d.vrx]=spring(d.rx,d.vrx,trX);[d.ry,d.vry]=spring(d.ry,d.vry,trY);[d.roll,d.vroll]=spring(d.roll,d.vroll,trZ);d.vx*=Math.exp(-8*dt);d.vy*=Math.exp(-8*dt);
      const transform=settings.motion?`translate3d(${d.x}px,${d.y}px,0) perspective(1400px) rotateX(${d.rx}deg) rotateY(${d.ry}deg) rotateZ(${d.roll}deg) scale(1.09)`:`translate3d(${tx}px,${ty}px,0)`;
      d.wrap.style.transform=transform;d.ghost.style.setProperty('--mx',`${Math.max(0,Math.min(100,(d.targetX/innerWidth)*100))}%`);d.ghost.style.setProperty('--my',`${Math.max(0,Math.min(100,(d.targetY/innerHeight)*100))}%`);d.ghost.style.setProperty('--shine-angle',`${120+d.ry*4+d.rx*2}deg`);
      const zone=dropZones({x:d.targetX,y:d.targetY});document.querySelectorAll('.drop-hover').forEach(el=>{if(el!==zone)el.classList.remove('drop-hover');});zone?.classList.add('drop-hover');
      if(d.origin==='hand'&&d.targetY>shelf.getBoundingClientRect().top){const r=shelf.getBoundingClientRect();if(d.targetX<r.left+55)scrollTarget=Math.max(0,scrollTarget-600*dt);if(d.targetX>r.right-55)scrollTarget=Math.min(shelf.scrollWidth-shelf.clientWidth,scrollTarget+600*dt);}
      if(d.touch){if(d.targetY<90)window.scrollBy(0,-420*dt);else if(d.targetY>innerHeight-85)window.scrollBy(0,420*dt);}
    }else if(hover?.node.isConnected&&settings.motion){
      const h=hover,x=Math.max(0,Math.min(1,(h.x-h.rect.left)/h.rect.width)),y=Math.max(0,Math.min(1,(h.y-h.rect.top)/h.rect.height));h.node.style.setProperty('--rx',`${(y-.5)*-9}deg`);h.node.style.setProperty('--ry',`${(x-.5)*12}deg`);h.node.style.setProperty('--mx',`${x*100}%`);h.node.style.setProperty('--my',`${y*100}%`);h.node.style.setProperty('--shine-angle',`${100+x*65+y*20}deg`);
    }
    const delta=scrollTarget-shelf.scrollLeft;
    if(Math.abs(delta)>.5){sliderScroll=1;shelf.scrollLeft+=settings.motion?delta*(1-Math.exp(-19*dt)):delta;}else sliderScroll=0;
    if(inspector){const maxStep=100*dt,follow=1-Math.exp(-6*dt);inspector.y+=Math.max(-maxStep,Math.min(maxStep,(inspector.ty-inspector.y)*follow));inspector.x+=(inspector.tx-inspector.x)*follow;const rotor=$('.inspect-rotor');if(rotor){rotor.style.transform=`rotateX(${inspector.x}deg) rotateY(${inspector.y}deg)`;rotor.style.setProperty('--back-shine',`${50+Math.sin(inspector.y*Math.PI/180)*35}%`);rotor.style.setProperty('--back-angle',`${110+inspector.y*.5}deg`);}}
    if(now-lastStats>130){updateStats();lastStats=now;document.querySelectorAll('.project-clock').forEach(clock=>clock.textContent=game.projectRemaining>0?secs(game.projectRemaining):'Работа завершена');document.querySelectorAll('.project-hud-action').forEach(claim=>{if(game.data.world.job){claim.dataset.action=game.projectRemaining>0?'world-open':'project-claim';claim.textContent=game.projectRemaining>0?(claim.closest('.story-actions')?'Восстановление…':'↗'):'✦ Забрать';if(claim.closest('.story-actions'))claim.disabled=game.projectRemaining>0;}});if(game.data.world.job)$('#world-button').textContent=game.projectRemaining>0?'Мир · идёт работа':'Мир · готово';
      if(modal?.type==='album'&&modal.view==='trade'&&modal.tab==='contracts'){const c=game.contracts();if(modal.contractPeriod!==undefined&&modal.contractPeriod!==c.date)renderModal();modal.contractPeriod=c.date;const counter=$('#contract-countdown');if(counter)counter.textContent=secs((c.refreshAt-Date.now())/1000);}
    }
    if(now-lastSave>10000){save();lastSave=now;}
    requestAnimationFrame(frame);
  }
  document.addEventListener('error',e=>{const img=e.target;if(img instanceof HTMLImageElement&&img.closest('.card-portrait')){img.closest('.card-face').classList.add('art-unavailable');}},true);
  setPane('craft');applyPrefs();const initialNotices=game.settle();render();save();milestones(initialNotices);if(game.data.stage===0&&!game.data.story.seen.includes('prologue'))openModal('prologue');if(startupMessage)feedback(startupMessage);requestAnimationFrame(frame);
  if(localLauncher&&/^https?:$/.test(location.protocol)){
    fetch('_connection').then(r=>r.ok?r.json():null).then(data=>{connection=data;}).catch(()=>{});
    setInterval(()=>fetch('_heartbeat',{cache:'no-store'}).catch(()=>{}),30000);
  }
})();


