/* Places share their inventory and clock with the table. The map never mutates a save. */
(() => {
  'use strict';
  const roman = ['I', 'II', 'III'];
  const number = n => String(n).padStart(2,'0');
  // Different illustrations for locations that shared a card portrait in the original map.
  const scenery = {hearth:'lava', 'star-hall':'lightning', greenhouse:'life'};
  const progress = (value, total, name, segments=1) =>
    `<span class="w-scale" role="progressbar" aria-label="${name}" aria-valuenow="${Math.min(value,total)}" aria-valuemin="0" aria-valuemax="${total}" style="--cells:${segments}"><i style="width:${100*Math.min(value,total)/total}%"></i></span>`;
  function illustration(site, assets) {
    return `<img class="w-art" src="${assets}art/${scenery[site.id] || site.art}.webp" alt="" decoding="async" draggable="false">`;
  }
  function focusNode(node) {
    node.focus({preventScroll:true});
    node.scrollIntoView({block:'nearest'});
  }
  function road({places, model, worldChapter, index, chapter, ui}) {
    const n = model.worldDone.length;
    return `<div class="w-route">
      <span class="w-chapter">${ui.icon('world')}<span>Глава ${roman[worldChapter]} · ${chapter.name}</span></span>
      <nav class="w-path" aria-label="Места мира">${places.map((place,i)=>{
        const state = i<n?'Создано':i>n?'Закрыто':model.worldJob?'Создаётся':'Доступно';
        const label = number(i+1)+' · '+place.name+' · '+state;
        return `<button data-site="${place.id}" title="${label}" aria-label="${label}" aria-pressed="${index===i}" class="${i<n?'w-lit':i===n?'w-next':''}"><i></i></button>`;
      }).join('')}</nav>
      <span class="w-total" aria-label="Создано мест">${n} / ${places.length}</span>
    </div>`;
  }
  function titleBlock({site, ui, index, places, done, running, unlocked, assets}, story) {
    const badge = story?'Воспоминание':done?'Создано':running?'Создаётся':unlocked?'Место':'Закрыто';
    const scene=window.AshStory?.places?.[index];
    const description=unlocked && (done?scene?.after:scene?.before) || site.intro;
    return `<div class="w-scene">
      ${illustration(site,assets)}
      <div class="w-copy">
        <div class="w-kicker">${ui.icon(unlocked?site.icon:'lock')} ${badge} · ${number(index+1)} / ${places.length}</div>
        <h3>${site.name}</h3>
        ${story?'':`<p>${description}</p>`}
      </div>
    </div>`;
  }
  function rewards(site, ui) {
    const rank = {hearth:'II',bridge:'III',tower:'IV'}[site.id];
    const extra = rank ? site.reward.split(' · ').slice(1) : [];
    return `<div class="w-reward">${ui.icon(rank?'upgrade':'star')}<span>${rank?'Повышение карт до '+rank+' ранга · '+extra.join(' · '):site.reward}</span></div>`;
  }
  function assistance({names,model,E}, id){
    const recipe=E.content.recipes.find(r=>r.at(-1)===id);
    const producing=model.sources.filter(s=>s.id===id && s.q===0);
    if(producing.length){
      const amount=producing.reduce((n,s)=>n+s.bank,0);
      if(amount)return 'В Кузне можно забрать ещё '+amount+'.';
      return 'Кузня уже создаёт эту карту.';
    }
    if(!recipe)return 'Поставь карту I ранга в Кузню, чтобы получить копии.';
    if(recipe.length===4 && !E.triplesUnlocked(model))return 'Сначала открой первые 16 стихий. Тогда на столе появится третье место.';
    const rank = q=>['I','II','III','IV'][q];
    const fixed=E.content.rules[id]?.requires || {};
    const minimum=E.content.recipeRanks[id]||0;
    const formula=recipe.slice(0,-1).map(s=>names[s]+' '+rank(fixed[s]||0)).join(' + ');
    return minimum
      ? recipe.slice(0,-1).map(s=>names[s]).join(' + ')+' · Одна карта ранга '+rank(minimum)+', другая ранга I.'
      : formula;
  }
  function costs(ctx,items){
    const {ui, model, qty, names} = ctx;
    return `<div class="w-costs">${items.map(([id,n])=>{
      const have=qty(id,0), known=model.seen.has(id);
      const school=window.AshVeil.school(id),symbol=['fire','gold','drop','wind'][school];
      const name=names[id];
      const label=known?window.AshVeil.signs[school]+' · Откуда взять карту «'+name+'»':'Загадка карты «'+name+'»';
      return `<button class="w-need w-hue-${school} ${have>=n?'w-enough':''} ${ctx.sparkCard===id?'w-reduced':''}" aria-expanded="false" ${known?`data-w-resource="${id}"`:`data-hint="${id}"`} aria-label="${label}. В руке ${have} из ${n}" title="${label}">
        <span class="w-item">${known?ctx.expedition?.icon?.(school)||ui.icon(symbol):ui.icon('flask')}<span>${name}</span></span>
        ${progress(have,n,name, Math.min(n,10))}
        <span class="w-quantity"><strong>${have}</strong> / ${n}</span>
        ${ui.icon(!known?'search':have>=n?'check':'info','w-affordance')}
      </button>`;
    }).join('')}</div>`;
  }
  function sparkChoice({model,site,names,expedition,ui,sparkCard,E}) {
    const balance=model.veil?.sparks||0;
    const label=`<span>${expedition?.icon?.('spark')||ui.icon('star')} Искры · ${balance}</span>`;
    if(!balance)return `<div class="w-sparks">${label}<button data-desk="veil">За Завесу ${ui.icon('arrow')}</button></div>`;
    const options=site.cost.map(([id,n])=>{
      const quote=E.quoteWorld(model,site.id,id);
      if(!quote.cost)return '';
      const reduced=quote.cost.find(([key])=>key===id)[1];
      return `<option value="${id}" ${sparkCard===id?'selected':''}>${names[id]} · ${n} → ${reduced}</option>`;
    }).join('');
    if(!options)return '';
    return `<label class="w-sparks">${label}<select data-w-spark aria-label="На какую карту потратить искру">
      <option value="">Без искры</option>${options}</select></label>`;
  }
  function workshop(ctx) {
    const {model, ui, done, running, site, unlocked, places, sparkCard} = ctx;
    const goal = places[model.worldDone.length];
    const current = goal && `<button class="w-forward" data-site="${goal.id}">${goal.name} ${ui.icon('arrow')}</button>`;
    if(!unlocked) return `
      <h4>Продолжи путь</h4>
      <p>Открывай места по порядку. Перейди к ближайшей цели.</p>
      ${current}`;
    if(running) return `
      <div class="w-heading"><h4>Создание</h4><span class="world-countdown">${Math.ceil(model.worldJob.remaining)} сек.</span></div>
      <div class="w-build">${progress(site.seconds-model.worldJob.remaining,site.seconds,'Создание места',12)}</div>
      <p>Карты вложены. Пока мир обретает форму, можно вернуться к столу.</p>
      <button class="primary" data-close>К столу</button>`;
    const grade=model.worldUpgrades?.[site.id]||0;
    const quote=done?ctx.E.quoteUpgrade(model,site.id):ctx.E.quoteWorld(model,site.id,sparkCard);
    const ready=quote.ok;
    const items=quote.cost||site.cost;
    const heading=done?'Улучшение':'Карты I ранга';
    const action = done?'Улучшить':'Создать';
    const badge = done?grade+' / 3':ui.icon('clock')+' '+site.seconds+' сек.';
    const progressTitle = `<div class="w-heading"><h4>${heading}</h4><span>${badge}</span></div>`;
    let details = '';
    if(done)details=`<div class="w-ranks">${progress(grade,3,'Уровень',3)}<span>${site.upgradeEffect}</span></div>`;
    let command;
    if(done&&grade>=3){
      command=`<div class="w-kicker">${ui.icon('check')} Все улучшения получены</div>`;
    }else{
      const primary = ready?`<button class="primary" ${done?'data-upgrade-site':'data-world-start'}="${site.id}">${action} ${ui.icon('arrow')}</button>`:
        done?`<button data-close class="secondary">Собрать карты</button>`:
        `<button class="primary" data-world-goal="${site.id}">${model.trackedWorld===site.id?'К столу':'Отметить цель'} ${ui.icon('arrow')}</button>`;
      command=`${costs(ctx,items)}${done?'':sparkChoice(ctx)}<div class="w-hint" aria-live="polite"></div><div class="w-action">${primary}</div>`;
    }
    const next = done?`<div class="w-post"><button data-site-story="${site.id}">${ui.icon('book')} Воспоминание</button>${current||''}</div>`:'';
    return progressTitle+details+command+next;
  }
  function attach(panel,ctx) {
    const {site,model,emit,E}=ctx;
    let hint = panel.querySelector('.w-hint');
    const helper=()=>{
      if(ctx.sparkCard)return panel.querySelector('[data-world-start]')
        ?'При создании уйдёт 1 искра. Выбери «Без искры», чтобы сохранить её.'
        :'Собери недостающие карты. Искру можно будет выбрать заново перед созданием.';
      if(ctx.done)return model.veil?.tips===false?'':'Для улучшений нужны карты I ранга.';
      if(!model.veil?.sparks)return 'Бери карты из Кузни. Искра за победу над стражем заменит половину копий одной карты.';
      if(!panel.querySelector('[data-w-spark]'))return 'Чтобы применить искру, сначала создай нужную карту на столе.';
      return 'Бери карты из Кузни. Искра из Завесы заменит половину копий выбранной карты.';
    };
    if(hint)hint.textContent=helper();
    panel.addEventListener('change',e=>{
      if(!e.target.matches('[data-w-spark]')||panel.classList.contains('w-asking'))return;
      ctx.sparkCard=e.target.value||undefined;
      panel.querySelector('.w-work').innerHTML=workshop(ctx);
      hint=panel.querySelector('.w-hint');
      hint.textContent=helper();
      panel.querySelector('[data-w-spark]')?.focus({preventScroll:true});
    });
    panel.addEventListener('click',e=>{
      const trigger=e.target.closest('button');
      if(!trigger)return;
      if(trigger.matches('.w-need')){
        e.stopPropagation();
        const off=trigger.getAttribute('aria-expanded')==='true';
        panel.querySelectorAll('.w-need').forEach(x=>x.setAttribute('aria-expanded','false'));
        if(off){hint.textContent=helper();return}
        trigger.setAttribute('aria-expanded','true');
        const id=trigger.dataset.wResource || trigger.dataset.hint;
        if(!model.seen.has(id) && E.content.hints[id]){
          const reveal=document.createElement('button');
          reveal.dataset.wReveal=id;
          reveal.textContent='Показать рецепт';
          hint.replaceChildren(E.content.hints[id]+' ',reveal);
          emit('hint',{id});
        }else hint.textContent=window.AshVeil.signs[window.AshVeil.school(id)]+' · '+assistance(ctx,id);
        return;
      }
      if(trigger.dataset.wReveal){
        const selected=panel.querySelector('.w-need[aria-expanded=true]');
        hint.textContent=assistance(ctx,trigger.dataset.wReveal);
        if(selected)focusNode(selected);
        return;
      }
      if(trigger.dataset.worldStart||trigger.dataset.upgradeSite) {
        // Keep the cost on screen. The actual debit still goes through table.js and E.
        e.stopPropagation();
        const upgrade=!!trigger.dataset.upgradeSite;
        const quote=upgrade?E.quoteUpgrade(model,site.id):E.quoteWorld(model,site.id,ctx.sparkCard);
        if(!quote.ok){hint.textContent=quote.reason;return}
        const withSpark=!upgrade&&ctx.sparkCard;
        hint.textContent='Спишутся '+(withSpark?'1 искра и ':'')+'карты I ранга · '+quote.cost.map(([id,n])=>ctx.names[id]+' ×'+n).join(', ');
        panel.classList.add('w-asking');
        const sparks=panel.querySelector('.w-sparks');
        if(sparks)sparks.hidden=true;
        panel.querySelectorAll('.w-need').forEach(x=>{x.disabled=true;x.setAttribute('aria-expanded','false')});
        panel.querySelector('.w-action').innerHTML=`<button class="secondary" data-world-return>Назад</button><button class="primary" ${upgrade?'data-upgrade-confirm':'data-world-confirm'}="${site.id}" ${withSpark?`data-spark-card="${ctx.sparkCard}"`:''}>Подтвердить</button>`;
        focusNode(panel.querySelector('[data-world-return]'));
      }
    });
    if(ctx.running) {
      // Listen to the one game clock. A detached countdown has no independent timer.
      const countdown=panel.querySelector('.world-countdown');
      const scale=panel.querySelector('.w-scale');
      const clock = new MutationObserver(()=>{
        if(!panel.isConnected||model.worldJob?.id!==site.id)return;
        const elapsed=Math.max(0,site.seconds-model.worldJob.remaining);
        scale.setAttribute('aria-valuenow',Math.floor(elapsed));
        scale.firstChild.style.width=(100*elapsed/site.seconds)+'%';
      });
      clock.observe(countdown,{childList:true});
    }
  }
  function world(ctx) {
    const {site, done, unlocked, running, openPanel, emit, ui}=ctx;
    const route=road(ctx);
    const status=unlocked?rewards(site,ui):'';
    const body=`<div class="w-view">
       ${titleBlock(ctx)}
       <section class="w-work">${workshop(ctx)}</section>
       ${status}
      </div>`;
    openPanel('Мир',body,'world-map-panel w-world'+(running?' w-running':'')+(done?' w-done':''));
    const p=document.querySelector('#overlay .w-world');
    p.querySelector('.panel-header h2').insertAdjacentHTML('afterend',route);
    attach(p,ctx);
    emit('world',{site:site.id});
  }
  world.story=function(ctx){
    const {site, model, places, openPanel, ui, emit}=ctx;
    const index=places.indexOf(site);
    const last=index===places.length-1, next=places[model.worldDone.length];
    const cta = index===0?`<button class="primary" data-desk="atlas">К картам ${ui.icon('arrow')}</button>`:
      next?`<button class="primary" data-site="${next.id}">${next.name} ${ui.icon('arrow')}</button>`:
      '<button class="primary" data-close>К столу</button>';
    const fresh=index===0&&!Object.values(model.records).some(q=>q>0);
    const advice=fresh&&model.veil?.tips!==false?`<p class="w-rank-note">В Атласе объедини четыре копии I ранга${model.seen.has('gold')?' за одну золотую монету':''}. Немой мост откроет ранг III, а Обсерватория — IV.</p>`:'';
    const story=`<div class="w-view">
       ${titleBlock({...ctx,index,done:true,unlocked:true},true)}
       <section class="w-work">
         <h4>${last?'Мир обрёл форму':'Голос места'}</h4>
         <p class="w-tale">${window.AshStory?.places?.[index]?.after||site.story}</p>
         ${advice}
         <div class="w-action">${cta}</div>
         <button class="w-link" data-world-return>${ui.icon('world')} К местам</button>
       </section>
       ${rewards(site,ui)}
      </div>`;
    openPanel('История',story,'w-world w-story');
    emit('world-story',{id:site.id});
  };
  window.ArchiveWorld=world;
})();
