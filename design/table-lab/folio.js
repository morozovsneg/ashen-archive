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
  let query='',fromShelf=false,coach=0,filter='';
  const phases=['Слияние','Кузня','Завеса','Знаки карт','Трофей','Ранги','Дела','Хроника','Мир','Атлас','Помощники','Три карты'];
  const stages=[
    ['Соедини две стихии','Нажми на две разные карты в руке и соедини их. Сгорит по одной копии. Если нет отклика, смени карту. Запись об открытии останется в Атласе.'],
    ['Копии без слияния','Нажми на источник в Кузне, затем на карту, которую хочешь получать. Новому источнику нужна одна карта. На первый розжиг уйдут ещё три её копии или одна искра.'],
    ['Сохрани свет','Лампа — твоё здоровье в бою. Выбери от трёх до пяти разных карт. Нажми на карту, чтобы увидеть исход хода, затем подтверди удар. Использованная копия сгорит.'],
    ['Как читать карту','Вверху слева — ранг. Справа внизу — копии этого ранга. Под картой — школа и базовый урон. Нажми на знаки под картой в руке, чтобы узнать подробности.'],
    ['Уйти или рискнуть','После победы у костра забери искру и трофей. Или продолжи поход. За две победы подряд получишь багровый оттиск для одной из сыгранных карт. Поражение лишит тебя добычи этого похода.'],
    ['Собери старший ранг','Построй Первый очаг в Мире. В Атласе нажми на карту со стрелкой и выбери «Повысить карты». Четыре копии I дадут одну II. Ранг прибавляет 2 урона.'],
    ['Обменяй лишние карты','Открой карту «Золото». За открытие придут 20 монет. В Делах продавай лишние копии или выполняй заказы. Монеты нужны для повышения ранга. Сама карта «Золото» пригодится в Мире.'],
    ['Верни миру весну','Восстанови 12 мест, одолей 9 стражей и открой все 55 карт. Последний лист появится на столе. Можешь идти по трём путям в любом порядке.'],
    ['Оживи место','В Мире выбери следующее место. Оно покажет, какие копии I ранга нужны. Отметь цель, чтобы видеть запас на столе. Кнопка «Восстановить» покажет точную цену перед оплатой.'],
    ['Заполни книгу','Листай стрелками или смахивай страницы. На закрытой карте спрятана загадка. Сначала попробуй отгадать её сам. Если не вышло, раскрой рецепт.'],
    ['Выбери помощника','Помощники — особые карты. Голем ускоряет Камень и Глину. Создай его из Жизни, Глины и Камня и нажми на него в руке. Занятая копия вернётся, когда сменишь помощника.'],
    ['Третий ингредиент','Заполни первые три листа Атласа. Нажми «2 карты» около кнопки слияния, чтобы добавить третье место. Для возврата нажми «3 карты».']
  ];
  $('.brand .seal').innerHTML=icon('crest');
  insert('.topbar','beforeend','<div class="d-tools">'+(practice?btn('leave','К партии','d-text'):tool('sound','Выключить звуки','sound'))+'</div>');
  el('.d-tools','#help');el('.d-tools','#settings-open');
  $('#help').innerHTML=icon('help');$('#help').setAttribute('aria-label','Обучение и правила');
  $('#help').title='Обучение и правила';
  $('#settings-open').hidden=practice;
  $('#progress-open').hidden=true;
  insert('.navigation','afterbegin',btn('table',icon('table')+'Стол','d-tab')+btn('toForge',icon('forge')+'Кузня','a-forge-link'));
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
  function forgeSpeed(s){
    // Guardian embers multiply the base bonus of places and albums.
    return Math.round(100*((1+E.bonuses(s).speed)*(1+Math.min(9,s.veil.cleared)*.15)-1));
  }
  function layout(){
    const s=state(),v=s.veil,early=guided()&&s.seen.size===4&&!s.worldDone.length&&s.stock.fire[0]&&s.stock.earth[0];
    document.body.classList.toggle('apprentice',!!early);
    const target=v.run?.phase==='camp'?'Добыча':v.run?'Поход':'Завеса';
    $('#nav-table').innerHTML=icon('veil')+target;
    $('#nav-world').hidden=false;
    $('#nav-table').title='Сражайся за воспоминания и искры';
    $('#nav-world').title='Восстанови места и открой новые ранги';
    $('#nav-atlas').innerHTML=icon('atlas')+'Атлас <small>'+s.seen.size+'</small>';
    $('#journal-open').innerHTML=icon('quill');$('#journal-open').title='Журнал опытов';
    $('#settings-open').innerHTML=icon('tools');
    $('.brand small').innerHTML=first()?(practice?'Учебная партия':'Последняя осень'):btn('story',(practice?'Тренировка · ':'')+'Хроника '+icon('next'),'e-story');
    $('.forge-mark').innerHTML=btn('coach:1',icon('forge')+'Кузня','e-key');
    $('#collect span').textContent='Забрать';
    $('#recipe-tip').innerHTML=icon('help');
    $('#recipe-tip').title='Загадка о рецепте';
    $('#hand-instruction').innerHTML='Нажми на знаки под картой, чтобы узнать её силу';
    $('.hand-heading h1').innerHTML='<button class="e-key" data-desk="coach:3" aria-label="Рука · обозначения карт">Рука '+icon('help')+'</button>';
    if(!practice)audioLabel();
    const catalyst=$('[data-catalyst-help]');
    if(catalyst&&!$('.catalyst-seat.locked'))catalyst.innerHTML=icon('spark')+'Помощник';
    if(s.catalyst){
      const {id,q}=s.catalyst, seat=$('.catalyst-seat.occupied');
      const detail=seat.querySelector('[data-inspect]');
      detail.title=N[id]+' '+R[q]+' · '+E.helperDescription(s,id,q);
      detail.setAttribute('aria-label','Помощник · '+N[id]+' '+R[q]);
      seat.insertAdjacentHTML('beforeend','<button class="a-familiar" data-inspect="'+id+'" data-q="'+q+'">'+N[id]+' '+R[q]+'</button>');
    }
    for(const [i,src] of s.sources.entries()){
      const n=$('[data-source="'+i+'"]');
      const pick=n.querySelector('[data-inspect]');
      if(pick){pick.removeAttribute('data-inspect');pick.dataset.desk='forge:'+i;pick.title='Сменить источник'}
      n.insertAdjacentHTML('beforeend',btn('forge:'+i,N[src.id]+icon('swap'),'d-change'));
    }
    document.querySelectorAll('.source-vacant:not(.locked)').forEach(n=>n.dataset.desk='forge:'+n.dataset.source);
    $('.d-smith').innerHTML=v.cleared||E.bonuses(s).speed?btn('coach:1',icon('forge')+' +'+forgeSpeed(s)+'%','d-text')+btn('coach:4',emblem('spark')+' Искры · '+sparks(),'d-text'):
      btn('coach:1',guided()?'Новый источник · 3 на розжиг + 1 в Кузню':'Как запустить Кузню?','d-text');
    for(const tile of document.querySelectorAll('.hand .stack')){
      const c=tile.querySelector('[data-hand]'),id=c.dataset.hand;
      if(s.stock[id].filter(Boolean).length<2)tile.classList.add('one-tier');
      tile.dataset.id=id;
      const q=Number(c.dataset.q),n=s.stock[id][q];
      if(s.stock[id].filter(Boolean).length>2){
        tile.querySelector('.rank-switch').insertAdjacentHTML('afterend',
          '<button class="a-rank-pick" data-desk="switch:'+id+'" aria-label="Сменить ранг карты '+N[id]+', сейчас '+R[q]+'">Ранг '+R[q]+' ▾</button>');
      }
      const count=tile.querySelector('.quantity');
      if(!first()&&api.expedition?.badges){
        const hint=api.expedition.desc({id,q})+' В руке '+n+'. Нажми на значки для осмотра.';
        if(count){
          if(api.expedition.quantity)c.insertAdjacentHTML('beforeend',api.expedition.quantity(n));
          count.outerHTML='<button data-desk="glance:'+id+':'+q+'" class="e-peek" aria-label="Свойства · '+N[id]+'. '+hint+'" title="'+hint+'">'+api.expedition.badges({id,q},n)+'</button>';
        }
        const wake=tile.querySelector('[data-awake-open]');
        if(wake){
          const stock=s.stock[id].reduce((a,v)=>a+v,0);
          wake.innerHTML=icon('forge');
          wake.classList.toggle('e-can',stock>=4||sparks()>0);
          wake.title='Кузня · '+Math.min(stock,4)+' из 4'+(sparks()?' или за искру':'');
          wake.setAttribute('aria-label',''+N[id]+'. '+wake.title);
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
  function unfinished(s){
    const first=E.content.elements.slice(0,16);
    const missing=first.filter(k=>!s.seen.has(k));
    return {todo:missing[0],count:first.length-missing.length};
  }
  function route(s,v){
    const boss=AshVeil.boss(v),run=v.run,done=s.worldDone.length,found=s.seen.size;
    const complete=v.cleared>=9&&done>=E.content.world.length&&found>=ordered.length;
    const {todo,count}=unfinished(s);
    const steps=[
      ['veil','Стражи',Math.min(v.cleared,9),9],
      ['world','Места',done,E.content.world.length],
      ['atlas','Атлас',found,ordered.length]
    ];
    let title=boss.title,art=boss.image,next='За Завесу',key='veil',tag='Страж '+(boss.index+1)+' из 9';
    let detail=!v.cleared?'В бою добудь искру для Кузни.':v.cleared<9?'Первый ответ стража отнимет '+boss.hits[0]+' здоровья.':'Добудь искры для восстановления Мира.';
    if(run){
      next='Продолжить';tag='Поход';
      if(run.phase==='camp'){title='У костра';detail='Забери добычу или рискни ею.'}
      else if(run.phase==='lost'){title='Лампа погасла';detail='Смени тактику и начни новый поход.'}
      else detail='Бой приостановлен. Твой ход.';
    }else if(complete){
      tag=s.springSeen?'История завершена':'Последний лист';
      title=s.springSeen?'Весна':'Последняя осень';
      detail=s.springSeen?(v.red.length<ordered.length?'В Отражениях остались багровые воспоминания.':'Все голоса Архива снова слышны.'):'На столе лежит карта без имени.';
      next=s.springSeen?'Перечитать финал':'Взять карту';key='ending';art='phoenix';
    }else if(s.worldJob){
      const site=E.content.world.find(p=>p.id===s.worldJob.id);
      tag='Восстановление · <span class="world-countdown">'+Math.ceil(s.worldJob.remaining)+' сек.</span>';
      key='world';art=window.ArchiveWorld.art(site);title=site.name;next='В Мир';
      detail='Пока идёт работа, можно создавать карты.';
    }else if(found===4){
      tag='Первый опыт';title='Верни тепло';detail='Соедини две разные стихии.';next='Обучение';key='help';
    }else if((guided()&&v.cleared&&!done&&!s.worldJob)||(v.cleared>=9&&done<steps[1][3])){
      tag='Мир';title=E.content.world[done].name;art=window.ArchiveWorld.art(E.content.world[done]);key='world';next='Открыть Мир';
      detail=!done?'Разожги очаг, чтобы открыть ранг II.':'Верни свет во все места Архива.';
    }else if(guided()&&done&&!Object.values(s.records).some(q=>q>0)){
      tag='Атлас';title='Второй ранг';art='lava';next='Открыть Атлас';key='shelf:rank';
      detail='Повысь ранг карты из четырёх копий.';
    }else if(done===3&&guided()&&todo&&!E.triplesUnlocked(s)){
      tag='Для Сада · '+count+' / 16';title='Первые три листа';art='moss';
      key='shelf:first:'+todo;next='В Атлас';
      detail='Заполни листы, чтобы соединять три карты и создать Жизнь.';
    }else if(done===3&&guided()&&E.triplesUnlocked(s)&&!s.seen.has('life')){
      tag='Сад без имени';title='Три ингредиента';art='life';key='hint:life';next='Открыть загадку';
      detail=read().inputs.length===2?'Нажми «2 карты» на столе. Третья ячейка нужна для Жизни.':'Соедини три карты, чтобы создать Жизнь. Загадка подскажет, какие выбрать.';
    }else if(v.cleared>=9&&found<ordered.length){
      const missing=missingMemory(s),leaf=volumes[chapterOf(missing)-1];
      tag='Атлас · лист '+bookNumerals[chapterOf(missing)];title='Утраченные листы';detail='Заполни лист и прочти запись на полях.';next='К загадке';key='shelf:missing';art=leaf.cards.find(k=>s.seen.has(k))||'moon';
    }
    const target=!run&&E.trackedWorld(s);
    if(target){
      key='world';art=window.ArchiveWorld.art(target);title=target.name;tag='Твоя цель';next='В Мир';
      detail=target.missingSpark?'Искра потрачена. Проверь полную цену в Мире.':
        target.cost.every(([id,n])=>s.stock[id][0]>=n)?'Запас собран. Открой Мир.':
          target.sparkCard?'Скидка за искру · '+N[target.sparkCard]:'Собери карты I ранга.';
    }
    if(target?.id==='garden'&&todo&&!E.triplesUnlocked(s)&&!target.missingSpark){
      key='shelf:first:'+todo;next='В Атлас';
      detail='Для Жизни заполни три листа Атласа · '+count+' / 16.';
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
    if(s.veil.cleared<AshVeil.guardians.length||s.worldDone.length<E.content.world.length||s.seen.size<ordered.length)return;
    fromShelf=false;
    const leaf='<button class="a-leaf" data-desk="thaw:1" aria-label="Перевернуть последнюю карту">'+
      '<span class="a-leaf-back">'+icon('crest')+'</span><span class="a-leaf-front" aria-hidden="true">Весна</span></button>';
    panel('Последний лист','<div class="a-coda">'+leaf+'<div class="a-finale" aria-live="polite"></div></div>','d-ending');
    thaw(0);
  }
  function thaw(step){
    const sheet=$('.d-ending'),leaf=sheet?.querySelector('.a-leaf');
    if(!leaf)return;
    const pages=[
      ['Пепел остыл','Под переплётом осталась одна карта. На рубашке — отпечаток маленькой ладони.','Перевернуть карту'],
      ['Весна','С крыши падает первая капля. За ней ещё одна. На голой ветке поёт дрозд. Ты помнишь эту песню целиком.','Раскрыть книгу'],
      ['Твой почерк','«На этот раз я запомнил всё. Цвет её глаз. Запах хлеба по утрам. Трещину на второй ступени.<br><br>На этот раз она меня узнает».','Постучать'],
      ['За дверью','Вторая ступень скрипит под ногой. Ты стучишь дважды. За дверью — знакомый голос.<em>«Кто там?»</em>','К столу']
    ];
    const [title,passage,label]=pages[step];
    const end=step===pages.length-1, turns=step===1;
    const button=end?'<button class="secondary" data-close>'+label+'</button>':btn('thaw:'+(step+1),label+icon('next'),'primary');
    if(turns){
      leaf.classList.add('turned');
      leaf.setAttribute('aria-label','Карта «Весна». На пороге дома сидит дрозд');
      leaf.disabled=true;
      api.tone(3,'spring','phoenix');
    }
    if(step===2)api.tone(0,'page');
    if(end){
      api.tone(3,'knock','phoenix');
      if(!state().springSeen){state().springSeen=true;api.persist();route(state(),state().veil)}
    }
    const reading=sheet.querySelector('.a-finale');
    sheet.dataset.passage=step;
    reading.innerHTML='<section>'+brow('Последняя осень')+'<h3>'+title+'</h3><p>'+passage+'</p>'+button+'</section>';
    if(step>0)reading.querySelector('button').focus({preventScroll:true});
  }
  let promoTier=0;
  function showTier(tier){
    promoTier=tier;
    $('.promotion-conversions').hidden=false;
    const c=$('.a-promoted');
    if(c){
      $('.promotion-panel .panel-actions').prepend(c.querySelector('[data-promotion-back]'));
      c.remove();
      $('.p-example').nextElementSibling.textContent='Каждый ранг усиливает удар на 2.';
    }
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
    const next=promoTier+1;
    if(preserve){
      if(!E.promotion(s,id,promoTier).ok)$('.promotion-conversions').hidden=true;
      const chosen=s.sources.findIndex(x=>x.id===id&&x.q<next);
      const putIn=chosen<0?btn('pickslot:'+next+':'+id,icon('forge')+' В Кузню','secondary'):
        btn('source:'+chosen+':'+id+':'+next,icon('forge')+' В Кузню · '+N[id]+' '+R[next],'primary');
      const available=makes(id)&&s.awake.has(id)&&!s.sources.some(x=>x.id===id&&x.q>=next);
      const back=$('.promotion-panel [data-promotion-back]');
      back.textContent='К карте «'+N[id]+'» '+R[next];
      const row=document.createElement('div');
      row.className='a-promoted';
      row.innerHTML=available?putIn:'';
      row.prepend(back);
      $('.p-example').nextElementSibling.after(row);
    }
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
      const note=ready?'Обе стихии выбраны. Нажми «Соединить».':x?x==='fire'?'Нажми на Землю, чтобы создать Лаву.':'Попробуй добавить Огонь.':'Нажми на светящуюся карту Огня.';
      const story=['После неё не пришла весна. Ты очнулся в Архиве. На столе уцелели четыре карты.','Пепел помнит всё, чем был. Из двух карт можно вернуть в мир утраченное.','На полях запись твоей рукой. «Сперва верни тепло». Каждая стихия отдаст одну копию.'][idx];
      put($('.d-opening'),brow(practice?'Тренировка':'Пролог')+'<h1>Последняя осень</h1>'+copy(story)+'<div class="d-steps">'+[0,1,2].map(n=>'<i class="'+(idx>=n?'lit':'')+'"></i>').join('')+'</div><div class="d-tutor">'+(busy?'Идёт слияние…':note)+'</div>');
      $('#craft').textContent=busy?'Слияние…':ready?'Соединить':idx?'Выбери вторую карту':'Выбери первую карту';
      if(ready&&(!quote.ok||!quote.id))$('#craft').disabled=true;
    }else{
      const hint=$('#recipe-hint');
      $('#formula-size').classList.toggle('a-focus',guided()&&inputs.length===2&&E.triplesUnlocked(s)&&!s.formulaSizeSeen&&!s.seen.has('life'));
      if(!used.length)hint.textContent=inputs.length===3?'Выбери три ингредиента':guided()?'Выбери две карты из руки':'Выбери карты из руки';
      if(guided()&&used.length===1&&used[0].id==='lava'&&!s.seen.has('stone'))hint.textContent='Попробуй остудить Лаву. Чем её можно залить?';
      if(guided()&&used.length===1&&used[0].id==='stone'&&!s.seen.has('metal'))hint.textContent='Для Металла нужен жар. Один ингредиент должен быть ранга III.';
      const loss=quote?.ok&&quote.id&&used.some(x=>x.q>quote.q);
      hint.classList.toggle('a-warn',!!loss||!!quote?.ok&&!quote.id);
      if(ready&&!quote?.ok){
        const id=E.recipe(used)?.at(-1);
        const missing=Object.entries(E.content.rules[id]?.requires||{}).filter(([id,min])=>used.some(c=>c.id===id&&c.q<min));
        if(missing.length>1)hint.textContent='Нужны '+missing.map(([k,min])=>N[k]+' '+R[min]).join(' + ');
      }
      if(quote?.ok&&!quote.id){
        hint.textContent='Нет отклика. Замени одну карту.';
        $('#craft').disabled=true;
        $('#plus').disabled=true;
      }
      if(quote?.ok&&quote.id){
        const discovery=!s.seen.has(quote.id);
        if(discovery)hint.textContent='Новое открытие · ранг '+R[quote.q];
        if(loss)hint.textContent=(discovery?'Новая карта':N[quote.id])+' '+R[quote.q]+' · уйдёт '+R[Math.max(...used.map(x=>x.q))]+' ранг';
      }
      if(ready&&quote?.ok&&!quote.id&&used.length===2){
        const half=E.content.recipes.find(r=>r.length===4&&used.every(c=>r.slice(0,3).includes(c.id)));
        if(half)hint.textContent=E.triplesUnlocked(s)?'Нужна ещё карта. Нажми «2 карты».':'Для третьей карты заполни три листа Атласа.';
      }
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

  function help(page){
    const s=state(),v=s.veil;
    coach=page??(s.seen.size===4?0:v.run?.phase==='camp'?4:v.run||!v.cleared?2:!s.worldDone.length?8:
      !Object.values(s.records).some(q=>q>0)?5:s.trackedWorld?8:s.seen.size===ordered.length?7:9);
    const [title,detail]=stages[coach];
    const legend=rows=>'<div class="e-legend">'+rows.map(([k,t])=>'<span>'+(k==='forge'?icon('forge'):emblem(k))+t+'</span>').join('')+'</div>';
    const rate=forgeSpeed(s);
    const notes=[
      ()=>s.seen.size>4?copy('Нажми на число между «−» и «+», чтобы указать количество. Базовая стихия, которой нет ни в руке, ни в Кузне, вернётся сама. Первый раз сразу, затем через 20 секунд.'):copy('Попробуй Огонь и Землю. Для этого хватит по одной карте.'),
      ()=>copy('Нажми «Забрать» для переноса в руку. При смене источника готовые копии и прежняя карта вернутся сами. После 120 копий источник остывает до сбора.')+
        (rate?copy('Общая скорость +'+rate+'%. Места и наборы дают +'+Math.round(E.bonuses(s).speed*100)+'%. Победы ускоряют работу ещё на '+Math.min(9,v.cleared)*15+'%. Бонусы перемножаются.'): ''),
      ()=>legend([['lamp','Враг отвечает, если выжил. На нуле здоровья или без карт ты проиграешь.'],[1,'Один раз за бой выбери защиту. Урон карты снизится на 2, а ты заблокируешь до 3 урона.']]),
      ()=>legend([['forge','Внизу слева на самой карте — запуск источника для Кузни. Под картой — школа и урон.'],[0,'Пламя. Ещё 2 урона после Влаги или Пламени.'],[1,'Камень. Блокирует до 3 урона.'],[2,'Влага. Лечит до 2 здоровья перед ответом.'],[3,'Ветер. Следующая карта в этом бою ударит на 3 сильнее.']]),
      ()=>copy('Багровая карта на первом ходу наносит на 1 урон больше и не сгорает. Оттиск остаётся на всех её копиях.')+
        (v.cleared>=9?copy('Теперь в Атласе можно нанести оттиск на открытую карту за три искры.'):copy('Искра заменит три расходные копии в Кузне или сбережёт половину одного материала в Мире.')),
      ()=>copy('Мост откроет ранг III, обсерватория — IV. Кузня даёт копии ранга источника или ниже. При смешении рангов на столе результат обычно получает младший ранг.'),
      ()=>copy('Продажа отдаёт карты сразу. Сравни награду за заказ с ценой продажи. Заказ расходует указанные карты I ранга.'),
      ()=>copy('В Хронике перечитывай найденные воспоминания. Открой её по названию игры над столом.'),
      ()=>copy('Мир открывает новые ранги и ускоряет Кузню. Пока идёт работа, можешь сражаться или создавать карты.'),
      ()=>copy('Заполни набор, чтобы усилить Кузню. В книге выбери ранг под набором, чтобы увидеть, каких карт не хватает. Багровые карты отмечены отдельной закладкой.'),
      ()=>copy('Набор IV ранга усилит помощника из него. Проверь награды на странице набора в Атласе.'),
      ()=>copy('Загадки в Атласе покажут, где нужен высокий ранг. Его может требовать одна конкретная карта рецепта.')
    ];
    const advance=coach===0&&s.seen.size===4?['story','Кто я?']:coach===7?['story','Хроника']:
      coach===3&&s.seen.size>4?['example','Показать на карте']:coach===2&&s.seen.size>4?['veil','За Завесу']:
      coach===8&&s.seen.size>4?['world','Открыть Мир']:coach===5&&s.worldDone.length?['shelf:rank','К повышению']:
      coach===9&&s.seen.size>4?['atlas','Открыть книгу']:null;
    const showAll=phases.map((p,i)=>btn('coach:'+i,p,i===coach?'active':'')).join('');
    panel('Как играть','<div class="d-lesson">'+brow(phases[coach])+'<h3>'+title+'</h3>'+copy(detail)+notes[coach]()+'</div>'+
      '<div class="d-controls">'+btn('tips',guided()?'Убрать подсказки':'Включить подсказки','d-text')+
      (advance?btn(advance[0],advance[1]+icon('next'),'primary'):'<button data-close class="primary">К столу</button>')+'</div>'+
      '<details class="a-tip a-topics"><summary>Все правила</summary><div>'+showAll+'</div></details>'+
      '<div class="d-replay">'+copy(practice?'Учебная партия идёт отдельно. При выходе ты вернёшься к своему сохранению.':'Тренировка идёт отдельно и не сохраняется.')+
      btn(practice?'leave':'practice',practice?'К своей партии':'Начать тренировку')+'</div>','d-guide');
  }
  // One spread at a time. Chapter 0 is the contents, the red ribbon marks the appendix.
  const volumes=E.content.sets, ordered=volumes.flatMap(g=>g.cards);
  const appendix=volumes.length+1, chapterOf=id=>volumes.findIndex(g=>g.cards.includes(id))+1;
  const bookSearch=value=>value.trim().toLowerCase().replaceAll('ё','е');
  const bookNumerals=['','I','II','III','IV','V','VI','VII','VIII','IX','X'];
  const firstLeaves=E.content.elements.slice(0,16);
  const missingLeaves=s=>firstLeaves.filter(id=>!s.seen.has(id));
  // Choose an unfinished leaf, favouring a riddle the player can solve now.
  function missingMemory(s){
    const missing=ordered.filter(id=>!s.seen.has(id));
    const need=id=>E.content.recipes.find(r=>r.at(-1)===id)?.slice(0,-1)||[];
    return missing.find(id=>need(id).every(k=>s.stock[k].some((n,q)=>n&&q>=(E.content.rules[id]?.requires[k]||0))))||
      missing.find(id=>need(id).every(k=>s.seen.has(k)))||missing[0];
  }
  const canRaise=(s,id)=>E.promotion(s,id,s.records[id]||0).ok;
  let page=1,chapter=1,grade=0,highlight='',waypoint='',aim='',beforeSearch=1;
  function openAtlas(kind,id){
    const s=state();
    // A return from crafting advances the Garden riddle until the player turns a leaf.
    if(!kind&&aim==='first')kind='first';
    if(kind==='first'&&s.seen.has('life')){kind=s.worldDone.includes('garden')?'':'garden';id='life'}
    query='';grade=0;highlight='';waypoint='';aim=kind||'';
    let pick=s.seen.has(id)?id:null;
    if(kind==='missing')pick=missingMemory(s);
    if(kind==='first'){
      const missing=missingLeaves(s);
      pick=missing.includes(id)?id:missing[0]||'life';
    }else if(!pick&&kind==='rank')pick=ordered.find(k=>s.seen.has(k)&&canRaise(s,k));
    else if(!pick&&kind==='known')pick=ordered.find(k=>s.seen.has(k)&&!s.veil.red.includes(k));
    if(pick)highlight=waypoint=pick;
    page=kind==='red'?appendix:chapterOf(pick)||(kind==='rank'||kind==='known'?1:chapter);
    api.tone(0,'page');
    shelf(false);
  }
  function shelf(restore=true){
    const s=state();
    fromShelf=false;
    panel('Атлас <small>'+s.seen.size+' / '+ordered.length+'</small>',
      '<div class="b-tools"><input type="search" id="d-find" maxlength="35" placeholder="Поиск" aria-label="Поиск карт в Атласе" title="Введи часть названия открытой карты или полное имя закрытой"></div>'+
      '<div class="b-wrap">'+
        '<div class="b-spread"></div>'+
        btn('book:index','','b-tab b-contents')+
        btn('book:red','','b-tab b-crimson')+
        '<button class="b-edge b-prev" data-desk="prevPage" aria-label="Предыдущий лист" aria-keyshortcuts="ArrowLeft">'+icon('prev')+'</button>'+
        '<button class="b-edge b-next" data-desk="nextPage" aria-label="Следующий лист" aria-keyshortcuts="ArrowRight">'+icon('next')+'</button>'+
        '<span class="b-folio" role="status"></span></div><div class="b-caption" id="book-caption"></div>','d-shelf');
    const input=$('#d-find'),pane=$('.b-wrap');
    input.value=query;
    input.oninput=()=>{
      if(!bookSearch(query))beforeSearch=page;
      query=input.value;
      grade=0;highlight='';waypoint='';aim='';
      page=bookSearch(query)?0:beforeSearch;
      drawBook();
    };
    input.onkeydown=e=>{
      if(e.key==='Escape'&&input.value){e.stopPropagation();e.preventDefault();input.value='';input.oninput()}
      if(e.key==='Enter')pane.querySelector('.b-spread .b-grid button')?.focus();
    };
    let start;
    pane.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
    pane.addEventListener('touchend',e=>{
      if(!start)return;
      const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
      start=null;
      if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.6){
        if(e.cancelable)e.preventDefault();
        turnPage(dx<0?1:-1);
      }
    },{passive:false});
    drawBook();
    if(restore&&highlight)pane.querySelector('[data-plate="'+highlight+'"] button,[data-desk="hint:'+highlight+'"]')?.focus({preventScroll:true});
  }
  function bookPages(){
    const s=state(),find=bookSearch(query);
    const cards=ordered.filter(id=>{
      if(!find)return s.veil.red.includes(id);
      // A name learned in the World may lead to its riddle without revealing other locked titles.
      const name=bookSearch(N[id]);
      return s.seen.has(id)?name.includes(find):name===find;
    });
    const pages=find?[]:[null,...volumes];
    for(let i=0;i<Math.max(1,cards.length);i+=6)
      pages.push({name:find?'Найденные карты':'Багровые оттиски',cards:cards.slice(i,i+6)});
    return pages;
  }
  function turnPage(dir){
    const dest=page+dir;
    if(!dir||dest<0||dest>=bookPages().length)return;
    page=dest;
    if(!page||page>=appendix)grade=0;
    highlight='';waypoint='';aim='';
    drawBook(Math.sign(dir));
  }
  function bookAction(where,key){
    const search=bookSearch(query);
    const target=where==='chapter'?Number(key)+1:where==='index'?0:where==='red'?appendix:search?beforeSearch:chapter;
    const same=!search&&(target===page||where==='red'&&page>=appendix);
    query='';$('#d-find').value='';
    const dir=where==='red'?1:where==='index'?-1:Math.sign(target-page)||1;
    page=same?chapter:target;
    grade=0;highlight='';waypoint='';aim='';
    drawBook(same?-dir:dir);
  }
  document.addEventListener('keydown',e=>{
    if(!$('.d-shelf')||e.target.matches?.('input,select')||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();turnPage(e.key==='ArrowRight'?1:-1)}
  });
  const bar=(n,max,label)=>'<span class="b-bar" role="progressbar" aria-label="'+label+'" aria-valuenow="'+n+'" aria-valuemin="0" aria-valuemax="'+max+'"><i style="width:'+Math.min(100,n*100/max)+'%"></i></span>';
  function contentsPage(s){
    const list=volumes.map((v,i)=>{
      const count=v.cards.filter(id=>s.seen.has(id)).length;
      return btn('book:chapter:'+i,'<b>'+bookNumerals[i+1]+'</b><span>'+v.name+'</span><i></i><small>'+count+' / '+v.cards.length+'</small>',
        'b-line'+(count===v.cards.length?' b-complete':'')+(chapter===i+1?' b-here':''));
    }).join('');
    return '<div class="b-index"><h3>Оглавление</h3><div class="b-chapters">'+list+'</div></div>';
  }
  function bookCard(s,id,action){
    const rank=s.records[id]||0;
    return card(id,rank,'data-desk="'+action+':'+id+'"')
      .replace('</button>',api.expedition.quantity(s.stock[id][rank])+'</button>');
  }
  function plate(s,id,setMode,i){
    if(!s.seen.has(id)){
      const target=(aim==='first'||aim==='missing')&&waypoint===id;
      return '<div class="b-entry'+(target?' b-guided':'')+'"><button class="b-locked" data-desk="hint:'+id+'" '+
        (target?'aria-describedby="book-caption" aria-label="'+(aim==='missing'?'Загадка утраченного листа':'Загадка для Сада')+'"':'aria-label="Загадка '+(i+1)+' · подсказка к рецепту"')+'>'+
        icon('crest')+'<span aria-hidden="true">?</span></button></div>';
    }
    const best=s.records[id]||0,ready=aim!=='first'&&canRaise(s,id);
    const cl=(best<grade&&setMode?' b-faint':'')+(aim==='rank'&&waypoint===id&&ready?' b-guided':'');
    return '<div class="b-entry'+cl+'" data-plate="'+id+'">'+bookCard(s,id,'look')+
      (ready?'<span class="b-up" aria-label="Ранг можно повысить">↑</span>':'')+'</div>';
  }
  function gardenRiddle(){
    const garden=E.content.world.find(place=>place.id==='garden');
    return '<div class="b-front b-medallion"><span class="b-portrait">'+api.artMarkup(garden.art)+'</span></div>'+
      '<h3>Загадка Сада</h3><p>'+E.content.hints[waypoint]+'</p>';
  }
  function gardenMeter(s){
    const max=firstLeaves.length,n=max-missingLeaves(s).length;
    return '<div class="b-info b-garden"><div class="b-meter"><b>Листы I–III</b>'+bar(n,max,'Открытые стихии на первых трёх листах')+
      '<b>'+n+' / '+max+'</b></div><small>Нажми на выделенную карту, чтобы увидеть загадку и рецепт.</small></div>';
  }
  function bonus(s,set){
    const rank=E.setRank(s,set),n=set.cards.filter(id=>(s.records[id]??-1)>=grade).length;
    return '<div class="b-info"><div class="b-meter">'+bar(n,set.cards.length,'Карт ранга '+R[grade]+' или выше')+
      '<b>'+n+' / '+set.cards.length+'</b></div><div class="b-rewards" role="group" aria-label="Награды за весь лист">'+R.map((r,q)=>
        '<button data-desk="reward:'+q+'" title="За весь лист в ранге '+r+' · '+E.bonusText(set,q)+'" aria-label="Бонус собрания ранга '+r+(q<=rank?' получен':'')+'" aria-pressed="'+(q===grade)+'">'+r+(q<=rank?' ✓':'')+'</button>').join('')+
      '</div><small>'+(rank>=grade?'Получено · ':'За набор '+R[grade]+' · ')+E.bonusText(set,grade)+'</small></div>';
  }
  function bookArt(s,id,alone){
    const red=s.veil.red.includes(id),stories=window.AshStory;
    const quote=(red&&stories?.whispers?.[id])||stories?.lore?.[id]||E.content.lore[id]||N[id];
    // A single card already fills the right leaf. Show its illustration on the left.
    const picture=alone?
      '<div class="b-front b-medallion"><button class="b-portrait" data-desk="hero:'+id+'" aria-label="Осмотреть карту «'+N[id]+'»">'+api.artMarkup(id)+'</button></div>':
      '<div class="b-front">'+bookCard(s,id,'hero')+'</div>';
    return picture+'<h3>'+N[id]+'</h3><p'+(red?' class="b-memory"':'')+'>'+quote+'</p>';
  }
  const imprintEffect='Сыграй багровую карту первой в бою. Урон +1, копия не сгорит.';
  const canPrint=s=>s.veil.cleared>=9&&s.veil.sparks>=AshVeil.imprintPrice&&!s.veil.run&&s.seen.size>s.veil.red.length;
  function bookHint(s,ids,find){
    if(find){
      if(!ids.length)return 'Для закрытой карты введи полное имя.';
      return ids.some(id=>!s.seen.has(id))?'Нажми на рубашку с вопросом, чтобы прочесть загадку.':'Выбери карту для осмотра или очисти поиск.';
    }
    if(!page)return 'Выбери лист. Справа указано, сколько карт открыто.';
    if(aim==='first'){
      const n=missingLeaves(s).length;
      if(!n)return 'Нажми «2 карты» за столом. Для Жизни нужно три ингредиента.';
      return 'Для Сада нужна Жизнь. Открой ещё '+n+(n===1?' карту':n>=2&&n<=4?' карты':' карт')+' на первых трёх листах.';
    }
    if(aim==='missing'&&waypoint&&!grade)return 'Нажми на выделенную рубашку, чтобы прочесть загадку. Или выбери другую карту.';
    if(page>=appendix&&s.veil.red.length===ordered.length)return 'Ты собрал все оттиски. Открой карту и прочти её тайную запись.';
    if(page>=appendix){
      if(s.veil.cleared<9)return 'Победи дважды за поход. Выбери одну из сыгранных карт для оттиска.';
      if(s.seen.size===s.veil.red.length)return 'Для нового оттиска открой ещё одну карту.';
      if(canPrint(s)&&ids.length)return imprintEffect;
      if(s.veil.run)return 'Заверши поход, чтобы потратить искры на оттиск.';
      if(s.veil.sparks<AshVeil.imprintPrice)return 'Побеждай стражей. Три искры дают оттиск на открытую карту.';
      return 'Нанеси оттиск на открытую карту за три искры.';
    }
    if(aim==='rank'&&waypoint&&canRaise(s,waypoint))return 'Открой «'+N[waypoint]+'» и выбери «Повысить карты».';
    if(aim==='known'&&!waypoint)return 'Все открытые карты уже отмечены багровым оттиском.';
    if(aim==='known'&&s.veil.cleared>=9&&waypoint&&!s.veil.red.includes(waypoint))return 'Выбери открытую карту и разверни «Багровый оттиск».';
    if(aim==='rank'&&!waypoint)return 'Для ранга II нужны четыре одинаковые карты I ранга'+(s.seen.has('gold')?' и монета.':'.');
    if(grade){
      if(ids.every(id=>(s.records[id]??-1)>=grade))return 'Бонус уже действует. Карты можно тратить — ранг в Атласе сохранится.';
      return 'Собери весь лист в ранге '+R[grade]+(grade===3?'':' или выше')+', чтобы получить бонус.';
    }
    if(ids.some(id=>s.seen.has(id)&&canRaise(s,id)))return '↑ Можно повысить ранг. Нажми на карту со стрелкой.';
    if(guided()&&page===1&&s.seen.size<=6)return 'Справа внизу — запас копий. Нажми на карту или листай стрелками.';
    if(ids.some(id=>!s.seen.has(id)))return 'Загадка на рубашке подскажет рецепт.';
    return 'Нажми на карту для осмотра. Цифры I–IV покажут награды за набор.';
  }
  function turnLeaf(book,dir){
    const pane=book.parentElement;
    pane.querySelector('.b-turn')?.remove();
    api.tone(0,'page');
    if(matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('still-table')||!book.children.length)return;
    const single=matchMedia('(max-width:740px) and (orientation:portrait)').matches;
    const leaf=book.querySelector(dir>0||single?'.b-right':'.b-left');
    if(!leaf?.animate)return;
    leaf.inert=true;leaf.classList.add('b-turn');
    for(const node of leaf.querySelectorAll('[data-desk],[data-plate]')){delete node.dataset.desk;delete node.dataset.plate}
    pane.append(leaf);
    const anim=leaf.animate([{transform:'rotateY(0)'},{transform:'rotateY('+(-dir*78)+'deg)',opacity:.95,offset:.77},{transform:'rotateY('+(-dir*97)+'deg)',opacity:0}],{duration:330,easing:'ease-in-out'});
    anim.onfinish=anim.oncancel=()=>leaf.remove();
  }
  function drawBook(dir=0){
    const s=state(),sheets=bookPages(),book=$('.b-spread'),find=!!bookSearch(query);
    page=Math.max(0,Math.min(page,sheets.length-1));
    const set=sheets[page],ids=set?.cards||[],index=!set,red=!find&&page>=appendix;
    if(set?.id)chapter=page;
    const active=document.activeElement,focus=active?.dataset.desk;
    const moveFocus=dir&&active?.matches(':focus-visible')&&(book.contains(active)||focus?.startsWith('book:'));
    if(dir)turnLeaf(book,dir);
    const hero=ids.includes(highlight)&&s.seen.has(highlight)?highlight:ids.find(id=>s.seen.has(id));
    if(hero&&!highlight)highlight=hero;
    if(index)book.innerHTML=contentsPage(s);
    else{
      const cover=aim==='first'?gardenRiddle():hero?bookArt(s,hero,ids.length===1):'<div class="b-front">'+icon('crest')+'</div><h3>Последняя осень</h3><p>'+
        (red?'У пепла нет голоса. У тех, кто жил, он остался.':find&&!ids.length?'Проверь написание имени или введи его часть.':'Чернила выцвели. На полях каждой главы один и тот же почерк. Твой.')+'</p>';
      const useInk=canPrint(s);
      const empty='<div class="b-empty">'+(find?icon('crest')+'<strong>Совпадений нет</strong>'+btn('book:return','К книге','b-brown'):
        '<div class="b-seal">'+icon('crest')+'</div>'+btn(useInk?'shelf:known':'veil',useInk?'Выбрать карту':'Войти за Завесу','b-brown'))+'</div>';
      const imprint=useInk&&ids.length?btn('shelf:known','Выбрать карту · 3 искры','b-brown'):imprintEffect;
      const backToShelf=ids.length?btn('book:return','Вернуться к книге','b-brown'):'Открытую карту можно найти по части имени.';
      const reward=aim==='first'?gardenMeter(s):set.id?bonus(s,set):'<div class="b-info b-extra"><small>'+(red?imprint:backToShelf)+'</small></div>';
      book.innerHTML='<div class="b-page b-left">'+cover+'</div><div class="b-page b-right"><h3>'+set.name+'</h3>'+
        '<div class="b-grid" data-count="'+ids.length+'">'+(ids.map((id,i)=>plate(s,id,!!set.id,i)).join('')||empty)+'</div>'+reward+'</div>';
    }
    const label=index?'Листы I–X':set.id?'Лист '+page+' / '+volumes.length:(red?'Оттиски ':'Поиск ')+(red?page-appendix+1:page+1)+' / '+(red?sheets.length-appendix:sheets.length);
    $('.b-folio').textContent=label;
    const caption=$('.b-caption');
    if(aim==='garden'&&!grade)caption.innerHTML='<button data-site="garden" class="b-to-garden">Жизнь открыта · К Саду без имени '+icon('next')+'</button>';
    else caption.textContent=bookHint(s,ids,find);
    book.parentElement.classList.toggle('b-intro',!find&&guided()&&page===1&&s.seen.size<=6&&!aim&&!grade);
    $('.b-prev').disabled=!page;$('.b-next').disabled=page===sheets.length-1;
    const back=icon('prev')+'<span>К листу '+bookNumerals[chapter]+'</span>';
    put($('.b-contents'),index?back:icon('atlas')+'<span>Оглавление</span>');
    put($('.b-crimson'),red?back:icon('spark')+'<span>Оттиски</span> '+s.veil.red.length);
    $('.b-contents').setAttribute('aria-pressed',String(index));
    $('.b-crimson').setAttribute('aria-pressed',String(red));
    for(const tile of book.querySelectorAll('[data-plate]')){
      if(aim==='first')continue;
      const preview=()=>{
        const id=tile.dataset.plate;
        if(highlight===id||!book.querySelector('.b-left')?.offsetWidth)return;
        highlight=id;
        book.querySelector('.b-left').innerHTML=bookArt(s,id,ids.length===1);
        window.ArchiveAssets.check();
      };
      // Enter also fires when a fresh spread appears beneath a stationary pointer.
      tile.onpointermove=e=>{if(e.pointerType==='mouse'&&(e.movementX||e.movementY))preview()};
      tile.onfocusin=preview;
    }
    const sameReward=focus?.startsWith('reward:')&&book.querySelector('[data-desk="'+focus+'"]');
    if(sameReward)sameReward.focus({preventScroll:true});
    else if(moveFocus)book.querySelector(index?'.b-here':'.b-grid button')?.focus({preventScroll:true});
    window.ArchiveAssets.check();
  }
  function forge(i,wanted){
    const s=state(),old=s.sources[i];
    const ids=[...new Set([...LabCatalog.elements,'life'])];
    if(wanted&&ids.includes(wanted))ids.unshift(...ids.splice(ids.indexOf(wanted),1));
    const list=ids.flatMap(id=>s.stock[id].map((n,q)=>{
      if(!n)return '';
      const current=id===old?.id&&q===old.q, highlight=id===wanted&&!current;
      const reason=current?'Уже в Кузне':s.awake.has(id)?'В руке '+n:
        'Розжиг · '+Math.min(4,s.stock[id].reduce((a,v)=>a+v,0))+'/4';
      return '<div>'+card(id,q,current?'disabled':'data-desk="source:'+i+':'+id+':'+q+'"'+(highlight?' data-wanted':''))+
        '<span>'+N[id]+' '+R[q]+'</span><small>'+reason+'</small></div>';
    })).join('');
    const empty=wanted&&!s.stock[wanted].some(Boolean);
    const already=empty&&s.sources.some(x=>x.id===wanted);
    const source=old?N[old.id]+' '+R[old.q]:'Свободное место';
    const advice=already?copy('Источник уже установлен. Забери готовые копии.'):
      empty?copy('В руке пока нет карты «'+N[wanted]+'».')+'<button class="primary" data-hint="'+wanted+'">Открыть рецепт</button>':
      copy(wanted?'Выбери карту «'+N[wanted]+'». Прежний источник и копии вернутся в руку.':'Нажми на карту. При замене прежняя карта и готовые копии вернутся в руку.');
    panel('Источник · '+source,advice+(old&&old.q>0?copy('Источник может дать копию своего ранга или ниже.'):'')+
      '<div class="d-grid">'+(list||copy('Забери готовые копии, чтобы поставить их в Кузню.'))+'</div>'+
      '<details class="a-tip"><summary>Как работает Кузня?</summary>'+copy(stages[1][1])+
      copy('После 120 готовых копий источник постепенно остывает. Забери их, чтобы вернуть полную скорость.')+'</details>','d-forge');
  }
  function handle(b){
    if(b.hasAttribute('data-hint-table')||b.dataset.veil||b.dataset.awakeOpen)fromShelf=false;
    const command=b.dataset.desk||(b.id==='nav-atlas'?'atlas':'');
    if(!command)return false;
    if(read().busy||!b.isConnected)return true;
    const [action,a,id,q]=command.split(':');
    switch(action){
      case 'signs':anatomy(id,+q,+a);break;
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
      case 'glance':api.tone(+id,'lift',a);fromShelf=false;api.inspect(a,+id);break;
      case 'sound':api.sound();audioLabel();break;
      case 'table':api.clear();if(matchMedia('(max-width:750px)').matches)$('#table').scrollIntoView({block:'start'});break;
      case 'toForge':{
        const collect=$('#collect');
        if(!collect.disabled)collect.focus({preventScroll:true});
        $('#table .production').scrollIntoView({block:'center',behavior:document.body.classList.contains('still-table')||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
        break;
      }
      case 'switch':{
        const cards=state().stock[a],current=state().q[a];
        panel('Ранг · '+N[a],'<div class="a-options">'+cards.map((v,q)=>v?
          '<button class="secondary" data-mobile-rank data-rank="'+a+'" data-q="'+q+'" aria-pressed="'+(q===current)+'"><b>'+R[q]+'</b>'+api.expedition.badges({id:a,q},v)+'<span>В руке · '+v+'</span></button>':'').join('')+'</div>','a-ranks');
        break;
      }
      case 'skip':state().veil.tips=false;api.persist();render();break;
      case 'tips':state().veil.tips=!guided();api.persist();render();help(coach);break;
      case 'coach':help(+a);break;
      case 'example':{
        const sample=ordered.find(k=>!LabCatalog.elements.slice(0,4).includes(k)&&state().seen.has(k))||'fire';
        const q=state().records[sample]||0;
        api.inspect(sample,q);anatomy(sample,q,0);break;
      }
      case 'help':coach=0;help();break;
      case 'leave':location.replace('game.html?build=5.9.0');break;
      case 'practice':api.persist();location.assign('game.html?learn=1&build=5.9.0');break;
      case 'left':case 'right':$('#hand-rail').scrollBy({left:(action==='left'?-1:1)*$('#hand-rail').clientWidth*.75,behavior:'smooth'});break;
      case 'forge':forge(+a,id);break;
      case 'pickslot':{
        fromShelf=false;
        const s=state();
        const slots=Array.from({length:Math.min(s.sources.length+1,s.thirdUnlocked?3:2)},(_,i)=>{
          const x=s.sources[i],label=x?N[x.id]+' '+R[x.q]:'Свободно';
          return btn('source:'+i+':'+id+':'+a,label);
        }).join('');
        panel('Куда поставить карту «'+N[id]+'» '+R[+a]+'?',copy('Готовые копии и прежний источник вернутся в руку.')+'<div class="panel-actions">'+slots+'</div>','d-forge');
        break;
      }
      case 'source':fromShelf=false;close();api.replaceSource(+a,id,+q);break;
      case 'world':api.world();break;
      case 'veil':api.openVeil();break;
      case 'flip':api.tone(0,'flip');api.flip();break;
      case 'atlas':openAtlas();break;
      case 'book':bookAction(a,id);break;
      case 'shelf':openAtlas(a,id);break;
      case 'prevPage':turnPage(-1);break;
      case 'nextPage':turnPage(1);break;
      case 'reward':grade=+a;drawBook();break;
      case 'ending':ending();break;
      case 'thaw':thaw(+a);break;
      case 'upgrade':showTier(+a);break;
      case 'hero':case 'look':case 'hint':
        api.tone(0,'page');fromShelf=true;highlight=a;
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
      '<div class="e-balance"><span>Для Кузни '+Math.min(available,4)+' из 4</span><span>'+emblem('spark')+' Искры · '+sparks()+'</span></div>'+
      copy('Вместо трёх карт можно отдать одну искру за победу над стражем. Повторный запуск бесплатный.')+
      (!ready?btn('repeat:'+quote.missing+':'+id,'Ещё '+quote.missing+' · К рецепту '+icon('next'),'d-text'):'')+
      (ready||sparks()?'<div class="e-slots"><strong>Куда поставить источник?</strong><div>'+sources+'</div>'+
        '<small>Заберём готовые карты и вернём прежний источник в руку.</small></div>'+
        '<div class="panel-actions">'+(ready?button('copies','Потратить 3 карты',quote.ok):'')+
        (sparks()?button('spark',emblem('spark')+' Потратить искру',spark.ok):'')+'</div>':
        '<div class="panel-actions"><button class="secondary" data-close>К столу</button>'+btn('veil','В бой за искрой','primary')+'</div>'),'e-awaken');
  }
  function refreshChronicle(){
    const book=$('.e-chronicle');
    if(!book)return;
    const top=book.scrollTop;
    const expanded=[...book.querySelectorAll('details')].map(e=>e.open);
    const buttons=[...book.querySelectorAll('button,summary')], focused=buttons.indexOf(document.activeElement);
    chronicle();
    const sheet=$('.e-chronicle');
    sheet.querySelectorAll('details').forEach((e,i)=>e.open=!!expanded[i]);
    if(focused>=0)sheet.querySelectorAll('button,summary')[focused]?.focus({preventScroll:true});
    sheet.scrollTop=top;
  }
  function chronicle(){
    const s=state(),v=s.veil,story=window.AshStory;
    const complete=v.cleared>=9&&s.worldDone.length===12&&s.seen.size===55;
    const objectives=[
      ['veil','Завеса','Победи девять стражей. Каждый хранит память о прежней весне и искру для Кузни.',Math.min(v.cleared,9),9],
      ['world','Мир','Восстанови 12 мест с помощью карт. Очаг, мост и обсерватория открывают новые ранги.',s.worldDone.length,12],
      ['atlas','Атлас','Верни 55 образов мира. На пустых страницах ищи подсказки к рецептам.',s.seen.size,55]
    ];
    const trail=objectives.map(([key,title,desc,n,max])=>btn(key,icon(key)+
      '<span><strong>'+title+'<small>'+n+' / '+max+'</small></strong>'+desc+'</span>'+icon('next'),'e-link')).join('');
    const leaves=volumes.filter(v=>v.cards.every(k=>s.seen.has(k)));
    const notes=story?.margins?'<details class="e-pages a-margins"><summary>Записи на полях · '+leaves.length+' / '+volumes.length+'</summary>'+
      leaves.map(v=>'<p><b>'+v.name+'</b><i>'+story.margins[v.id]+'</i></p>').join('')+'</details>':'';
    const records=(title,rows,n,names)=>!n?'':'<details class="e-pages"><summary>'+title+'</summary>'+
      rows.slice(0,n).map((scene,i)=>'<p><b>'+names[i]+'</b><i>'+scene.before+'</i>'+scene.after+'</p>').join('')+'</details>';
    panel('Последняя осень','<div class="e-letter">'+brow('Запись на полях')+
      '<blockquote>«Всё, что однажды существовало, оставляет след в пепле». </blockquote></div>'+
      copy('Реки остановились. Опустели дома. Последние дети выросли, так и не услышав птиц. Ты можешь вернуть весну. Пройди все три пути, чтобы открыть последний лист.')+
      '<div class="e-journey">'+trail+'</div>'+
      (complete?btn('ending',state().springSeen?'Перечитать финал':'Прочесть финал','primary'):'')+
      notes+(story?records('Память стражей',story.guardians,Math.min(v.cleared,9),AshVeil.guardians.map(g=>g[1]))+
        records('Память мест',story.places,s.worldDone.length,E.content.world.map(p=>p.name)):'')+
      '<div class="panel-actions"><button class="secondary" data-close>К столу</button>'+btn('help','Как играть','d-text')+'</div>','e-chronicle');
  }
  // Keep the explanation next to the real card. The player can leave at any step.
  function anatomy(id,q,step){
    const sheet=$('.inspector');
    if(!sheet)return;
    const tips=[
      ['Ранг '+R[q],'Вверху слева указан ранг. За каждый новый ранг карта наносит ещё 2 урона.','Где запас?','.rank-mark'],
      ['В руке · '+state().stock[id][q],'Справа внизу — копии этого ранга. Слияние и ход в бою тратят по одной. Запись в Атласе останется.','Как атаковать?','.va-quantity'],
      ['Школа и урон','Слева — знак школы. Молния показывает урон. На столе нажми на эти знаки, чтобы прочесть эффект.','Понятно','.e-icons']
    ];
    if(state().lesson?.id===id){
      state().lesson=tips[step]?{id,q,step}:null;
      api.persist();
    }
    const teaching=sheet.querySelector('.a-teach');
    sheet.querySelectorAll('.a-focus').forEach(n=>n.classList.remove('a-focus'));
    if(!tips[step]){
      sheet.classList.remove('a-reading');
      api.resizeFace();
      teaching?.remove();
      sheet.querySelector('[data-veil="open"]')?.classList.add('a-focus');
      const details=sheet.querySelector('.inspect-details');
      details.scrollTop=0;
      sheet.querySelector('[data-veil="open"]')?.focus({preventScroll:true});
      sheet.querySelector('[data-veil="open"]')?.scrollIntoView({block:'nearest'});
      return;
    }
    const [label,desc,next,selector]=tips[step];
    const cue=sheet.querySelector(selector);
    if(!teaching){
      sheet.classList.add('a-reading');
      api.resizeFace();
      sheet.querySelector('.e-facts').insertAdjacentHTML('afterend','<section class="a-teach" aria-live="polite"></section>');
    }
    cue?.classList.add('a-focus');
    const page=sheet.querySelector('.a-teach');
    page.innerHTML=brow('Как читать карту · '+(step+1)+' / 3')+'<h3>'+label+'</h3>'+copy(desc)+
      '<div>'+(step<2?btn('signs:3:'+id+':'+q,'Пропустить','d-text'):'')+btn('signs:'+(step+1)+':'+id+':'+q,next+icon('next'),'primary a-focus')+'</div>';
    if(step>0)page.querySelector('.primary').focus({preventScroll:true});
  }
  function cardFacts(id,q){
    const s=state(),a=AshVeil.stats({id,q}),n=s.stock[id][q];
    const role=[
      'Пламя наносит ещё 2 урона, если прошлой картой было Пламя или Влага.',
      'Камень блокирует до 3 урона от ответного удара стража.',
      'Лампа — твоё здоровье. До ответа стража Влага вернёт до 2 делений.',
      'Ветер добавляет 3 к урону следующей карты в этом бою.'
    ][a.type];
    return '<div class="e-icons"><span>'+emblem(a.type)+AshVeil.signs[a.type]+'</span><span>'+emblem('hit')+'Урон '+a.power+'</span></div>'+
      '<p class="e-role">'+role+'</p>'+
      (s.veil.red.includes(id)?'<p class="e-red">Первым ходом бьёт на 1 сильнее и не сгорает.</p>':'')+
      (!n?copy('В руке нет копий этого ранга.'):'');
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
    const face=$('.inspector .face.front .card'),lore=$('.inspector .lore'),red=s.veil.red.includes(id);
    face.insertAdjacentHTML('beforeend',api.expedition.quantity(s.stock[id][q]));
    $('.inspector [data-listen]')?.remove();
    lore.textContent=window.AshStory?.lore?.[id]||E.content.lore[id];
    if(red)lore.innerHTML+='<span class="a-voice">'+window.AshStory.whispers[id]+'</span>';
    if(!firstFind||!guided()){
      const formula=!discovery&&E.content.recipes.some(r=>r.at(-1)===id)?
        '<button data-hint="'+id+'" class="d-text a-signs a-recall">Рецепт</button>':'';
      lore.insertAdjacentHTML('afterend','<div class="a-manual">'+btn('signs:0:'+id+':'+q,icon('help')+' Как читать карту','d-text a-signs')+formula+'</div>');
    }
    if(makes(id)&&!s.awake.has(id)&&s.stock[id][q]>0){
      const n=s.stock[id].reduce((sum,c)=>sum+c,0);
      lore.insertAdjacentHTML('afterend','<button class="e-launch" data-awake-open="'+id+'" data-q="'+q+'">'+
        icon('forge')+' Кузня · '+Math.min(4,n)+' из 4'+(sparks()?' или 1 искра':'')+icon('next')+'</button>');
    }
    if(s.veil.cleared>=AshVeil.guardians.length&&!s.veil.red.includes(id)&&s.seen.has(id)){
      const cost=AshVeil.imprintPrice;
      const pay=s.veil.run?copy('Сначала заверши поход.'):sparks()<cost?
        copy('У тебя '+sparks()+' из '+cost+' искр. За каждого побеждённого стража получишь ещё одну.'):
        btn('imprint:'+id+':'+q,'Нанести оттиск за '+cost+' искры','primary');
      insert('.inspector .e-facts','beforeend','<details class="e-print"><summary>'+emblem('spark')+
        ' Багровый оттиск · '+cost+' искры</summary>'+copy('Все копии этой карты навсегда станут багровыми. На первом ходу она получит +1 к урону и останется в запасе.')+pay+'</details>');
    }
    const helpForge=$('.inspector [data-use-catalyst]');
    if(discovery&&helpForge){
      helpForge.textContent='В Кузню';
      const actions=$('.inspector .panel-actions');
      actions.classList.add('a-placement');
      actions.append(helpForge);
    }
    const raise=$('.inspector [data-promote]');
    if(raise){
      const can=E.promotion(s,id,0).ok;
      if(guided()&&can&&!Object.values(s.records).some(q=>q>0))raise.classList.add('a-focus');
      if(!s.worldDone.length&&guided())raise.querySelector('.promotion-price').textContent='Ранг II откроет Первый очаг в Мире';
    }
    if(firstFind&&guided()){
      sheetHint('За Завесой ждёт первый страж. Победи его и забери искру, чтобы получать копии в Кузне.');
      anatomy(id,q,s.lesson?.step||0);
    }
    if(discovery&&guided()&&id==='gold')sheetHint('За открытие +20 монет на повышение рангов. Дальше зарабатывай их в Делах. Карту «Золото» сохрани для Мира.');
    if(discovery&&guided()&&E.triplesUnlocked(s)&&!s.lifeGuideSeen){
      sheetHint('Первые три листа заполнены. Нажми «2 карты» у кнопки слияния, чтобы добавить третье место.');
      s.lifeGuideSeen=true;
      api.persist();
    }
    if(discovery&&guided()&&LabCatalog.helperIDs.includes(id)&&LabCatalog.helperIDs.filter(k=>s.seen.has(k)).length===1)sheetHint('Первый помощник. Оставь его в Кузне или возьми с собой в бой. Сменишь помощника — карта вернётся в руку.');
    if(discovery&&!firstFind&&!$('.inspector .a-why')){
      const set=volumes[chapterOf(id)-1],margin=window.AshStory?.margins?.[set?.id];
      if(margin&&set.cards.every(k=>s.seen.has(k)))
        $('.inspector .panel-actions').insertAdjacentHTML('beforebegin','<details class="a-tip a-seal"'+
          (s.worldDone.length===12&&s.veil.cleared>=9&&matchMedia('(min-width:801px) and (min-height:650px), (min-height:800px)').matches?' open':'')+'><summary>Лист собран · '+E.bonusText(set,0)+'</summary>'+copy(margin)+'</details>');
    }
    function sheetHint(t){$('.inspector .panel-actions').insertAdjacentHTML('beforebegin','<p class="a-why">'+t+'</p>')}
    if(fromShelf){$('.inspector .panel-actions [data-close]').textContent='В Атлас';$('.inspector .close').setAttribute('aria-label','В Атлас')}
  }
  return {practice,shelf,openAtlas,refreshChronicle,promotion,awaken,layout,update,handle,toggle,help,panelReady,inspected,goBack,beforeCraft,audioLabel};
};
