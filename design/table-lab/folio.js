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
  let tab='known',query='',fromShelf=false,scroll=0,coach=0,filter='';
  const phases=['Открытие','Кузня','Поход','Школы','Трофей','Ранг'];
  const stages=[
    ['Соедини стихии','Нажми на две разные карты. Для первой пробы возьми Огонь и Землю. Нажми «Соединить». Открытие останется в Атласе, а ингредиенты спишутся.'],
    ['Обеспечь запас','Кузня создаёт копии поставленных карт даже во время боя. Нажми «Забрать» или выбери источник, чтобы сменить его. Для производства новой стихии нужны четыре копии.'],
    ['Переживи встречу','Собери от трёх до пяти разных карт. Выбери одну, посмотри прогноз, затем подтверди ход. Победи стража, пока горит лампа. Сыгранная копия сгорит.'],
    ['Подбери школу','Пламя наносит сильный удар. Камень блокирует до трёх единиц урона. Влага возвращает два огонька до ответа. Ветер усиливает следующий удар на три. Слабость стража даёт ещё два к урону.'],
    ['Реши, когда вернуться','Можно забрать добычу сразу. За две победы подряд ты сможешь сделать сыгранную карту багровой. Проиграешь по дороге — добыча исчезнет.'],
    ['Усиль карту','В Мире создай Первый очаг. В Атласе открой карту и нажми «Повысить карты». Четыре копии I ранга дадут одну II ранга. Каждый ранг добавляет два к силе удара.']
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
  insert('.hand-heading','beforeend','<div class="d-actions"><input id="d-search" type="search" aria-label="Поиск в руке" placeholder="Найти карту" maxlength="35">'+tool('left','Предыдущие карты','prev')+tool('right','Следующие карты','next')+'</div>');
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
    $('#nav-atlas').innerHTML=icon('atlas')+'Атлас <small>'+s.seen.size+'</small>';
    $('#journal-open').innerHTML=icon('quill');$('#journal-open').title='Журнал опытов';
    $('#settings-open').innerHTML=icon('tools');
    $('.brand small').textContent=practice?'Учебная партия':'За Завесой';
    $('.forge-mark').innerHTML=icon('forge')+'Кузня';
    $('#collect span').textContent='Забрать';
    $('#recipe-tip').innerHTML=icon('help');
    $('#recipe-tip').title='Загадка о рецепте';
    $('#hand-instruction').textContent='Удерживай карту для осмотра';
    $('.hand-heading h1').textContent='Твоя рука';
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
    $('.d-smith').innerHTML=guided()&&!s.collected?'Забери копии, когда они будут готовы.':'Нажми на карту для замены.';
    for(const tile of document.querySelectorAll('.hand .stack')){
      const c=tile.querySelector('[data-hand]'),id=c.dataset.hand;
      if(s.stock[id].filter(Boolean).length<2)tile.classList.add('one-tier');
      tile.dataset.id=id;
      tile.insertAdjacentHTML('beforeend','<span class="d-cardname">'+N[id]+'</span>');
    }
    $('#d-search').hidden=$('#hand-rail').childElementCount<8;
    if($('#d-search').hidden){filter='';$('#d-search').value=''}
    filterHand();
    const boss=AshVeil.boss(v);
    const inside=v.run,hearth=s.worldDone.includes('hearth');
    let t=inside?inside.phase==='camp'?'Раздел добычи':inside.phase==='lost'?'Поход окончен':boss.title:boss.title;
    let message=inside?inside.phase==='camp'?'Забери награду или продолжи поход.':inside.phase==='lost'?'Узнай, как сменить тактику.':'Поход сохранён. Лампа ещё горит.':v.cleared?'Подготовь карты для следующего боя.':'Победи стража и добудь топливо для очага.';
    let next=inside?'Продолжить':'За Завесу',key='veil';
    if(!inside&&s.seen.size===4){t='Пробуди Завесу';message='Соедини две разные стихии. Твоё первое открытие разбудит стража.';next='Обучение';key='help'}
    else if(!inside&&v.cleared&&!hearth&&!s.worldJob){t='Первый очаг';message='Построй очаг в Мире, чтобы открыть ранг II.';next='Открыть Мир';key='world'}
    else if(!inside&&hearth&&!Object.values(s.records).some(q=>q>0)){t='Второй ранг';message='В Атласе выбери карту с четырьмя копиями и повысь её ранг.';next='Открыть Атлас';key='atlas'}

    if(!guided()&&s.seen.size>4&&!inside){t=boss.title;message='Подготовь карты для боя.';key='veil';next='За Завесу'}
    $('.d-mission').innerHTML='<div class="d-figure">'+card(boss.image,Math.min(3,Math.floor(boss.index/3)+1),'disabled aria-hidden="true"')+'</div><div class="d-brief">'+brow(key==='veil'?'Страж '+(boss.index+1)+' из 9':'Следующий шаг')+'<h2>'+t+'</h2>'+copy(message)+btn(key,next+icon('next'),'d-forward')+'</div>';
    $('.d-intro-end').innerHTML=btn('skip','Пропустить обучение','d-text');
    requestAnimationFrame(arrows);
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
      const story='Девять стражей отняли твоё имя. Создай карту, чтобы найти первого.';
      put($('.d-opening'),brow(practice?'Тренировка':'Пролог')+'<h1>Пробуди Завесу</h1>'+copy(story)+'<div class="d-steps">'+[0,1,2].map(n=>'<i class="'+(idx>=n?'lit':'')+'"></i>').join('')+'</div><div class="d-tutor">'+(busy?'Идёт слияние…':note)+'</div>');
      $('#craft').textContent=busy?'Слияние…':ready?'Соединить':idx?'Выбери вторую карту':'Выбери первую карту';
      if(ready&&(!quote.ok||!quote.id))$('#craft').disabled=true;
    }else{
      const hint=$('#recipe-hint');
      if(!used.length)hint.textContent=guided()?'Нажми на две карты. Удерживай для осмотра.':'Выбери карты из руки';
      if(guided()&&used.length===1&&used[0].id==='lava'&&!s.seen.has('stone'))hint.textContent='Попробуй остудить Лаву. Чем её можно залить?';
      if(guided()&&used.length===1&&used[0].id==='stone'&&!s.seen.has('metal'))hint.textContent='Из камня можно выплавить металл. Что даст жар?';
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
    panel('Обучение','<div class="d-tabs">'+phases.map((p,i)=>btn('coach:'+i,p,i===coach?'active':'')).join('')+'</div>'+
      '<div class="d-lesson">'+brow('Урок '+(coach+1)+' из '+stages.length)+'<h3>'+title+'</h3>'+copy(detail)+'</div>'+
      '<div class="d-controls">'+btn('tips',guided()?'Убрать подсказки':'Включить подсказки','d-text')+
      (coach<stages.length-1?btn('coach:'+(coach+1),'Дальше '+icon('next'),'primary'):'<button data-close class="primary">Понятно</button>')+'</div>'+
      '<div class="d-replay">'+copy(practice?'Учебная партия идёт отдельно. При выходе ты вернёшься к своему сохранению.':'Пройди слияние и бой без риска для своей коллекции. Учебная партия не сохраняется.')+
      btn(practice?'leave':'practice',practice?'К своей партии':'Начать тренировку')+'</div>','d-guide');
  }
  function shelf(){
    const s=state(),all=Object.keys(N);
    fromShelf=false;
    panel('Атлас <small>'+s.seen.size+' / '+all.length+'</small>',
      '<div class="d-bar"><div class="d-tabs">'+[['known','Открытые'],['all','Все'],['red','Багровые'],['sets','Собрания']].map(([k,t])=>btn('shelf:'+k,t,tab===k?'active':'')).join('')+'</div>'+
      '<input type="search" id="d-find" maxlength="35" placeholder="Найти карту" aria-label="Поиск в Атласе"></div>'+
      copy(tab==='red'?'Победи двух стражей за один поход и забери сыгранную карту.':tab==='all'?'У закрытых карт есть загадки. Нажми на рубашку, чтобы прочесть.':'Открой карту для осмотра и повышения ранга.')+
      '<div class="d-grid"></div>','d-shelf');
    const input=$('#d-find');
    input.value=query;
    function draw(){
      query=input.value;
      const match=query.trim().toLowerCase();
      $('.d-grid').innerHTML=all.map(id=>{
        const found=s.seen.has(id);
        if(tab==='red'&&!s.veil.red.includes(id)||tab==='known'&&!found||match&&(!found||!N[id].toLowerCase().includes(match)))return '';
        if(!found)return btn('hint:'+id,icon('crest')+'Загадка','d-mystery');
        const q=s.records[id]||0;
        return '<div>'+card(id,q,'data-desk="look:'+id+'"')+'<span>'+N[id]+'</span><small>'+R[q]+' · '+s.stock[id][q]+' шт.</small></div>';
      }).join('')||copy(match?'Ничего не найдено': 'Здесь появятся твои багровые карты.');
      window.ArchiveAssets.check();
    }
    input.oninput=draw;draw();
    $('.d-shelf').scrollTop=scroll;
  }
  function forge(i){
    const s=state();
    const list=[...new Set([...LabCatalog.elements,'life'])].flatMap(id=>s.stock[id].map((n,q)=>{
      if(!n)return '';
      return '<div>'+card(id,q,'data-desk="source:'+i+':'+id+':'+q+'"')+'<span>'+N[id]+' '+R[q]+'</span><small>В руке '+n+'</small></div>';
    })).join('');
    panel('Источник Кузни',copy('Выбери карту. Одна копия займёт место в Кузне, прежняя вернётся в руку. Для спящих карт сначала нужно открыть производство.')+
      '<div class="d-grid">'+(list||copy('Забери готовые копии, чтобы поставить их в Кузню.'))+'</div>','d-forge');
  }
  function handle(b){
    if(b.hasAttribute('data-hint-table')||b.dataset.veil)fromShelf=false;
    const command=b.dataset.desk||(b.id==='nav-atlas'?'atlas':'');
    if(!command)return false;
    if(read().busy||!b.isConnected)return true;
    const [action,a,id,q]=command.split(':');
    switch(action){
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
      case 'atlas':tab='known';query='';scroll=0;shelf();break;
      case 'shelf':if(a==='sets')api.atlas();else{tab=a;scroll=0;query='';shelf()}break;
      case 'look':case 'hint':
        scroll=$('.d-shelf').scrollTop;fromShelf=true;
        if(action==='look')api.inspect(a,state().records[a]||0);else api.recipeHint(a);break;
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
    const s=state(),r=s.veil?.run;
    if($('.world-map-panel')&&guided()&&!s.worldDone.length){
      $('.chapter-intro').textContent=s.worldJob?'Пока очаг разгорается, можно вернуться к столу.':'Первый очаг откроет ранг II. Если карт не хватает, забери копии из Кузни.';
    }
    if(!guided())return;
    if($('.v-prepare')&&!s.veil.cleared&&!r){
      const p=$('.v-prepare > .v-copy');
      if(p)p.textContent='Возьми от трёх до пяти карт. Сгорят лишь те, которыми ударишь. Для первого боя пригодится Пламя.';
    }
    if($('.v-battle')&&!s.veil.cleared&&!r?.wins){
      const note=$('.v-report'),picked=$('.v-move.chosen');
      if(!r.turn)note.textContent=picked?'Внизу виден исход удара. Пока ход не подтверждён, можно сменить карту.':$('.v-move.resonant')?'Победи, пока горит лампа. Выбери подсвеченную карту, чтобы увидеть прогноз.':'Победи, пока горит лампа. Выбери карту, чтобы увидеть прогноз.';
      else if(r.turn===1&&!picked)note.textContent+=' Победный удар спасёт лампу от ответа.';
    }
    if($('.v-camp .v-hoard')&&r?.wins===1&&!s.worldDone.length){
      $('.v-hoard + .v-copy').textContent='Этого хватит на Первый очаг. Забери добычу сейчас или рискни ею ради багровой карты за вторую победу.';
    }
    if(practice&&$('.v-camp [data-veil="world"]')){
      insert('.v-camp','beforeend','<div class="d-finish">'+copy('Тренировка пройдена. Продолжи здесь, чтобы опробовать ранги, или вернись к своей партии.')+btn('leave','Завершить тренировку','d-text')+'</div>');
    }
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
    if(firstFind&&guided()){
      $('.inspector .lore').textContent='Образ останется в Атласе навсегда. '+(id==='lava'?'Потрать Лаву на сильный удар по стражу или вернись к столу и остуди её Водой, чтобы получить Камень.':'Сыграй карту против стража или сбереги копию для нового открытия за столом.');

    }
    if(fromShelf)$('.inspector .panel-actions [data-close]').textContent='В Атлас';
  }
  return {practice,layout,update,handle,toggle,help,panelReady,inspected,goBack,beforeCraft,audioLabel};
};
