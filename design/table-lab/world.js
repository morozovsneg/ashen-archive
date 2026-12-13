/* Places share inventory and clock with the table. The engine validates all payments. */
(() => {
  'use strict';
  const roman = ['I', 'II', 'III', 'IV'];
  const guiding = ctx => ctx.model.veil?.tips !== false && ctx.site.id === 'hearth' && !ctx.done;
  const firstRank = model => model.worldDone.includes('hearth') && !Object.values(model.records).some(q=>q>0);
  const number = n => String(n).padStart(2,'0');
  // Different illustrations for locations that shared a card portrait in the original map.
  const scenery = {hearth:'lava', 'star-hall':'lightning', greenhouse:'life'};
  const art = site => scenery[site.id] || site.art;
  const progress = (value, total, name, segments=1) =>
    `<span class="w-scale" role="progressbar" aria-label="${name}" aria-valuenow="${Math.min(value,total)}" aria-valuemin="0" aria-valuemax="${total}" style="--cells:${segments}"><i style="width:${100*Math.min(value,total)/total}%"></i></span>`;
  function illustration(site, portrait) {
    return `<img class="w-art" src="${portrait(art(site))}" alt="" decoding="async" draggable="false">`;
  }
  function focusNode(node) {
    node.focus({preventScroll:true});
    node.scrollIntoView({block:'nearest'});
  }
  function road({places, model, worldChapter, index, chapter, ui}) {
    const n = model.worldDone.length;
    const name=window.AshStory?.chapters?.[worldChapter]||chapter.name;
    return `<div class="w-route">
      <span class="w-chapter">${ui.icon('world')}<span>Глава ${roman[worldChapter]} · ${name}</span></span>
      <nav class="w-path" aria-label="Места мира">${places.map((place,i)=>{
        const state = i<n?'Создано':i>n?'Закрыто':model.worldJob?'Создаётся':'Доступно';
        const label = number(i+1)+' · '+place.name+' · '+state;
        return `<button data-site="${place.id}" title="${label}" aria-label="${label}" aria-pressed="${index===i}" class="${i<n?'w-lit':i===n?'w-next':''}"><i></i></button>`;
      }).join('')}</nav>
      <span class="w-total" title="Восстановлено мест" aria-label="Восстановлено мест">${ui.icon('check')}${n} / ${places.length}</span>
    </div>`;
  }
  function titleBlock({site, ui, index, done, running, unlocked, portrait}, story) {
    const badge = story?'Место':done?'Восстановлено':running?'Восстановление':unlocked?'Место':'Закрыто';
    const scene=window.AshStory?.places?.[index];
    const description=(!unlocked?scene?.locked:done?scene?.after:scene?.before) || site.intro;
    return `<div class="w-scene">
      ${illustration(site,portrait)}
      <div class="w-copy">
        <div class="w-kicker">${ui.icon(unlocked?site.icon:'lock')} ${badge} · ${number(index+1)}</div>
        <h3>${site.name}</h3>
        ${story?'':`<p>${description}</p>`}
      </div>
    </div>`;
  }
  function rewards({site, ui, model, done, index}, story=false) {
    const rank=index<3;
    const [main,...extra] = site.reward.split(' · ');
    const hint=rank && !story && firstRank(model) && model.veil?.tips!==false;
    const badge=rank
      ? `<span class="w-seal" aria-hidden="true">${roman[index+1]}</span>`
      : ui.icon('star');
    const label=rank ? (done?'Открыт ':'Откроется ')+roman[index+1]+' ранг карт' : main;
    const help=extra.some(line=>line.includes('помощник'))&&!LabCatalog.helperIDs.some(k=>model.seen.has(k));
    return `<div class="w-reward">${badge}
      <div><strong>${label}</strong>${extra.length?`<span>${extra.join(' · ')}</span>`:''}</div>
      ${help?'<button class="a-helper" data-desk="coach:10" aria-label="Кто такие помощники?">?</button>':''}
      ${hint?'<button data-desk="shelf:rank" title="Повысить карту до II ранга в Атласе">К рангу II '+ui.icon('arrow')+'</button>':''}
    </div>`;
  }
  function produces(model, source, id) {
    if(source.origins && source.id==='lava' && model.catalyst?.id==='phoenix')
      return id==='fire' || id==='earth';
    return source.id===id;
  }
  // Only rank I copies pay for a place. A high-rank source can contain a
  // mixture, including an old pre-cargo balance and Phoenix split outputs.
  function readyCopies(model, id) {
    return model.sources.reduce((n,source)=>{
      const cargo=source.cargo||{};
      const known=cargo[id+':0']||0;
      const prior=source.id===id && source.q===0
        ? source.bank-Object.values(cargo).reduce((a,b)=>a+b,0) : 0;
      return n+known+prior;
    },0);
  }
  function forgeRoute({model,E}, missing) {
    const needed=missing.map(([id])=>id);
    const wanted=needed.find(id=>
      (E.content.elements.includes(id)||id==='life') && model.stock[id].some(n=>n>0) &&
      !readyCopies(model,id) &&
      !model.sources.some(source=>produces(model,source,id)));
    if(!wanted)return null;
    const free=model.sources.length<(model.thirdUnlocked?3:2);
    const slot=free?model.sources.length:model.sources.findIndex(s=>
      !needed.some(id=>produces(model,s,id)));
    return slot<0?null:{id:wanted,slot};
  }
  function quickRecipe({model,E}, [id,n], items) {
    const count=n-model.stock[id][0];
    if(count<1 || !model.seen.has(id) || readyCopies(model,id))return;
    const inputs=E.planRecipe(model,id,count,items);
    if(inputs)return {id,count,inputs};
  }
  const readyTotal = model => model.sources.reduce((n,s)=>n+s.bank,0);
  // An old archive's virtual companion has no physical copy to return.
  const canReturn = (model,id) => !model.virtualCatalyst &&
    model.catalyst?.id===id && model.catalyst.q===0;
  function nextRelease({model,E},items) {
    let remaining=Infinity;
    for(const s of model.sources){
      if(!items.some(([id,n])=>model.stock[id][0]<n && produces(model,s,id)))continue;
      remaining=Math.min(remaining,E.cycle(model,s)*(1-s.progress));
    }
    return Number.isFinite(remaining)?'Кузня · '+Math.max(1,Math.ceil(remaining))+' с':'';
  }
  function markReady(panel,model) {
    for(const row of panel.querySelectorAll('.w-need[data-w-resource]:not(.w-enough)')){
      const id=row.dataset.wResource;
      const ready=readyCopies(model,id);
      if(!ready)continue;
      const bar=row.querySelector('.w-scale');
      const total=Number(bar.getAttribute('aria-valuemax'));
      const after=Math.min(total,model.stock[id][0]+ready);
      bar.style.setProperty('--ready',100*after/total+'%');
      row.setAttribute('aria-description','Готово в Кузне ещё '+ready+' шт. I ранга');
    }
  }
  function support(ctx, items) {
    const {model, ui, names}=ctx;
    const missing=items.filter(([id,n])=>model.stock[id][0]<n);
    if(!missing.length)return '';
    const [id,n]=missing[0];
    if(missing.length===1 && model.stock[id][0]+1===n && canReturn(model,id))
      return '<button class="primary" data-dismiss-catalyst>Вернуть помощника в руку</button>';
    const route=forgeRoute(ctx,missing);
    const candidate=missing.length===1?missing[0]:missing.find(([id])=>route?.id===id);
    const quick=candidate && quickRecipe(ctx,candidate,items);
    if(quick){
      const {id,count}=quick;
      return `<button class="primary" data-desk="repeat:${count}:${id}">К рецепту · ${names[id]}${count===1?'':' ×'+count}</button>`+
        (route?`<button class="secondary" data-desk="forge:${route.slot}:${id}">В Кузню</button>`:'');
    }
    if(route)return `<button class="primary" data-desk="forge:${route.slot}:${route.id}">В Кузню · ${names[route.id]} ${ui.icon('arrow')}</button>`;
    if(ctx.collect && missing.some(([id])=>readyCopies(model,id)>0))
      return `<button class="primary" data-w-collect>Забрать из Кузни +${readyTotal(model)}</button>`;
    return '';
  }
  function assistance({names,model,E}, id, recipe){
    if(canReturn(model,id))return 'Верни карту кнопкой × у помощника в Кузне.';
    const amount=readyCopies(model,id);
    if(amount)return 'В Кузне можно забрать ещё '+amount+' шт. I ранга.';
    const source=model.sources.find(s=>s.id===id && s.q===0);
    if(source)return produces(model,source,id)
      ? 'Дождись копии или замени источник в Кузне, чтобы вернуть карту.'
      : 'Замени источник в Кузне, чтобы вернуть карту в руку.';
    if(model.sources.some(s=>produces(model,s,id)))return 'Кузня уже создаёт эту карту.';
    if(!recipe)return 'Поставь карту I ранга в Кузню, чтобы получить копии.';
    const rank = q=>roman[q];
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
  function quoteFor(ctx) {
    return ctx.done ? ctx.E.quoteUpgrade(ctx.model,ctx.site.id)
      : ctx.E.quoteWorld(ctx.model,ctx.site.id,ctx.sparkCard);
  }
  function goalButton({site,model,ui,sparkCard,missingSpark}, primary=false) {
    const title=model.trackedWorld===site.id?'К столу':'Отметить цель';
    const attrs=missingSpark?'data-close':`data-world-goal="${site.id}"${sparkCard?` data-spark-card="${sparkCard}"`:''}`;
    return `<button ${primary?'class="primary"':''} ${attrs}>${title} ${primary?ui.icon('arrow'):''}</button>`;
  }
  function workshop(ctx) {
    const {model, ui, done, running, site, unlocked, places} = ctx;
    const goal = places[model.worldDone.length];
    const current = goal && `<button class="w-forward" data-site="${goal.id}">${goal.name} ${ui.icon('arrow')}</button>`;
    if(!unlocked) return `
      <h4>Продолжи путь</h4>
      <p>Открывай места по порядку. Перейди к ближайшей цели.</p>
      ${current}`;
    if(running) return `
      <div class="w-heading"><h4>${site.id==='hearth'?'Огонь разгорается':'Восстановление'}</h4><span class="world-countdown">${Math.ceil(model.worldJob.remaining)} сек.</span></div>
      <div class="w-build">${progress(site.seconds-model.worldJob.remaining,site.seconds,'Создание места',12)}</div>
      <p>${guiding(ctx)?'Для повышения ранга собери четыре одинаковые карты. Их можно получить в Кузне.':'Работа продолжится, даже если ты вернёшься к столу.'}</p>
      <button class="primary" data-close>К столу</button>`;
    const grade=model.worldUpgrades?.[site.id]||0;
    const quote=quoteFor(ctx);
    const ready=quote.ok;
    const items=quote.cost||site.cost;
    const heading=done?'Улучшение':'Карты I ранга';
    const action = done?'Улучшить':site.id==='hearth'?'Разжечь очаг':'Восстановить';
    const suggestion=done||ready?'':support(ctx,items);
    const clock=ready?ui.icon('clock')+' '+site.seconds+' сек.':
      `<span data-w-release>${nextRelease(ctx,items)}</span>`;
    const badge = done?grade+' / 3':suggestion?goalButton(ctx):clock;
    const progressTitle = `<div class="w-heading"><h4>${heading}</h4><span class="w-meta">${badge}</span></div>`;
    let details = '';
    if(done)details=`<div class="w-ranks">${progress(grade,3,'Уровень',3)}<span>${site.upgradeEffect}</span></div>`;
    let command;
    if(done&&grade>=3){
      command=`<div class="w-kicker">${ui.icon('check')} Все улучшения получены</div>`;
    }else{
      const primary = ready?`<button class="primary" ${done?'data-upgrade-site':'data-world-start'}="${site.id}">${action} ${ui.icon('arrow')}</button>`:
        done?`<button data-close class="secondary">К столу</button>`:
        suggestion||goalButton(ctx,true);
      command=`${costs(ctx,items)}${done?'':sparkChoice(ctx)}<div class="w-hint" aria-live="polite"></div><div class="w-action">${primary}</div>`;
    }
    const next = done?`<div class="w-post"><button data-site-story="${site.id}">${ui.icon('book')} Воспоминание</button>${current||''}</div>`:'';
    return progressTitle+details+command+next;
  }
  function attach(panel,ctx) {
    const {site,model,emit,E}=ctx;
    let hint = panel.querySelector('.w-hint');
    const helper=()=>{
      if(ctx.done)return model.veil?.tips===false?'':'Для улучшений нужны карты I ранга.';
      const ready=!!panel.querySelector('[data-world-start]');
      if(ctx.missingSpark){
        const [id,n]=site.cost.find(([key])=>key===model.trackedSpark);
        return 'Искра потрачена. Снова нужна полная цена · '+ctx.names[id]+' ×'+n+' вместо ×'+Math.ceil(n/2)+'.';
      }
      if(ctx.sparkCard && ready)return 'При подтверждении уйдёт 1 искра. Чтобы сохранить её, выбери «Без искры».';
      if(panel.querySelector('.w-action [data-dismiss-catalyst]'))
        return 'Недостающая карта «'+ctx.names[model.catalyst.id]+'» помогает Кузне.';
      const one=panel.querySelector('.w-action [data-desk^="repeat:"]');
      if(one){
        const id=one.dataset.desk.split(':')[2];
        const items=quoteFor(ctx).cost;
        const quick=quickRecipe(ctx,items.find(([key])=>key===id),items);
        if(quick){
          const formula=quick.inputs.map(c=>ctx.names[c.id]+' '+roman[c.q]).join(' + ');
          return (quick.count===1?'Нужна одна копия. ':'Хватит на всю партию. ')+formula+'. Проверь рецепт на столе.';
        }
      }
      if(model.veil?.tips===false)return '';
      if(guiding(ctx) && ready)return 'Нажми «Разжечь очаг». Копии сгорят, а записи в Атласе останутся.';
      const pending=panel.querySelector('[data-w-collect]');
      if(pending)return guiding(ctx)?'Штриховка показывает готовые копии. Забери их из Кузни, чтобы заполнить шкалы.':'В Кузне готовы нужные карты I ранга.';
      const forge=panel.querySelector('.w-action [data-desk^="forge:"]');
      if(forge){
        const id=forge.dataset.desk.split(':')[2];
        const rank=model.stock[id].findIndex(n=>n>0);
        return 'Выбери в Кузне карту «'+ctx.names[id]+'» '+roman[rank]+' ранга.'+(rank>0?' Она даёт и копии I ранга.':'');
      }
      if(ctx.sparkCard)return 'Добери недостающие карты. Искра останется у тебя до подтверждения.';
      if(guiding(ctx) && model.veil?.sparks){
        const enough=site.cost.find(([id])=>E.quoteWorld(model,site.id,id).ok);
        if(enough)return 'Выбери «'+ctx.names[enough[0]]+'» в списке искр. Одна искра заменит половину копий.';
      }
      if(guiding(ctx) && model.trackedWorld!==site.id)return 'Нажми «Отметить цель». На столе появятся две шкалы. Заполни их картами из Кузни.';
      if(!ready)return 'Нажми на недостающую карту, чтобы узнать, как её получить.';
      if(!model.veil?.sparks)return 'Искра за победу над стражем заменит половину копий одной карты.';
      return 'За искру из Завесы можно сохранить половину копий выбранной карты.';
    };
    if(hint){
      hint.textContent=helper();
      if(!ctx.done)markReady(panel,model);
    }
    const currentStock=()=>site.cost.reduce((n,[id])=>n+model.stock[id][0],0);
    let total=readyTotal(model),stock=currentStock();
    const refresh=selector=>{
      stock=currentStock();
      total=readyTotal(model);
      panel.querySelector('.w-work').innerHTML=workshop(ctx);
      markReady(panel,model);
      hint=panel.querySelector('.w-hint');
      hint.textContent=helper();
      if(selector)panel.querySelector(selector)?.focus({preventScroll:true});
    };
    const explain=id=>{
      const recipe=E.content.recipes.find(r=>r.at(-1)===id);
      if(recipe?.length===4 && !E.triplesUnlocked(model)){
        const first=E.content.elements.slice(0,16);
        const remaining=first.filter(key=>!model.seen.has(key));
        const atlas=document.createElement('button');
        atlas.dataset.desk='shelf:first:'+remaining[0];
        atlas.textContent='В Атлас · '+(first.length-remaining.length)+' / '+first.length;
        hint.replaceChildren('Чтобы смешивать три карты, заполни первые три листа Атласа. ',atlas);
        return;
      }
      // A school name such as «Камень» can also be the name of an ingredient.
      const school=!recipe && model.seen.has(id)?window.AshVeil.signs[window.AshVeil.school(id)]+' · ':'';
      if(canReturn(model,id) && panel.querySelector('.w-action [data-dismiss-catalyst]')){
        hint.textContent=school+'Вернёшь карту в руку — она перестанет ускорять Кузню.';
        return;
      }
      hint.textContent=school+assistance(ctx,id,recipe);
      if(ctx.done || !model.seen.has(id))return;
      const items=quoteFor(ctx).cost;
      const item=items?.find(([key])=>key===id);
      const quick=item && quickRecipe(ctx,item,items);
      if(quick && !panel.querySelector('[data-desk="repeat:'+quick.count+':'+id+'"]')){
        const link=document.createElement('button');
        link.dataset.desk='repeat:'+quick.count+':'+id;
        link.textContent='К рецепту'+(quick.count>1?' ×'+quick.count:'');
        hint.append(' ',link);
      }
    };
    const rememberCost=()=>{
      const newGoal=!model.trackedWorld;
      if(!E.trackWorld(model,site.id,ctx.sparkCard))return;
      ctx.missingSpark=false;
      if(newGoal)emit('world-goal',{id:site.id});
      if(ctx.render)ctx.render();
      else ctx.persist?.();
    };
    panel.addEventListener('change',e=>{
      if(!e.target.matches('[data-w-spark]')||panel.classList.contains('w-asking'))return;
      ctx.sparkCard=e.target.value||undefined;
      if(model.trackedWorld===site.id)rememberCost();
      refresh('[data-w-spark]');
    });
    panel.addEventListener('click',e=>{
      const trigger=e.target.closest('button');
      if(!trigger)return;
      // Keep the discount on a detour for materials. Simply closing the map
      // or browsing other places still leaves the table unchanged.
      if(ctx.sparkCard && !model.trackedWorld &&
          trigger.matches('[data-desk^="repeat:"],[data-desk^="forge:"],[data-dismiss-catalyst]'))rememberCost();
      if(trigger.hasAttribute('data-w-collect')){
        e.stopPropagation();
        if(!panel.isConnected||panel.classList.contains('w-asking'))return;
        ctx.collect();
        refresh('.w-action button');
        return;
      }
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
        }else explain(id);
        return;
      }
      if(trigger.dataset.wReveal){
        const selected=panel.querySelector('.w-need[aria-expanded=true]');
        explain(trigger.dataset.wReveal);
        if(selected)focusNode(selected);
        return;
      }
      if(trigger.dataset.worldStart||trigger.dataset.upgradeSite) {
        // Keep the cost on screen. The actual debit still goes through table.js and E.
        e.stopPropagation();
        const upgrade=!!trigger.dataset.upgradeSite;
        const quote=quoteFor(ctx);
        if(!quote.ok){hint.textContent=quote.reason;return}
        const withSpark=!upgrade&&ctx.sparkCard;
        hint.textContent=(ctx.missingSpark?'Полная цена без искры · ':'Спишутся '+(withSpark?'1 искра и ':'')+'карты I ранга · ')+quote.cost.map(([id,n])=>ctx.names[id]+' ×'+n).join(', ');
        panel.classList.add('w-asking');
        const sparks=panel.querySelector('.w-sparks');
        if(sparks)sparks.hidden=true;
        panel.querySelectorAll('.w-need').forEach(x=>{x.disabled=true;x.setAttribute('aria-expanded','false')});
        panel.querySelector('.w-action').innerHTML=`<button class="secondary" data-world-return>Назад</button><button class="primary" ${upgrade?'data-upgrade-confirm':'data-world-confirm'}="${site.id}" ${withSpark?`data-spark-card="${ctx.sparkCard}"`:''} ${ctx.missingSpark?'data-full-price="true"':''}>${ctx.missingSpark?'Оплатить полностью':'Подтвердить'}</button>`;
        focusNode(panel.querySelector('[data-world-return]'));
      }
    });
    if(ctx.collect && hint && !ctx.done) {
      // Reuse the game clock. A detached panel owns no timer or global closure.
      panel.updateForge=()=>{
        if(panel.classList.contains('w-asking'))return;
        const clock=panel.querySelector('[data-w-release]');
        if(clock){
          const label=nextRelease(ctx,quoteFor(ctx).cost||site.cost);
          if(clock.textContent!==label)clock.textContent=label;
        }
        const now=readyTotal(model), current=currentStock();
        if(now===total && current===stock)return;
        total=now;
        if(current!==stock)return refresh();
        markReady(panel,model);
        const old=panel.querySelector('[data-w-collect]');
        if(old){
          old.textContent='Забрать из Кузни +'+total;
          return;
        }
        const recipe=panel.querySelector('.w-action [data-desk^="repeat:"]');
        if(recipe){
          if(!readyCopies(model,recipe.dataset.desk.split(':')[2]))return;
        }else if(!panel.querySelector('.w-action [data-world-goal],.w-action [data-close]'))return;
        const next=support(ctx,quoteFor(ctx).cost||site.cost);
        if(!next)return;
        panel.querySelector('.w-meta').innerHTML=goalButton(ctx);
        panel.querySelector('.w-action').innerHTML=next;
        if(!panel.querySelector('.w-need[aria-expanded=true]'))hint.textContent=helper();
      };
    }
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
    const target=ctx.E.trackedWorld(ctx.model);
    if(target?.id===site.id){
      ctx.sparkCard=target.sparkCard;
      ctx.missingSpark=target.missingSpark;
    }
    const route=road(ctx);
    const status=unlocked?rewards(ctx):'';
    const body=`<div class="w-view">
       ${titleBlock(ctx)}
       <section class="w-work">${workshop(ctx)}</section>
       ${status}
      </div>`;
    openPanel('Мир',body,'world-map-panel w-world'+(running?' w-running':'')+(done?' w-done':'')+(guiding(ctx)?' w-first':''));
    const p=document.querySelector('#overlay .w-world');
    p.querySelector('.panel-header h2').insertAdjacentHTML('afterend',route);
    attach(p,ctx);
    emit('world',{site:site.id});
  }
  world.story=function(ctx){
    const {site, model, places, openPanel, ui, emit}=ctx;
    const index=places.indexOf(site);
    const last=index===places.length-1, next=places[model.worldDone.length];
    const fresh=index===0&&firstRank(model);
    const cta = fresh?`<button class="primary" data-desk="shelf:rank">К повышению ${ui.icon('arrow')}</button>`:
      next?`<button class="primary" data-site="${next.id}">${next.name} ${ui.icon('arrow')}</button>`:
      '<button class="primary" data-close>К столу</button>';
    const advice=fresh&&model.veil?.tips!==false?`<p class="w-rank-note">В Атласе объедини четыре одинаковые карты I ранга${model.seen.has('gold')?' за одну золотую монету':''}. Получишь одну карту II ранга для новых рецептов.</p>`:'';
    const story=`<div class="w-view">
       ${titleBlock({...ctx,index,done:true,unlocked:true},true)}
       <section class="w-work">
         <h4>${last?'Мир обрёл форму':index===0?'Очаг зажжён':'Голос места'}</h4>
         <p class="w-tale">${window.AshStory?.places?.[index]?.after||site.story}</p>
         ${advice}
         <div class="w-action">${cta}</div>
         <button class="w-link" data-world-return>${ui.icon('world')} К местам</button>
       </section>
       ${rewards({...ctx,index,done:true},true)}
      </div>`;
    openPanel('Воспоминание',story,'w-world w-story'+(fresh&&model.veil?.tips!==false?' w-first':''));
    emit('world-story',{id:site.id});
  };
  world.art=art;
  world.update=()=>document.querySelector('#overlay .w-world')?.updateForge?.();
  window.ArchiveWorld=world;
})();
