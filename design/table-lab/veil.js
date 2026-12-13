/* A short expedition inside the original table economy. No second inventory. */
(function(root,make){
  const node=typeof module==='object'&&module.exports;
  const E=node?require('../../next/engine.js'):root.NextEngine;
  const rules=make(E);
  if(node){module.exports=rules;return}
  root.AshVeil=rules;
  // UI saves already include extra fields in the core. Validate the expedition on all reads.
  const read=E.load;
  E.load=function(input){
    const s=read(input), raw=typeof input==='string'?JSON.parse(input):input;
    s.veil=rules.restore(raw.data.veil,s);
    return s;
  };
  E.content.recipeRanks.energy=0;
})(globalThis,function(E){
  'use strict';
  const C=E.content,ids=Object.keys(C.names),base=ids.slice(0,4);
  const schools=[
    'fire lava metal lightning coal sulfur copper gold dragon phoenix chimera fireflower ember-spirit thunder-spirit',
    'earth clay stone brick crystal magnet salt golem ivy mandrake salt-spirit rust-spirit dust-spirit',
    'water steam moss life ice sea acid poison leviathan dryad orchid saltplant drowned ice-spirit',
    'air energy dust mist cloud silver moon death wisp sylph moonflower wind-spirit star-spirit aurora-spirit'
  ].map(s=>s.split(' '));
  const signs=['Пламя','Камень','Влага','Ветер'];
  const school=id=>schools.findIndex(group=>group.includes(id));
  const kinds=signs;
  const guardians=[
    ['golem','Слепой привратник',9,[2,4,1,2,4],[0,1,2,3,0],'Из щели в каменном лице сыплется пепел. Между зубов зажат обрывок твоего имени.'],
    ['wisp','Огонь на болоте',12,[1,4,3,1,4],[3,2,0,1,2],'Этот огонь качается в такт твоему дыханию. Кто зажёг его по ту сторону трясины?'],
    ['dragon','Пожиратель клятв',15,[4,1,4,2,4],[1,0,3,2,1],'Ты узнаёшь узор на чешуе. Такие же знаки выжжены на обложке Атласа.'],
    ['dryad','Мать сухих корней',16,[3,2,4,1,5],[2,3,1,0,2],'Её дети тянутся к жару лампы. Среди корней лежит твой первый перстень.'],
    ['leviathan','Хозяин отлива',18,[1,5,2,5,3],[3,1,0,2,1],'На дне обнажилась лестница. Вниз ведут следы босых ног. Все они твои.'],
    ['sylph','Певчая пустоты',20,[3,4,1,4,5],[2,0,3,1,2],'Знакомый голос напевает последние строки погребального обряда.'],
    ['chimera','Сшитый из имён',22,[4,2,5,3,4],[1,2,0,3,1],'Из каждой глотки звучит иное имя. Одно из них заставляет тебя обернуться.'],
    ['phoenix','Последнее светило',25,[5,3,4,2,6],[1,3,2,0,2],'Когда погасло небо, ты запер его огонь в последней странице. Теперь он просится наружу.'],
    ['rust-spirit','Хранитель без лица',28,[3,5,4,4,6],[3,1,2,0,3],'На пороге Архива ждёт пустой доспех. В прорези шлема ты видишь собственные глаза.']
  ];
  const laws=[
    '', '',
    'Чешуя гасит 2 урона, если не попасть в слабость.',
    'Любая карта Влаги лечит стража на 2 перед ударом.',
    'Повторишь школу подряд — получишь на 3 урона больше.',
    'Первый удар вдвое слабее, если это не Ветер.',
    'Два раза подряд одна школа не наносит урона.',
    'Один раз возродится с 5 силами, если добить Пламенем или Ветром.',
    'Последний удар должен попасть в слабость.'
  ];
  const initial=()=>({cleared:0,red:[],deck:[],run:null});
  const int=(n,m)=>Number.isInteger(n)&&n>=0&&n<=m;
  const okList=(xs,max,f)=>Array.isArray(xs)&&xs.length<=max&&xs.every(f);
  function restore(v,s){
    if(v==null)return initial();
    const known=id=>ids.includes(id)&&s.seen.has(id);
    const valid=c=>c&&known(c.id)&&int(c.q,3);
    const hand=h=>okList(h,5,valid)&&new Set(h.map(c=>c.id)).size===h.length;
    const r=v.run;
    if(!int(v.cleared,999999)||!okList(v.red,55,known)||!hand(v.deck))throw Error('veil');
    if(r){
      if(!['camp','battle','lost'].includes(r.phase)||!int(r.wins,3)||!int(r.light,6)||
         (r.reborn!=null&&r.reborn!==true)||!int(r.hp,70)||!int(r.wind,3)||!int(r.turn,5)||!hand(r.hand)||
         !okList(r.played,15,valid)||!int(r.rests,2)||r.rests>r.wins||
         r.phase==='camp'&&!r.wins||r.phase==='battle'&&(r.wins===3||!r.hand.length||!r.hp||!r.light||r.turn+r.hand.length>5))
        throw Error('veil run');
    }
    return v;
  }
  function boss(v,depth=v.run?.wins||0){
    const n=v.cleared+depth,index=n%guardians.length,cycle=Math.floor(n/guardians.length);
    const [image,title,hp,hits,weak,lore]=guardians[index];
    const shift=cycle%5;
    return {image,title,lore,law:laws[index],index,cycle,hp:hp+Math.min(10,cycle*3),hits:hits.map((_,i)=>hits[(i+shift)%5]),weak:weak.map((_,i)=>(weak[(i+shift)%5]+cycle)%4)};
  }
  function stats(c){
    const type=school(c.id),complexity=base.includes(c.id)?0:C.elements.includes(c.id)?1:2;
    return {type,power:(type===0?3:1)+c.q*2+complexity,guard:type===1?3:0,heal:type===2?2:0,wind:type===3?3:0};
  }
  function enter(s,deck,rest=false){
    const v=s.veil,old=v.run;
    if(old&&(old.phase!=='camp'||old.wins>=3)||!old&&rest||!Array.isArray(deck)||deck.length<3||deck.length>5||
      !deck.every(c=>c&&s.seen.has(c.id)&&int(c.q,3)&&s.stock[c.id][c.q]>0)||
      new Set(deck.map(c=>c.id)).size!==deck.length)return false;
    const hand=deck.map(({id,q})=>({id,q}));
    v.deck=hand.slice();
    v.run={phase:'battle',hand,turn:0,wind:0,hp:boss(v).hp,
      wins:old?.wins||0,light:!old||rest?6:old.light,played:old?.played||[],rests:(old?.rests||0)+Number(rest)};
    return true;
  }
  function preview(s,i){
    const v=s.veil,r=v.run,c=r?.hand[i];
    if(!c||r.phase!=='battle'||!s.stock[c.id][c.q])return;
    const b=boss(v),a=stats(c),weak=b.weak[r.turn]===a.type,red=v.red.includes(c.id)&&!r.turn;
    const repeat=r.turn>0&&school(r.played.at(-1).id)===a.type;
    let damage=a.power+r.wind+2*Number(weak)+Number(red);
    if(b.index===2&&!weak)damage=Math.max(0,damage-2);
    if(b.index===5&&!r.turn&&a.type!==3)damage=Math.floor(damage/2);
    if(b.index===6&&repeat)damage=0;
    const healed=b.index===3&&a.type===2?Math.min(b.hp,r.hp+2):r.hp;
    let hp=Math.max(0,healed-damage);
    const rises=b.index===7&&!hp&&!r.reborn&&[0,3].includes(a.type);
    if(rises)hp=5;
    if(b.index===8&&!weak&&!hp)hp=1;
    const loss=hp?Math.max(0,b.hits[r.turn]+(b.index===4&&repeat?3:0)-a.guard):0;
    const light=Math.max(0,Math.min(6,r.light+a.heal)-loss);
    return {...a,rises,weak,red,hp,damage,light,loss};
  }
  function play(s,i){
    const r=s.veil.run,p=preview(s,i);
    if(!p)return;
    const [card]=r.hand.splice(i,1);
    s.stock[card.id][card.q]--;
    if(p.rises)r.reborn=true;
    r.played.push(card);r.turn++;r.wind=p.wind;r.hp=p.hp;r.light=p.light;
    if(!r.hp){r.wins++;r.phase='camp'}
    else if(!r.light||!r.hand.length)r.phase='lost';
    E.recoverMissing(s);
    return p;
  }
  function spoils(r){
    const n=r.wins,small=8*(n-r.rests);
    const stock={fire:small,earth:small};
    if(n>=2)Object.assign(stock,{water:small,air:small});
    return {stock,copies:n,red:n>=2,gold:n*n*2};
  }
  function bank(s,i){
    const v=s.veil,r=v.run,c=r?.played[i];
    if(!c||r.phase!=='camp')return;
    const loot=spoils(r);
    for(const [id,n] of Object.entries(loot.stock))s.stock[id][0]+=n;
    s.stock[c.id][c.q]+=loot.copies;
    if(loot.red&&!v.red.includes(c.id))v.red.push(c.id);
    if(s.seen.has('gold'))s.gold+=loot.gold;
    const ending=Math.floor(v.cleared/9)<Math.floor((v.cleared+r.wins)/9);
    v.cleared+=r.wins;v.run=null;
    return {...loot,card:c,ending};
  }
  return {initial,restore,guardians,school,signs,kinds,stats,boss,enter,preview,play,spoils,bank};
});


if(typeof window!=='undefined') window.AshVeil.mount=function(api){
  const V=window.AshVeil,C=NextEngine.content,N=C.names,R=['I','II','III','IV'];
  const {panel,card,close,draw,tone,world,reset}=api;
  const state=api.state;
  let deck=[],tiers={},rest=false,filter=-1,log='',marked=-1;
  const btn=(key,text,cl='secondary',off=false)=>'<button data-veil="'+key+'" class="'+cl+'" '+(off?'disabled':'')+'>'+text+'</button>';
  const plate=(c,key,extra='')=>card(c.id,c.q,'data-veil="'+key+'" '+extra);
  const title=x=>'<div class="v-kicker">'+x+'</div>';
  const line=x=>'<p class="v-copy">'+x+'</p>';
  const row=x=>'<div class="v-row">'+x+'</div>';
  const name=c=>N[c.id]+' '+R[c.q];
  const art=(b,q)=>'<div class="v-portrait" aria-hidden="true">'+card(b.image,q,'disabled tabindex="-1"')+'</div>';
  function effect(c){
    const t=V.stats(c);
    return ['Сильный удар','Блок до 3','Свет +2 до ответа','Следующий удар +3'][t.type];
  }
  function desc(c){
    const a=V.stats(c);
    return V.signs[a.type]+' · Удар '+a.power+(a.type?' · '+effect(c):'');
  }
  function summary(b){
    return '<div class="v-encounter">'+art(b,Math.min(3,Math.floor(b.index/3)+1))+'<div>'+title('Страж '+(b.index+1)+' из девяти')+'<h3>'+b.title+'</h3>'+line(b.lore)+'<div class="v-omen">Силы '+b.hp+' · Слабость на старте — '+V.signs[b.weak[0]]+'</div></div></div>';
  }
  function available(){
    const s=state();
    return [...s.seen].flatMap(id=>s.stock[id].map((n,q)=>({id,q,n})).filter(c=>c.n)).reverse();
  }
  function prepare(heal=false){
    rest=heal;filter=-1;log='';
    const s=state(),cards=available();
    deck=s.veil.deck.filter(c=>s.stock[c.id][c.q]);
    if(!deck.length&&cards.length<=5&&new Set(cards.map(c=>c.id)).size===cards.length)deck=cards.map(({id,q})=>({id,q}));
    tiers=Object.fromEntries(deck.map(c=>[c.id,c.q]));
    selection();
  }
  function selection(spot=0){
    const s=state(),v=s.veil,r=v.run,b=V.boss(v);
    const pool=available(),groups=new Map();
    for(const c of pool){
      if(!groups.has(c.id))groups.set(c.id,[]);
      groups.get(c.id).unshift(c);
    }
    const pick=[...groups].filter(([id])=>filter===-1||V.school(id)===filter)
      .map(([id,cards])=>cards.find(c=>c.q===tiers[id])||cards[0]);
    const recommended=b.index>=6?3:b.index>=3?2:1;
    const first=!v.cleared&&!r;
    const strip=groups.size>5?'<div class="v-filters">'+['Все',...V.signs].map((x,i)=>btn('filter:'+(i-1),x,filter===i-1?'active':'')).join('')+'</div>':'';
    const items=pick.map(c=>{
      const active=deck.some(x=>x.id===c.id&&x.q===c.q);
      const ranks=groups.get(c.id);
      const grades=ranks.length>1?'<div class="v-grades">'+ranks.map(g=>btn('rank:'+g.id+':'+g.q,R[g.q],g.q===c.q?'active':'')).join('')+'</div>':'';
      return '<div class="v-pick '+(active?'chosen':'')+'">'+plate(c,'choose:'+c.id+':'+c.q,'aria-pressed="'+active+'"')+'<span>'+V.signs[V.school(c.id)]+' · '+V.stats(c).power+'</span><small>Запас '+c.n+'</small>'+grades+'</div>';
    }).join('');
    const light=(!r||rest)?6:r.light;
    const notes=first?'Победи, пока горит лампа. Сыгранные карты сгорят, остальные останутся в руке.'+(s.worldDone.length?'':' Награда — топливо для Первого очага.'):'Сыгранные копии сгорят. Свет '+light+' из 6. '+(b.index>=3?'Желателен ранг '+R[recommended-1]+' или выше.':'');
    const onDeck=deck.length?deck.map(c=>btn('choose:'+c.id+':'+c.q,name(c)+' ×','v-token')).join(''):'Возьми от трёх до пяти разных карт.';
    panel('За Завесой',summary(b)+(b.law?'<div class="v-law">'+b.law+'</div>':'')+line(notes)+
      '<div class="v-roster '+(pool.length<=5?'v-compact':'')+'">'+strip+'<div class="v-pool">'+(items||line('Нет карт этой школы в руке.'))+'</div></div>'+
      '<div class="v-foot"><div class="v-chips">'+onDeck+'</div>'+
      (log?line(log):pool.length<3?line('Вернись к столу и пополни запас в Кузне.'):line(first?deck.length===pool.length?'Цифра рядом со школой — сила удара. Нажми на карту, чтобы снять её.':'Выбери от трёх до пяти карт. Нажми на карту для замены.':'Под картой указаны школа и удар. Ранг можно сменить до боя.'))+
      row(btn(r?'open':'return',r?'К добыче':'К столу')+btn('start','Начать бой · '+deck.length+' / 5','primary',deck.length<3))+'</div>','v-panel v-prepare');
    document.querySelector('.v-roster').scrollTop=spot;
  }
  function battle(){
    const s=state(),v=s.veil,r=v.run,b=V.boss(v),t=r.turn;
    const target=V.signs[b.weak[t]];
    const chosen=r.hand[marked],p=V.preview(s,marked);
    const text=chosen?(p?name(chosen)+' · '+effect(chosen)+(p.weak?' · Уязвимость +2':'')+(p.red?' · Багрянец +1':''):'Копии больше нет в запасе. Создай её за столом.'):'Выбери карту, чтобы увидеть исход хода.';
    const hint=p?(!p.hp?'Страж падёт без ответного удара.':!p.light?'Лампа погаснет. Ты потеряешь добычу.':r.hand.length===1?'Последняя карта. Силы удара не хватит.':(p.rises?'Страж возродится. ':'')+'Силы стража · '+p.hp+'. Свет лампы · '+p.light+' из 6.'):'Победи до того, как погаснет свет или кончатся карты.';
    const hand=r.hand.map((c,i)=>{
      const a=V.preview(s,i),z=V.stats(c);
      return '<div class="v-move '+(marked===i?'chosen ':'')+(a?.weak?'resonant':'')+'">'+plate(c,'aim:'+i,'aria-pressed="'+(marked===i)+'"')+'<span>'+V.kinds[z.type]+'</span><b>'+(a?'Удар '+a.damage:'Пусто')+'</b></div>';
    }).join('');
    const pattern=b.hits.slice(t+1,t+r.hand.length).map((hit,i)=>'<span>'+hit+' · '+V.signs[b.weak[t+1+i]]+'</span>').join('<i>›</i>');
    const lamp=Array.from({length:6},(_,i)=>'<i class="'+(i<r.light?'lit':'')+'"></i>').join('');
    panel(b.title,'<div class="v-duel">'+art(b,Math.min(3,Math.floor(b.index/3)+1))+
      '<div class="v-enemy"><div class="v-vitals">Силы стража <b>'+r.hp+' / '+b.hp+'</b></div><div class="v-track"><div style="width:'+100*r.hp/b.hp+'%"></div></div>'+
      '<div class="v-vitals">Свет лампы <b>'+r.light+' / 6</b></div><div class="v-lamp">'+lamp+'</div>'+
      '<div class="v-attack">Ответит на '+b.hits[t]+' · '+target+' бьёт на 2 сильнее</div></div></div>'+
      (r.hand.length>1?'<div class="v-sequence">Далее '+pattern+'</div>':'')+
      (b.law?'<div class="v-law">'+b.law+'</div>':'')+'<div class="v-report" role="status">'+(log||'Каждая карта играется один раз. Смотри, как меняется слабость стража.')+(r.wind?' Ветер · удар +3.':'')+'</div>'+
      '<div class="v-hand">'+hand+'</div><div class="v-preview">'+line(text)+line(hint)+'</div>'+
      row(btn('retreat','Отступить','v-link')+btn('play',p?'Сыграть · удар '+p.damage:'Выбери карту','primary',!p)),'v-panel v-battle');
  }
  function camp(){
    const s=state(),v=s.veil,r=v.run,b=V.boss(v,r.wins-1),next=V.boss(v);
    const loot=V.spoils(r);
    const extras=r.wins===1?'Победи второго стража за один поход, чтобы окрасить сыгранную карту багрянцем.':'Можно навсегда сделать одну сыгранную карту багровой. Первым ходом она бьёт на единицу сильнее.';
    const lootText=Object.keys(loot.stock).map(id=>N[id]+' ×'+loot.stock[id]).join(' · ')+(s.seen.has('gold')?' · Золото ×'+loot.gold:'');
    const more=r.wins<3?'<div class="v-next">'+title('Дальше · '+next.title)+line('Свет '+r.light+' из 6. Если проиграешь, лишишься всей добычи этого похода.')+row(btn('deeper','Рискнуть добычей')+(r.light<6?btn('rest','Заправить и идти','secondary'):''))+(r.light<6?line('Заправка уменьшит награду на 8 карт каждой стихии.'):line('Лампа полна.'))+'</div>':'';
    panel('Страж повержен',title(b.title+' · Побед в походе '+r.wins)+'<div class="v-hoard">'+line(lootText)+line('Верни '+['','одну копию','две копии','три копии'][r.wins]+' любой сыгранной карты.')+'</div>'+line(extras)+row(btn('prize','Забрать добычу','primary'))+more,'v-panel v-camp');
  }
  function prize(){
    const s=state(),r=s.veil.run,loot=V.spoils(r);
    const options=r.played.map((c,i)=>r.played.findIndex(x=>x.id===c.id&&x.q===c.q)!==i?'':'<div class="v-pick">'+plate(c,'take:'+i)+'<span>'+(s.veil.red.includes(c.id)?'Багровая':N[c.id])+' ×'+loot.copies+'</span></div>').join('');
    panel('Раздел добычи',line('Нажми на карту, чтобы завершить поход и вернуть её в запас.'+(loot.red?' Она получит багровую рамку навсегда.':''))+'<div class="v-pool">'+options+'</div>'+row(btn('open','Назад')),'v-panel');
  }
  function exit(lost){
    const v=state().veil,r=v.run,b=V.boss(v);
    const advice=[
      'Камень поглотит до трёх единиц удара. Ветер усилит следующую карту, а Влага вернёт свет.',
      'Оставь Камень на второй ход, чтобы блокировать тяжёлый удар. Можно восстановить свет Влагой.',
      'Следи за чешуёй. В каждый ход полезна другая школа. Возьми две разные карты Камня и повысь их ранг в Атласе.',
      'Избегай лечения корней. Возьми ещё одну карту Камня вместо второй карты Влаги.',
      'Чередуй школы, даже когда на руках два сильных Пламени. Оставь блок на второй удар.',
      'Начни с Ветра. Он пройдёт сквозь песню и усилит второй удар.',
      'Смени школу после каждого хода. Два разных названия ещё не означают разные школы.',
      'Сбереги Влагу или Камень для последнего удара. Две карты Камня могут удержать свет до конца.',
      'Посмотри, какая слабость будет у доспеха через ход. Сохрани подходящую карту для последнего удара.'
    ];
    panel(lost?(r.light?'Карты иссякли':'Лампа погасла'):'Покинуть Завесу?',
      line(lost?'Страж унёс добычу. Все несыгранные карты у тебя. Кузня продолжала работать.':'Сыгранные копии и добыча пропадут. Нажми крестик, чтобы просто отложить бой.')+
      (lost?line(advice[b.index]): '')+
      row((lost?'':btn('open','К бою'))+btn('abandon',lost?'К столу':'Отступить','primary')),'v-panel v-camp');
  }
  function open(){
    const r=state().veil.run;
    marked=-1;log='';
    if(!r)return prepare();
    if(r.phase==='battle')return battle();
    if(r.phase==='camp')return camp();
    exit(true);
  }
  function action(key){
    const [op,a,b]=key.split(':'),s=state(),v=s.veil,r=v.run;
    if(op==='open')return open();
    if(op==='return')return close();
    if(op==='world')return world();
    if(op==='rest'||op==='deeper')return prepare(op==='rest');
    if(op==='filter'){filter=+a;return selection()}
    if(op==='rank'){
      const y=document.querySelector('.v-roster').scrollTop;
      tiers[a]=+b;
      deck=deck.map(c=>c.id===a?{id:a,q:+b}:c);
      return selection(y);
    }
    if(op==='choose'){
      const i=deck.findIndex(c=>c.id===a),y=document.querySelector('.v-roster').scrollTop;
      log='';
      if(i>=0&&deck[i].q===+b)deck.splice(i,1);
      else if(i>=0)deck[i]={id:a,q:+b};
      else if(deck.length<5)deck.push({id:a,q:+b});
      else log='Все места заняты. Убери одну карту из набора.';
      tone(0);return selection(y);
    }
    if(op==='start'){
      if(!V.enter(s,deck,rest))return open();
      marked=-1;log='';reset();draw();return battle();
    }
    if(!r)return;
    if(op==='aim'){marked=+a;tone(0);return battle()}
    if(op==='play'){
      const c=r.hand[marked],p=V.play(s,marked);
      if(!p)return open();
      tone(c.q,'new');log=N[c.id]+' · удар '+p.damage+'. '+(p.loss?'Страж погасил '+p.loss+' ед. света.':'Свет не пострадал.');
      marked=-1;draw();
      if(r.phase!=='battle')return open();
      battle();
      const visual=document.querySelector('.v-duel');
      if(!document.body.classList.contains('still-table')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        visual.animate([{filter:'brightness(1.9)',transform:'translateX(4px)'},{transform:'translateX(-3px)'},{filter:'brightness(1)',transform:'none'}],{duration:320});
      return;
    }
    if(op==='retreat')return exit(false);
    if(op==='abandon'){v.run=null;close();draw();return}
    if(op==='prize')return prize();
    if(op==='take'){
      const won=V.bank(s,+a);if(!won)return;
      const c=won.card;
      draw();tone(c.q,'new');
      const first=!s.worldDone.length&&!s.worldJob;
      const ready=NextEngine.quoteWorld(s,'hearth').ok;
      panel(won.ending?'Имя возвращено':'Ты вернулся',title(won.red?'Багровый оттиск':'Трофей')+
        '<div class="v-trophy">'+plate(c,'look:'+c.id+':'+c.q)+'</div>'+
        line(name(c)+' ×'+won.copies+' · Добыча добавлена в запас.')+
        line(won.ending?'Ты узнаёшь себя в пустом шлеме и вписываешь своё имя в переплёт. За последним листом снова шевелится тень. В новом круге стражи сильнее и меняют тактику.':first?(ready?'Сложи Первый очаг из Огня и Земли. Он откроет ранг II. В Атласе можно будет сплавить четыре одинаковые карты в одну сильную.':'Для Первого очага нужно по восемь карт Огня и Земли. Забери недостающие из Кузни. Очаг откроет ранг II в Атласе.'):'Следующий страж — '+V.boss(v).title+'. Подготовь карты в Кузне или повысь их ранг в Атласе.')+
        row(btn('return','К столу',first?'secondary':'primary')+(first?btn('world','К Первому очагу','primary'):'')),'v-panel v-camp');
    }
  }
  return {open,action,desc};
};
