/* View controller for the Legacy table. Selection, combat and inventory stay in their original engines. */
window.ArchiveDesk=function(api){
  'use strict';
  const {$,card,names:N,R,E,state,read,panel,render,close}=api;
  const practice=new URLSearchParams(location.search).get('learn')==='1';
  const paths={
    crest:'M18 1 32 26H4ZM18 35 4 10H32ZM18 5V31M6 18H30M18 11 22 18 18 25 14 18Z',
    table:'M4 20h16L12 4ZM5 9h14M12 2v3M5 18l-3 3m17-3 3 3M5 15h14',
    forge:'M12 2c1 6-5 7-4 12-2-1-2-3-2-4-7 12 13 17 13 4 0-5-3-6-3-6s1 3-1 4c1-5-3-10-3-10ZM12 14c-6 7 6 8 0 0Z',
    atlas:'M12 6Q6 2 2 5v15q5-3 10 0 5-3 10 0V5q-5-3-10 1v14M5 9l4 1m6 0 4-1',
    veil:'M12 1 22 12 12 23 2 12ZM5 12q7-9 14 0-7 9-14 0ZM12 9a3 3 0 1 1 0 6 3 3 0 1 1 0-6',
    world:'m2 6 6-3 8 3 6-3v15l-6 3-8-3-6 3ZM8 3v15m8-12v15M4 12l5-3 5 5 6-4',
    business:'M6 5h12l3 15H3ZM9 8V5a3 3 0 1 1 6 0v3M8 13h8',
    help:'M12 22A10 10 0 1 0 12 2a10 10 0 1 0 0 20ZM9 9a3 3 0 1 1 4 3q-1 .4-1 2M12 17v.3',
    sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
    mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
    tools:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 4h4v4H7ZM13 10h4v4h-4ZM7 16h4v4H7Z',
    next:'M8 4l8 8-8 8',prev:'M16 4l-8 8 8 8',
    quill:'M3 21 17 7M7 17C7 8 14 3 22 2c-1 4-2 7-5 10l-5 1 2 2q-4 3-7 2Z',
    tick:'M4 13l5 5L20 6',swap:'M3 8h17l-5-5m6 13H4l5 5',spark:'M12 1l2 8 8 3-8 2-2 9-2-9-8-2 8-3Z'
  };
  const icon=k=>'<svg aria-hidden="true" class="d-icon" viewBox="0 0 '+(k==='crest'?'36 36':'24 24')+'" fill="none" stroke="currentColor" stroke-width="'+(k==='crest'?1.25:1.55)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
  const btn=(key,text,cl='secondary')=>'<button class="'+cl+'" data-desk="'+key+'">'+text+'</button>';
  const tool=(key,label,glyph)=>'<button data-desk="'+key+'" class="d-tool" aria-label="'+label+'" title="'+label+'">'+icon(glyph)+'</button>';
  const brow=x=>'<div class="d-brow">'+x+'</div>';
  const copy=t=>'<p class="d-copy">'+t+'</p>';
  const put=(n,html)=>{if(n.dataset.content!==html){n.innerHTML=html;n.dataset.content=html}};
  const insert=(where,position,html)=>$(where).insertAdjacentHTML(position,html);
  const el=(parent,child)=>$(parent).append($(child));
  const guided=()=>state().veil.tips!==false;
  const first=()=>document.body.classList.contains('apprentice');
  let tab='known',query='',fromShelf=false,coach=0,filter='';
  const phases=['Открытие','Кузня','Поход','Школы','Трофей','Ранг','Дела','Финал'];
  const stages=[
    ['Соедини стихии','Нажми на две разные карты. Для первой пробы возьми Огонь и Землю. Нажми «Соединить». Открытие останется в Атласе, а ингредиенты спишутся.'],
    ['Пусть Кузня делает копии','Для первого запуска нужны 4 одинаковые карты. Три сгорят, четвёртая останется в Кузне и будет давать копии. Сменишь источник — карта вернётся в руку. Чтобы начать, нажми на огонёк на карте.'],
    ['Переживи встречу','Собери от трёх до пяти разных карт. Выбери одну, посмотри прогноз, затем подтверди ход. Победи стража, пока горит лампа. Сыгранная копия сгорит, кроме багровой на первом ходу.'],
    ['Читай карту слева направо','Под картой указаны школа, урон и запас. Нажми на значки, чтобы узнать эффект карты. Попадание в слабость стража добавляет 2 урона.'],
    ['Забрать или рискнуть','За каждого стража получишь искру. Ею можно разжечь Кузню или вдвое сократить расход одного материала в Мире. Две победы за поход дают багровую карту. На первом ходу она наносит ещё 1 урон и не сгорает. Если проиграешь, добыча похода пропадёт.'],
    ['Усиль карту','В Мире создай Первый очаг. В Атласе открой карту и нажми «Повысить карты». Четыре копии I ранга дадут одну II ранга. В Кузне стихия II ранга даёт копии I и II. Минимум раз за восемь циклов выпадет II. Мост и Обсерватория откроют III и IV.'],
    ['Трать с умом','Открой карту Золото, чтобы брать заказы и продавать излишки в Делах. Сравни награду с ценой карт. Золото понадобится для повышения ранга.'],
    ['Собери Архив','Верни свет в 12 мест, победи 9 стражей и открой все 55 карт. Каждая шкала на столе ведёт к своей цели. Когда все три заполнятся, откроется эпилог.']
  ];
  $('.brand .seal').innerHTML=icon('crest');
  insert('.topbar','beforeend','<div class="d-tools">'+(practice?btn('leave','К партии','d-text'):tool('sound','Выключить звуки','sound'))+'</div>');
  el('.d-tools','#help');el('.d-tools','#settings-open');
  $('#help').innerHTML=icon('help');$('#help').setAttribute('aria-label','Обучение и правила');
  $('#help').title='Обучение и правила';
  $('#settings-open').hidden=practice;
  $('#progress-open').hidden=true;
  insert('.navigation','afterbegin',btn('table',icon('table')+'Стол','d-tab'));
  for(const [id,k,name] of [['atlas','atlas','Атлас'],['world','world','Мир'],['business','business','Дела']])$('#nav-'+id).innerHTML=icon(k)+name;
  insert('#table','afterbegin','<section class="d-opening" aria-live="polite"></section>');
  insert('.production','beforeend','<div class="d-smith"></div>');
  insert('.ritual','beforebegin','<aside class="d-mission"></aside>');
  insert('.ritual','afterbegin','<div class="d-alchemy">'+brow('Алхимический стол')+'</div>');
  insert('.hand-heading','beforeend','<div class="d-actions"><input id="d-search" type="search" aria-label="Поиск в руке" placeholder="Поиск" maxlength="35">'+tool('left','Предыдущие карты','prev')+tool('right','Следующие карты','next')+'</div>');
  el('.d-actions','#journal-open');
  insert('#table','beforeend','<div class="d-intro-end"></div>');
  el('.production','#catalyst-mount');
  document.body.classList.toggle('practicing',practice);
  function layout(){
    const s=state(),v=s.veil,early=guided()&&s.seen.size===4&&!s.worldDone.length&&s.stock.fire[0]&&s.stock.earth[0];
    document.body.classList.toggle('apprentice',!!early);
    const target=v.run?.phase==='camp'?'Добыча':v.run?'Поход':'Завеса';
    $('#nav-table').innerHTML=icon('veil')+target;
    $('#nav-world').hidden=false;
    $('#nav-table').title='Сражайся за части имени и искры';
    $('#nav-world').title='Восстанови дорогу домой и открой ранги';
    $('#nav-atlas').innerHTML=icon('atlas')+'Атлас <small>'+s.seen.size+'</small>';
    $('#journal-open').innerHTML=icon('quill');$('#journal-open').title='Журнал опытов';
    $('#settings-open').innerHTML=icon('tools');
    $('.brand small').innerHTML=first()?(practice?'Учебная партия':'За Завесой'):btn('story',(practice?'Тренировка · ':'')+'Дорога домой '+icon('next'),'e-story');
    $('.forge-mark').innerHTML=btn('coach:1',icon('forge')+'Кузня','e-key');
    $('#collect span').textContent='Забрать';
    $('#recipe-tip').innerHTML=icon('help');
    $('#recipe-tip').title='Загадка о рецепте';
    $('#hand-instruction').innerHTML=emblem('hit')+' Урон　'+emblem('stock')+' Запас　·　Нажми на значки под картой';
    $('.hand-heading h1').innerHTML='<button class="e-key" data-desk="coach:3" aria-label="Рука · обозначения карт">Рука '+icon('help')+'</button>';
    if(!practice)audioLabel();
    const catalyst=$('[data-catalyst-help]');
    if(catalyst&&!$('.catalyst-seat.locked'))catalyst.innerHTML=icon('spark')+'Помощник';
    for(const [i,src] of s.sources.entries()){
      const n=$('[data-source="'+i+'"]');
      const pick=n.querySelector('[data-inspect]');
      if(pick){pick.removeAttribute('data-inspect');pick.dataset.desk='forge:'+i;pick.title='Сменить источник'}
      n.insertAdjacentHTML('beforeend',btn('forge:'+i,N[src.id]+icon('swap'),'d-change'));
    }
    document.querySelectorAll('.source-vacant:not(.locked)').forEach(n=>n.dataset.desk='forge:'+n.dataset.source);
    $('.d-smith').innerHTML=v.cleared?btn('coach:1',icon('forge')+' +'+Math.min(9,v.cleared)*15+'%','d-text')+btn('coach:4',emblem('spark')+' Искры · '+sparks(),'d-text'):
      btn('coach:1',guided()?'Новый источник · 3 на розжиг + 1 в Кузню':'Как запустить Кузню?','d-text');
    for(const tile of document.querySelectorAll('.hand .stack')){
      const c=tile.querySelector('[data-hand]'),id=c.dataset.hand;
      if(s.stock[id].filter(Boolean).length<2)tile.classList.add('one-tier');
      tile.dataset.id=id;
      const q=Number(c.dataset.q),n=s.stock[id][q];
      const count=tile.querySelector('.quantity');
      if(!first()&&api.expedition?.badges){
        const hint=api.expedition.desc({id,q})+' В руке '+n+'. Нажми на значки для осмотра.';
        if(count)count.outerHTML='<button data-desk="glance:'+id+':'+q+'" class="e-peek" aria-label="Свойства · '+N[id]+'. '+hint+'" title="'+hint+'">'+api.expedition.badges({id,q},n)+'</button>';
        const wake=tile.querySelector('[data-awake-open]');
        if(wake){
          const stock=s.stock[id].reduce((a,v)=>a+v,0);
          wake.innerHTML=icon('forge')+'<span>'+Math.min(stock,4)+'/4</span>';
          wake.classList.toggle('e-can',stock>=4||sparks()>0);
          wake.title='Открыть производство · '+stock+' из 4'+(sparks()?' или за искру':'');
          wake.setAttribute('aria-label','Пробудить '+N[id]+'. '+wake.title);
        }
      }

      tile.insertAdjacentHTML('beforeend','<span class="d-cardname">'+N[id]+'</span>');
    }
    $('#d-search').hidden=$('#hand-rail').childElementCount<8;
    if($('#d-search').hidden){filter='';$('#d-search').value=''}
    filterHand();
    route(s,v);
    $('.d-intro-end').innerHTML=btn('skip','Пропустить обучение','d-text');
    requestAnimationFrame(arrows);
  }
  function route(s,v){
    const boss=AshVeil.boss(v),run=v.run,done=s.worldDone.length,found=s.seen.size;
    const complete=v.cleared>=9&&done>=E.content.world.length&&found>=ordered.length;
    const steps=[
      ['veil','Стражи',Math.min(v.cleared,9),9],
      ['world','Места',done,E.content.world.length],
      ['atlas','Атлас',found,ordered.length]
    ];
    let title=boss.title,art=boss.image,next='За Завесу',key='veil',tag='Страж '+(boss.index+1)+' из 9';
    let detail=!v.cleared?'Верни часть имени и добудь искру.':v.cleared<9?'Следующая часть имени · слабость — '+AshVeil.signs[boss.weak[0]]+'.':'Добудь искры для восстановления Мира.';
    if(run){
      next='Продолжить';tag='Поход';
      if(run.phase==='camp'){title='У костра';detail='Забери добычу или рискни ею.'}
      else if(run.phase==='lost'){title='Лампа погасла';detail='Смени тактику и начни новый поход.'}
      else detail='Бой приостановлен. Твой ход.';
    }else if(complete){
      tag='Эпилог';title='Ива ждёт';detail='Ты слышишь три удара в переплёт.';next='Прочесть финал';key='ending';art='phoenix';
    }else if(found===4){
      tag='Первый опыт';title='Пробуди Завесу';detail='Соедини две разные стихии.';next='Обучение';key='help';
    }else if((guided()&&v.cleared&&!done&&!s.worldJob)||(v.cleared>=9&&done<steps[1][3])){
      tag='Мир';title=E.content.world[done].name;art=done?'golem':'fire';key='world';next='Открыть Мир';
      detail=!done?'Разожги очаг, чтобы открыть ранг II.':'Верни свет во все места Архива.';
    }else if(guided()&&done&&!Object.values(s.records).some(q=>q>0)){
      tag='Атлас';title='Второй ранг';art='lava';next='Открыть Атлас';key='atlas';
      detail='Повысь ранг карты из четырёх копий.';
    }else if(v.cleared>=9&&found<ordered.length){
      tag='Атлас';title='Утраченные листы';detail='Собери образы дома, чтобы вывести Иву.';next='Искать в Атласе';key='atlas';art='moon';
    }
    const target=!run&&E.content.world.find(place=>place.id===s.trackedWorld&&!s.worldDone.includes(place.id));
    if(target){
      key='world';art=target.cost.at(-1)[0];title=target.name;tag='Твоя цель';next='В Мир';
      detail=target.cost.every(([id,n])=>s.stock[id][0]>=n)?'Запас собран. Открой Мир.':'Собери карты I ранга.';
    }
    const progress=target?target.cost.map(([id,n])=>{
      const count=Math.min(s.stock[id][0],n);
      return btn('world','<span>'+N[id]+'</span><i style="--part:'+100*count/n+'%;--segments:'+Math.min(10,n)+'"></i><b>'+count+' / '+n+'</b>','d-meter d-world d-cost');
    }).join(''):steps.map(([k,label,value,total])=>btn(k,icon(k)+'<span>'+label+'</span>'+
      '<i style="--part:'+100*value/total+'%;--segments:'+Math.min(total,12)+'"></i><b>'+value+' / '+total+'</b>','d-meter d-'+k)).join('');
    put($('.d-mission'),'<div class="d-scene" aria-hidden="true">'+api.artMarkup(art)+'</div><div class="d-brief">'+
      (target?'<button class="d-unpin" data-desk="untrack" aria-label="Снять цель" title="Снять цель">×</button>':'')+brow(tag)+'<h2>'+title+'</h2>'+copy(detail)+btn(key,next+icon('next'),'d-forward')+'</div><div class="d-road">'+progress+'</div>');
  }
  function ending(){
    const s=state();
    if(s.veil.cleared<9||s.worldDone.length<E.content.world.length||s.seen.size<ordered.length)return;
    api.tone(3,'home','phoenix');
    panel('Последний лист','<div class="d-coda">'+brow('Эпилог')+'<h2>Имя хранителя</h2>'+
      copy('В обложку стучат трижды. Веди домой. Ты вписываешь девять букв своего имени в последнюю строку, и переплёт поддаётся.')+
      copy('По мосту идут люди с узлами. Последней выходит Ива и кладёт в твою ладонь глиняную птицу. «Одной не хватало, — говорит она. — Твоей».')+
      '<div>'+icon('veil')+' 9 / 9　'+icon('world')+' 12 / 12　'+icon('atlas')+' 55 / 55</div></div>'+
      copy('Походы продолжаются. Собрано багровых карт — '+s.veil.red.length+' из '+ordered.length+'.')+
      '<div class="panel-actions"><button class="secondary" data-close>К столу</button>'+btn('veil','Новый поход','primary')+'</div>','d-ending');
  }
  let promoTier=0;
  function showTier(tier){
    promoTier=tier;
    for(const n of document.querySelectorAll('.promotion-row'))n.hidden=+n.dataset.promotionForm!==tier;
    for(const n of document.querySelectorAll('.p-switch button'))n.setAttribute('aria-pressed',String(n.dataset.desk==='upgrade:'+tier));
    const id=$('.p-switch').dataset.card;
    $('.p-example').innerHTML=card(id,tier,'disabled')+'<span>× '+(4+tier)+icon('next')+'</span>'+card(id,tier+1,'disabled');
    window.ArchiveAssets.check();
  }
  function promotion(id,backQ,preserve){
    const s=state();
    if(!preserve){
      const available=[0,1,2].filter(q=>E.promotion(s,id,q).ok);
      promoTier=available.includes(backQ)?backQ:available[0]??Math.min(2,backQ);
    }
    const label=preserve?'Ранг повышен. '+N[id]+' '+R[promoTier+1]+' в руке.':
      E.content.elements.includes(id)?'В Кузне новая карта даёт копии своего ранга или ниже.':'Каждый ранг усиливает удар на 2.';
    $('.promotion-intro').outerHTML='<div class="p-example"></div>'+copy(label)+
      '<div class="p-switch" data-card="'+id+'">'+[0,1,2].map(n=>btn('upgrade:'+n,R[n]+' → '+R[n+1])).join('')+'</div>';
    if(fromShelf)$('.promotion-panel .panel-actions [data-close]').textContent='В Атлас';
    showTier(promoTier);
  }
  function audioLabel(){
    const active=read().sound,button=$('[data-desk=sound]');
    if(!button)return;
    button.title=active?'Выключить эффекты':'Включить эффекты';
    button.setAttribute('aria-label',button.title);
    button.innerHTML=icon(active?'sound':'mute');
  }
  function filterHand(){
    let count=0;
    for(const tile of document.querySelectorAll('.hand .stack')){
      tile.hidden=!N[tile.dataset.id].toLowerCase().includes(filter);
      if(!tile.hidden)count++;
    }
    $('.hand .d-none')?.remove();
    if(!count)insert('#hand-rail','beforeend','<span class="d-none">'+(filter?'Карт с таким именем нет':'Забери копии из Кузни')+'</span>');
    requestAnimationFrame(arrows);
    window.ArchiveAssets.check();
  }
  function arrows(){
    let rail=$('#hand-rail'),max=rail.scrollWidth-rail.clientWidth;
    for(let k of ['left','right']){
      let b=$('[data-desk='+k+']');
      b.hidden=max<2;b.disabled=k==='left'?rail.scrollLeft<2:rail.scrollLeft>=max-2;
    }
    $('#scroll-lane').style.visibility=max>2?'visible':'hidden';
    api.updateScroll();
  }
  $('#hand-rail').addEventListener('scroll',arrows,{passive:true});
  window.addEventListener('resize',arrows);
  $('#d-search').addEventListener('input',e=>{filter=e.target.value.toLowerCase().trim();filterHand()});
  function toggle(id,q){
    const {inputs,busy}=read();
    if(busy)return true;
    const i=inputs.findIndex(c=>c?.id===id&&c.q===q);
    if(i<0)return false;
    api.remove(i);return true;
  }
  function update(){
    const s=state(),{inputs,busy}=read(),used=inputs.filter(Boolean);
    const ready=used.length===inputs.length;
    const quote=ready?E.quote(s,used):null;
    document.body.classList.toggle('d-ready',ready);
    $('.d-tab').setAttribute('aria-current','page');
    for(const tile of document.querySelectorAll('.hand .stack')){
      const order=used.findIndex(c=>c.id===tile.dataset.id);
      tile.classList.toggle('d-selected',order>=0);
      tile.querySelector('[data-hand]').setAttribute('aria-pressed',String(order>=0));
      tile.classList.toggle('d-advice',first()&&(!used.length&&tile.dataset.id==='fire'||used.length===1&&tile.dataset.id===(used[0].id==='fire'?'earth':'fire')));
    }
    if(first()){
      const x=used[0]?.id,idx=Math.min(2,used.length);
      const note=ready?'Обе стихии выбраны. Нажми «Соединить».':x?x==='fire'?'Теперь добавь Землю, чтобы создать Лаву.':'Попробуй добавить Огонь.':'Выбери Огонь или другую стихию.';
      const story=['Ты — хранитель Архива. После пожара твоя сестра Ива осталась за Завесой.','Твоё имя открывает путь к Иве. Девять стражей разделили его между собой.','В переплёте что-то стучит. Создай карту, и первый страж услышит тебя.'][idx];
      put($('.d-opening'),brow(practice?'Тренировка':'Пролог')+'<h1>Верни Иву домой</h1>'+copy(story)+'<div class="d-steps">'+[0,1,2].map(n=>'<i class="'+(idx>=n?'lit':'')+'"></i>').join('')+'</div><div class="d-tutor">'+(busy?'Идёт слияние…':note)+'</div>');
      $('#craft').textContent=busy?'Слияние…':ready?'Соединить':idx?'Выбери вторую карту':'Выбери первую карту';
      if(ready&&(!quote.ok||!quote.id))$('#craft').disabled=true;
    }else{
      const hint=$('#recipe-hint');
      if(!used.length)hint.textContent=inputs.length===3?'Выбери три ингредиента':guided()?'Выбери две карты из руки':'Выбери карты из руки';
      if(guided()&&used.length===1&&used[0].id==='lava'&&!s.seen.has('stone'))hint.textContent='Попробуй остудить Лаву. Чем её можно залить?';
      if(guided()&&used.length===1&&used[0].id==='stone'&&!s.seen.has('metal'))hint.textContent='Для Металла нужен жар. Один ингредиент должен быть ранга III.';
      if(ready&&quote?.ok&&!quote.id)hint.textContent='Неизвестная пара. При неудаче карты сгорят.';
      if(ready&&quote?.ok&&quote.id&&!s.seen.has(quote.id))hint.textContent='Стихии откликаются. Это новое открытие.';
      if(busy)hint.textContent='Слияние…';
      for(const [i,node] of document.querySelectorAll('[data-slot]').entries()){
        if(!inputs[i]&&!node.querySelector('.d-slot'))node.innerHTML='<span class="d-slot">'+icon('spark')+'<small>'+['I','II','III'][i]+'</small></span>';
      }
    }
  }
  function beforeCraft(){

    if(matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('still-table'))return;
    if(first()){
      const chosen=[...document.querySelectorAll('.d-selected .card')];
      const rects=chosen.map(c=>c.getBoundingClientRect());
      chosen.forEach((c,i)=>{
        const x=innerWidth/2-rects[i].left-rects[i].width/2,y=innerHeight/2-rects[i].top-rects[i].height/2;
        c.animate([{transform:'none'},{transform:'translate('+x+'px,'+y+'px) rotate('+(i?8:-8)+'deg)',filter:'brightness(1.7)',offset:.73},{transform:'translate('+x+'px,'+y+'px) scale(.4)',filter:'brightness(4)',opacity:0}],{duration:860,easing:'ease-in',fill:'forwards'});
      });
    }
  }

  function help(){
    const [title,detail]=stages[coach];
    const helpMarks=coach===3?
      '<div class="e-legend">'+[['hit','Базовый урон карты. В бою учтены бонусы.'],['stock','Копии этого ранга в руке.'],['lamp','Лампа — твоя жизнь. На нуле поход окончен.'],[0,'Пламя наносит больше урона.'],[1,'Камень блокирует до 3 урона.'],[2,'Влага восстанавливает до 2 делений лампы.'],[3,'Ветер усиливает следующий удар на 3.']].map(([k,t])=>'<span>'+emblem(k)+t+'</span>').join('')+'</div>':
      coach===1?'<div class="e-legend"><span>'+icon('forge')+' Число под картой показывает, сколько из четырёх копий уже есть.</span><span>'+emblem('spark')+' Одна искра заменит три расходные копии.</span></div>':
      coach===0||coach===7?btn('story','Зачем идти за Завесу? '+icon('next'),'d-text'):
      coach===4&&state().veil.cleared>=9?copy('В Атласе можно нанести багровый оттиск на открытую карту за три искры.'):'';

    panel('Обучение','<div class="d-tabs">'+phases.map((p,i)=>btn('coach:'+i,p,i===coach?'active':'')).join('')+'</div>'+
      '<div class="d-lesson">'+brow('Урок '+(coach+1)+' из '+stages.length)+'<h3>'+title+'</h3>'+copy(detail)+helpMarks+'</div>'+
      '<div class="d-controls">'+btn('tips',guided()?'Убрать подсказки':'Включить подсказки','d-text')+
      (coach<stages.length-1?btn('coach:'+(coach+1),'Дальше '+icon('next'),'primary'):'<button data-close class="primary">Понятно</button>')+'</div>'+
      '<div class="d-replay">'+copy(practice?'Учебная партия идёт отдельно. При выходе ты вернёшься к своему сохранению.':'Пройди слияние и бой без риска для своей коллекции. Учебная партия не сохраняется.')+
      btn(practice?'leave':'practice',practice?'К своей партии':'Начать тренировку')+'</div>','d-guide');
  }
  // One spread at a time. Searching never exposes undiscovered names.
  const volumes=E.content.sets, ordered=volumes.flatMap(g=>g.cards);
  let page=0,highlight='',grade=0,swipeX=0,swipeY=0;
  function shelf(){
    const s=state();
    fromShelf=false;
    const tabs=[['known','Открытые'],['all','Все'],['red','Багровые']];
    panel('Атлас <small>'+s.seen.size+' / '+ordered.length+'</small>',
      '<div class="b-tools"><div class="d-tabs">'+tabs.map(([k,t])=>btn('shelf:'+k,t,tab===k?'active':'')).join('')+'</div>'+
      '<input type="search" id="d-find" maxlength="35" placeholder="Поиск" aria-label="Поиск в Атласе"></div>'+
      '<div class="b-wrap"><div class="b-spread"></div></div><div class="b-bottom"></div>','d-shelf');
    $('#d-find').value=query;
    $('#d-find').oninput=e=>{query=e.target.value;page=0;highlight='';drawBook()};
    const pane=$('.b-wrap');
    pane.addEventListener('touchstart',e=>{swipeX=e.touches[0].clientX;swipeY=e.touches[0].clientY},{passive:true});
    pane.addEventListener('touchend',e=>{
      const dx=e.changedTouches[0].clientX-swipeX,dy=e.changedTouches[0].clientY-swipeY;
      if(Math.abs(dx)>58&&Math.abs(dx)>Math.abs(dy)*1.8)turnPage(dx<0?1:-1);
    },{passive:true});
    drawBook();
  }
  function bookPages(){
    const s=state(),find=query.trim().toLowerCase().replaceAll('ё','е');
    const cards=ordered.filter(id=>{
      if(tab==='known'&&!s.seen.has(id)||tab==='red'&&!s.veil.red.includes(id))return false;
      return !find||s.seen.has(id)&&N[id].toLowerCase().replaceAll('ё','е').includes(find);
    });
    if(tab==='all'&&!find)return volumes;
    const pages=[];
    for(let i=0;i<cards.length;i+=6)pages.push({name:find?'Найденные карты':tab==='red'?'Багровые оттиски':'Моя коллекция',cards:cards.slice(i,i+6)});
    return pages;
  }
  function turnPage(dir){
    const pages=bookPages();
    if(page+dir<0||page+dir>=pages.length)return;
    page+=dir;highlight='';grade=0;
    drawBook(dir);
  }
  document.addEventListener('keydown',e=>{
    if(!$('.d-shelf')||e.target.matches('input,select')||e.altKey||e.ctrlKey)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();turnPage(e.key==='ArrowRight'?1:-1)}
  });
  const bar=(n,max,label)=>'<span class="b-bar" role="progressbar" aria-label="'+label+'" aria-valuenow="'+n+'" aria-valuemin="0" aria-valuemax="'+max+'"><i style="width:'+Math.min(100,n*100/max)+'%"></i></span>';
  function drawBook(dir=0){
    const s=state(),sheets=bookPages(),book=$('.b-spread'),foot=$('.b-bottom');
    page=Math.max(0,Math.min(page,sheets.length-1));
    const set=sheets[page],ids=set?.cards||[],known=ids.filter(id=>s.seen.has(id));
    const hero=ids.includes(highlight)&&s.seen.has(highlight)?highlight:known.at(-1);
    const description=tab==='red'?(s.veil.cleared>=9?'Две победы за поход или 3 искры на открытой карте.':'Две победы за поход. Первым ходом — +1 урон без потери карты.'):'Выбери карту для осмотра и повышения ранга.';
    const sub=hero?E.content.lore[hero]||N[hero]:set?'В каждой рубашке спрятана загадка. Открой её, чтобы найти рецепт.':description;
    const featured=hero?card(hero,s.records[hero]||0,'data-desk="hero:'+hero+'"'):icon('crest');
    const front='<div class="b-page b-left"><div class="b-front">'+featured+'</div><h3>'+(hero?N[hero]:'Пепельный архив')+'</h3><p>'+sub+'</p></div>';
    const setMode=!!set?.id;
    const rank=setMode?E.setRank(s,set):-1;
    const n=setMode?ids.filter(id=>(s.records[id]??-1)>=grade).length:tab==='red'?s.veil.red.length:s.seen.size;
    const max=setMode?ids.length:ordered.length;
    const reward=setMode?'<div class="b-rewards">'+R.map((r,q)=>'<button data-desk="reward:'+q+'" aria-label="Бонус собрания ранга '+r+'" aria-pressed="'+(q===grade)+'">'+r+(q<=rank?' ✓':'')+'</button>').join('')+'</div><small>'+(rank>=grade?'Получено · ':'За набор · ')+E.bonusText(set,grade)+'</small>':
      '<small>'+(tab==='red'?description:s.veil.cleared>=9&&s.veil.red.length<s.seen.size?'Оттиск на карте · цена 3 искры':'Коснись карты для осмотра')+'</small>';
    const plates=ids.map(id=>{
      if(!s.seen.has(id))return '<div class="b-entry">'+btn('hint:'+id,icon('crest')+'<span>Загадка</span>','b-locked')+'</div>';
      const best=s.records[id]||0;
      return '<div class="b-entry '+(best<grade&&setMode?'b-faint':'')+'" data-plate="'+id+'">'+card(id,best,'data-desk="look:'+id+'"')+'<span class="b-count" aria-label="Копий всех рангов">'+emblem('stock')+s.stock[id].reduce((a,v)=>a+v,0)+'</span></div>';
    }).join('');
    const empty=query?'Нет совпадений':tab==='red'?'Здесь будут храниться багровые карты':'Открой карту за столом';
    const right='<div class="b-page b-right"><h3>'+(set?.name||'Атлас')+'</h3>'+
      '<div class="b-grid" data-count="'+ids.length+'">'+(plates||'<div class="b-empty">'+icon('crest')+'<strong>'+empty+'</strong></div>')+'</div>'+
      '<div class="b-info"><div class="b-meter">'+bar(n,max,'Прогресс собрания')+'<b>'+n+' / '+max+'</b></div>'+reward+'</div></div>';
    if(dir&&book.lastElementChild&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.body.classList.contains('still-table')){
      const clone=book.children[dir>0?1:0].cloneNode(true);
      clone.inert=true;clone.classList.add('b-turn');
      $('.b-wrap').append(clone);
      const anim=clone.animate([{transform:'rotateY(0)',opacity:1},{transform:'rotateY('+(-dir*83)+'deg)',opacity:.82,offset:.77},{transform:'rotateY('+(-dir*100)+'deg)',opacity:0}],{duration:380,easing:'ease-in-out'});
      anim.onfinish=()=>clone.remove();
    }
    book.innerHTML=front+right;
    const select=sheets.length?'<select aria-label="Оглавление">'+sheets.map((v,i)=>'<option value="'+i+'" '+(i===page?'selected':'')+'>'+(setMode?v.name:'Лист '+(i+1)+' из '+sheets.length)+'</option>').join('')+'</select>':'';
    foot.innerHTML='<button data-desk="prevPage" aria-label="Назад" '+(page?'':'disabled')+'>'+icon('prev')+'</button>'+
      select+'<button data-desk="nextPage" aria-label="Дальше" '+(page+1<sheets.length?'':'disabled')+'>'+icon('next')+'</button>';
    if(foot.querySelector('select'))foot.querySelector('select').onchange=e=>turnPage(+e.target.value-page);
    book.querySelectorAll('[data-plate]').forEach(tile=>{
      const preview=()=>{
        const id=tile.dataset.plate;
        if(!$('.b-left')||highlight===id||matchMedia('(max-width:740px)').matches)return;
        highlight=id;
        $('.b-front').innerHTML=card(id,s.records[id]||0,'data-desk="hero:'+id+'"');
        $('.b-left h3').textContent=N[id];$('.b-left p').textContent=E.content.lore[id]||N[id];window.ArchiveAssets.check();
      };
      tile.onpointerenter=e=>{if(e.pointerType==='mouse')preview()};tile.onfocusin=preview;
    });
    window.ArchiveAssets.check();
  }
  function forge(i){
    const s=state();
    const list=[...new Set([...LabCatalog.elements,'life'])].flatMap(id=>s.stock[id].map((n,q)=>{
      if(!n)return '';
      return '<div>'+card(id,q,'data-desk="source:'+i+':'+id+':'+q+'"')+'<span>'+N[id]+' '+R[q]+'</span><small>'+(s.awake.has(id)?'В руке '+n:'Розжиг · '+Math.min(4,s.stock[id].reduce((a,v)=>a+v,0))+'/4')+'</small></div>';
    })).join('');
    panel('Источник Кузни',copy('Выбери источник. Копии могут быть рангом ниже. Для нового вида нужно 4 карты или 1 карта и искра.')+
      '<div class="d-grid">'+(list||copy('Забери готовые копии, чтобы поставить их в Кузню.'))+'</div>','d-forge');
  }
  function handle(b){
    if(b.hasAttribute('data-hint-table')||b.dataset.veil||b.dataset.awakeOpen)fromShelf=false;
    const command=b.dataset.desk||(b.id==='nav-atlas'?'atlas':'');
    if(!command)return false;
    if(read().busy||!b.isConnected)return true;
    const [action,a,id,q]=command.split(':');
    switch(action){
      case 'story':chronicle();break;
      case 'install':awaken(+a,id,+q);break;
      case 'repeat':api.prepareCopies(id,+a);break;
      case 'imprint':{
        if(!read().saveBlocked&&AshVeil.imprint(state(),a)){
          api.persist();
          render();
          api.inspect(a,+id);
          api.tone(+id,'new',a);
        }
        break;
      }
      case 'glance':fromShelf=false;api.inspect(a,+id);break;
      case 'sound':api.sound();audioLabel();break;
      case 'table':api.clear();break;
      case 'skip':state().veil.tips=false;api.persist();render();break;
      case 'tips':state().veil.tips=!guided();api.persist();render();help();break;
      case 'coach':coach=+a;help();break;
      case 'help':coach=0;help();break;
      case 'leave':location.replace('game.html');break;
      case 'practice':api.persist();location.assign('game.html?learn=1');break;
      case 'left':case 'right':$('#hand-rail').scrollBy({left:(action==='left'?-1:1)*$('#hand-rail').clientWidth*.75,behavior:'smooth'});break;
      case 'forge':forge(+a);break;
      case 'source':close();api.replaceSource(+a,id,+q);break;
      case 'world':api.world();break;
      case 'veil':api.openVeil();break;
      case 'flip':api.flip();break;
      case 'atlas':tab='all';query='';page=0;grade=0;highlight='';shelf();break;
      case 'shelf':tab=a;page=0;grade=0;query='';highlight='';shelf();break;
      case 'prevPage':turnPage(-1);break;
      case 'nextPage':turnPage(1);break;
      case 'reward':grade=+a;drawBook();break;
      case 'ending':ending();break;
      case 'upgrade':showTier(+a);break;
      case 'hero':case 'look':case 'hint':
        fromShelf=true;highlight=a;
        if(action!=='hint')api.inspect(a,state().records[a]||0);else api.recipeHint(a);break;
      case 'untrack':api.untrack();break;
      default:return false;
    }
    return true;
  }
  function goBack(){
    if(!fromShelf)return false;
    fromShelf=false;
    if(!$('.inspector,.hint-panel,.promotion-panel'))return false;
    shelf();return true;
  }
  function panelReady(){
    if(practice&&$('.v-camp [data-veil="world"]')){
      insert('.v-camp','beforeend','<div class="d-finish">'+copy('Тренировка пройдена. Продолжи здесь, чтобы опробовать ранги, или вернись к своей партии.')+btn('leave','Завершить тренировку','d-text')+'</div>');
    }
  }
  const makes=id=>E.content.elements.includes(id)||id==='life';
  const sparks=()=>state().veil.sparks||0;
  const emblem=k=>api.expedition.icon(k);
  function awaken(slot,id,q){
    const s=state(),quote=E.awakening(s,id,q,slot);
    if(!quote.cost)return;
    const available=s.stock[id].reduce((n,x)=>n+x,0),ready=quote.missing===0;
    const spark=E.awakening(s,id,q,slot,true);
    const spare=Array.from({length:3},(_,i)=>quote.cost[i]===undefined?
      '<span class="e-absent">'+icon('spark')+'</span>':card(id,quote.cost[i],'disabled')).join('');
    const button=(how,label,on)=>'<button class="'+(how==='copies'&&ready||how==='spark'&&!ready?'primary':'secondary')+
      '" data-awake="'+slot+'" data-id="'+id+'" data-q="'+q+'" data-pay="'+how+'" '+(on?'':'disabled')+'>'+label+'</button>';
    const sources=Array.from({length:Math.min(s.sources.length+1,s.thirdUnlocked?3:2)},(_,i)=>{
      const source=s.sources[i];
      return '<button class="secondary" data-desk="install:'+i+':'+id+':'+q+'" aria-pressed="'+(slot===i)+'">'+
        (source?N[source.id]+' '+R[source.q]:'Свободно')+'</button>';
    }).join('');
    fromShelf=false;
    panel('Кузня · '+N[id],'<p class="e-intent">Создать карту можно сразу. Для автоматических копий нужен источник.</p>'+
      '<div class="e-cost"><div><div>'+card(id,q,'disabled')+'</div><strong>1 в Кузню</strong></div>'+
      '<b>+</b><div><div>'+spare+'</div><strong>3 на розжиг</strong></div></div>'+
      '<div class="e-balance"><span>В руке '+Math.min(available,4)+' из 4</span><span>'+emblem('spark')+' Искры · '+sparks()+'</span></div>'+
      copy('Вместо трёх карт можно отдать одну искру за победу над стражем. Повторный запуск бесплатный.')+
      (!ready?btn('repeat:'+quote.missing+':'+id,'Ещё '+quote.missing+' · К рецепту '+icon('next'),'d-text'):'')+
      (ready||sparks()?'<div class="e-slots"><strong>Куда поставить источник?</strong><div>'+sources+'</div>'+
        '<small>Заберём готовые карты и вернём прежний источник в руку.</small></div>'+
        '<div class="panel-actions">'+(ready?button('copies','Потратить 3 карты',quote.ok):'')+
        (sparks()?button('spark',emblem('spark')+' Потратить искру',spark.ok):'')+'</div>':
        '<div class="panel-actions"><button class="secondary" data-close>К столу</button>'+btn('veil','В бой за искрой','primary')+'</div>'),'e-awaken');
  }
  function chronicle(){
    const s=state(),v=s.veil,story=window.AshStory;
    const complete=v.cleared>=9&&s.worldDone.length===12&&s.seen.size===55;
    const objectives=[
      ['veil','Завеса','Побеждай стражей, чтобы вернуть своё имя. Забери добычу, иначе при поражении потеряешь искры.',Math.min(v.cleared,9),9],
      ['world','Мир','Восстанавливай дорогу домой картами. Очаг, мост и обсерватория открывают новые ранги.',s.worldDone.length,12],
      ['atlas','Атлас','Открой образы сгоревшего дома. В рубашках спрятаны подсказки к рецептам.',s.seen.size,55]
    ];
    const trail=objectives.map(([key,title,desc,n,max])=>btn(key,icon(key)+
      '<span><strong>'+title+'<small>'+n+' / '+max+'</small></strong>'+desc+'</span>'+icon('next'),'e-link')).join('');
    const records=(title,rows,n,names)=>!n?'':'<details class="e-pages"><summary>'+title+'</summary>'+
      rows.slice(0,n).map((scene,i)=>'<p><b>'+names[i]+'</b>'+scene.after+'</p>').join('')+'</details>';
    panel('Дорога домой','<div class="e-letter">'+brow('Из книги хранителя')+
      '<blockquote>«Слышишь? Два стука — я здесь. Три — веди домой».<br>— Ива</blockquote></div>'+
      copy('Ты хранил Пепельный архив. В ночь пожара твоя сестра Ива увела людей на страницы книги. Имя хранителя открывает выход, но девять стражей разделили его между собой.')+
      '<div class="e-journey">'+trail+'</div>'+
      (complete?btn('ending','Прочесть финал','primary'):'')+
      (story?records('Память стражей',story.guardians,v.cleared,AshVeil.guardians.map(g=>g[1]))+
        records('Память мест',story.places,s.worldDone.length,E.content.world.map(p=>p.name)):'')+
      '<div class="panel-actions"><button class="secondary" data-close>К столу</button>'+btn('help','Как играть','d-text')+'</div>','e-chronicle');
  }
  function cardFacts(id,q){
    const s=state(),a=AshVeil.stats({id,q}),n=s.stock[id][q];
    const role=[
      'У Пламени выше базовый урон. Бонус уже учтён.',
      'Камень поглощает до 3 единиц урона от ответного удара.',
      'Лампа — твоя жизнь в бою. До ответа стража Влага вернёт до 2 делений.',
      'Ветер добавляет 3 к урону следующей карты.'
    ][a.type];
    const marked=s.veil.red.includes(id);
    return '<div class="e-icons"><span>'+emblem(a.type)+AshVeil.signs[a.type]+'</span><span>'+emblem('hit')+'Урон '+a.power+'</span><span>'+emblem('stock')+'В руке '+n+'</span></div>'+
      '<p class="e-role">'+role+'</p>'+
      (marked?'<p class="e-red">На первом ходу наносит ещё 1 урон и остаётся в запасе.</p>':'');
  }
  async function listen(button,viewer,enable,tone){
    if(!button.isConnected||button.disabled)return;
    const {id,q}=viewer,quote=window.AshStory?.whispers[id]||E.content.stories[id]||E.content.lore[id];
    const lore=$('.inspector .lore');
    // Keep a readable memory even when the device cannot play audio.
    lore.textContent='Ива\u2002'+quote;
    lore.classList.add('e-whisper');
    lore.setAttribute('role','status');
    if(button.dataset.enable==='1')enable();
    if(!read().sound){
      button.dataset.enable='1';
      button.innerHTML=icon('mute')+' Включить и послушать';
      button.title='Звук игры выключен';
      return;
    }
    button.removeAttribute('data-enable');
    button.disabled=true;
    button.title='Послушать мотив карты';
    button.innerHTML='<span class="e-notes" aria-hidden="true"><i></i><i></i><i></i><i></i></span> Звучит карта';
    let started=false;
    try{started=await tone(q,'listen',id)}catch{}
    if(!button.isConnected)return;
    const reset=()=>{
      button.disabled=false;
      button.innerHTML=icon('sound')+(started?' Ещё раз':' Звук недоступен · Повторить');
    };
    if(started)setTimeout(reset,2500);
    else reset();
  }
  function inspected(id,q,discovery){
    const firstFind=discovery&&state().seen.size===5;
    if(discovery){
      if(filter){filter='';$('#d-search').value='';filterHand()}
      const tile=$('.hand [data-hand="'+id+'"]'),rail=$('#hand-rail');
      if(tile){
        const x=tile.getBoundingClientRect(),a=rail.getBoundingClientRect();
        if(x.right>a.right||x.left<a.left)rail.scrollLeft+=x.left-a.left+(x.width-a.width)/2;
      }
    }
    insert('.inspect-details','afterbegin','<div class="d-inspectTitle">'+brow(discovery?'Новое открытие':state().veil.red.includes(id)?'Багровая карта':'Ранг '+R[q])+'<h2>'+N[id]+'</h2></div>');
    insert('.inspect-visual','beforeend',btn('flip',icon('swap')+'Перевернуть','d-text'));
    const s=state(),sigil=$('.inspector .v-sigil');
    if(sigil)sigil.outerHTML='<div class="e-facts">'+cardFacts(id,q)+'</div>';
    const listenButton=$('.inspector [data-listen]');
    if(listenButton){
      listenButton.innerHTML=icon('sound')+' Прислушаться';
      listenButton.className='d-text e-listen';
      $('.inspector .lore').after(listenButton);
    }
    if(makes(id)&&!s.awake.has(id)&&s.stock[id][q]>0){
      const n=s.stock[id].reduce((sum,c)=>sum+c,0);
      listenButton.insertAdjacentHTML('afterend','<button class="e-launch" data-awake-open="'+id+'" data-q="'+q+'">'+
        icon('forge')+' Кузня · копии '+Math.min(4,n)+' из 4'+(sparks()?' или 1 искра':'')+icon('next')+'</button>');
    }
    if(s.veil.cleared>=AshVeil.guardians.length&&!s.veil.red.includes(id)&&s.seen.has(id)){
      const cost=AshVeil.imprintPrice;
      const pay=s.veil.run?copy('Сначала заверши поход.'):sparks()<cost?
        copy('У тебя '+sparks()+' из '+cost+' искр. За каждого побеждённого стража получишь ещё одну.'):
        btn('imprint:'+id+':'+q,'Нанести оттиск за '+cost+' искры','primary');
      insert('.inspector .e-facts','beforeend','<details class="e-print"><summary>'+emblem('spark')+
        ' Багровый оттиск · '+cost+' искры</summary>'+copy('Все копии этой карты навсегда станут багровыми. На первом ходу она получит +1 к урону и останется в руке.')+pay+'</details>');
    }
    if(firstFind&&guided()){
      $('.inspector .lore').textContent='Два стука. Ива жива! За Завесой победи стража и верни часть имени. В Мире разожги очаг, чтобы открыть ранг II.';
      const tableButton=$('.inspector .panel-actions [data-close]');
      tableButton.textContent='К столу';
    }
    if(discovery&&guided()&&id==='gold')$('.inspector .lore').textContent='Открылись Дела. Выполняй заказы или продавай лишние копии. Теперь повышение ранга стоит золота.';
    if(fromShelf){$('.inspector .panel-actions [data-close]').textContent='В Атлас';$('.inspector .close').setAttribute('aria-label','В Атлас')}
  }
  return {practice,shelf,promotion,listen,awaken,layout,update,handle,toggle,help,panelReady,inspected,goBack,beforeCraft,audioLabel};
};
