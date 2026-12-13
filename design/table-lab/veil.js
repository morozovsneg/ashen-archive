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
  E.content.recipeRanks.stone=0;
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
  // A guardian's five numbers are the visible counterattacks, in order.
  // Damage comes from the chosen card and the player's sequence, never a preferred school.
  const guardians=[
    ['golem','Слепой привратник',9,[2,4,1,2,4]],
    ['wisp','Огонь на болоте',12,[1,4,3,1,4]],
    ['dragon','Пожиратель клятв',15,[4,1,4,2,4]],
    ['dryad','Мать сухих корней',16,[3,2,4,1,5]],
    ['leviathan','Хозяин отлива',19,[1,5,2,5,3]],
    ['sylph','Певчая пустоты',20,[3,4,1,4,5]],
    ['chimera','Сшитый из имён',23,[4,2,5,3,4]],
    ['phoenix','Последнее светило',25,[5,3,4,2,6]],
    ['rust-spirit','Хранитель без лица',28,[3,5,4,4,6]]
  ];
  const laws=[
    '',
    'Если Влага восстанавливает здоровье, её удар сильнее на 4.',
    'Броня поглощает 2 урона. Сломай её, блокируя ответ Камнем или «Защитой».',
    'Влага лечит обоих. Перед ударом страж вернёт до 2 здоровья.',
    'Две карты одной школы подряд? Второй ответ сильнее на 3.',
    'На ходах 1, 3 и 5 урон вдвое ниже. Исключения — удар после Ветра и Пламя после Влаги либо Пламени.',
    'Две карты одной школы подряд? Вторая не нанесёт урона.',
    'Если добьёшь Пламенем или Ветром, страж один раз воскреснет с 5 здоровья.',
    'Добей любой картой после Ветра или Пламенем после Влаги либо Пламени.'
  ];
  const initial=()=>({cleared:0,sparks:0,red:[],deck:[],run:null});
  const int=(n,m)=>Number.isInteger(n)&&n>=0&&n<=m;
  const okList=(xs,max,f)=>Array.isArray(xs)&&xs.length<=max&&xs.every(f);
  function restore(v,s){
    if(v==null)return initial();
    const known=id=>ids.includes(id)&&s.seen.has(id);
    const valid=c=>c&&known(c.id)&&int(c.q,3);
    const hand=h=>okList(h,5,valid)&&new Set(h.map(c=>c.id)).size===h.length;
    const r=v.run;
    if(!int(v.cleared,Number.MAX_SAFE_INTEGER)||
       (v.sparks!==undefined&&!int(v.sparks,v.cleared))||!okList(v.red,55,known)||!hand(v.deck))throw Error('veil');
    if(r){
      if(!['camp','battle','lost'].includes(r.phase)||!int(r.wins,3)||!int(r.light,6)||
         [r.reborn,r.defended,r.cracked].some(flag=>flag!=null&&flag!==true)||
         !int(r.hp,70)||!int(r.wind,3)||!int(r.turn,5)||!hand(r.hand)||
         !okList(r.played,15,valid)||!int(r.rests,2)||r.rests>r.wins||
         r.phase==='camp'&&!r.wins||r.phase==='battle'&&(r.wins===3||!r.hand.length||!r.hp||!r.light||r.turn+r.hand.length>5))
        throw Error('veil run');
    }
    // Profiles created before sparks existed have no balance yet.
    return {...v,sparks:v.sparks??0};
  }
  function boss(v,depth=v.run?.wins||0){
    const n=v.cleared+depth,index=n%guardians.length,cycle=Math.floor(n/guardians.length);
    const [image,title,hp,hits]=guardians[index];
    // The fifth response is an execution after the hand is exhausted. Bringing it
    // forward used to make the phoenix and the last guardian impossible on loop 4.
    const shift=cycle%4;
    return {image,title,law:laws[index],index,cycle,hp:hp+Math.min(10,cycle*3),hits:hits.map((_,i)=>hits[i===4?4:(i+shift)%4])};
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
  // The prediction and the committed turn share this one calculation.
  // A stance changes this play only. A combo cannot carry over from another duel.
  function preview(s,i,defend=false){
    const v=s.veil,r=v.run,c=r?.hand[i];
    if(!c||r.phase!=='battle'||!s.stock[c.id][c.q]||typeof defend!=='boolean'||(defend&&r.defended))return;
    const b=boss(v),a=stats(c),red=v.red.includes(c.id)&&!r.turn;
    const prev=r.turn?school(r.played.at(-1)?.id):-1;
    const repeat=prev===a.type;
    const flare=a.type===0&&(prev===0||prev===2);
    const combo=r.wind||(flare?2:0);
    const recovered=Math.min(a.heal,6-r.light);
    const surge=b.index===1&&recovered?4:0;
    const penalty=defend?2:0;
    const power=Math.max(0,a.power+combo+Number(red)+surge-penalty);
    let damage=power;
    if(b.index===2&&!r.cracked)damage=Math.max(0,power-2);
    if(b.index===5&&r.turn%2===0&&!combo)damage=Math.floor(power/2);
    if(b.index===6&&repeat)damage=0;
    const enemyHeal=b.index===3&&a.heal?Math.max(0,Math.min(2,b.hp-r.hp)):0;
    const healed=r.hp+enemyHeal;
    let hp=Math.max(0,healed-damage);
    const rises=b.index===7&&!hp&&!r.reborn&&[0,3].includes(a.type);
    if(rises)hp=5;
    const sealed=b.index===8&&!combo&&!hp;
    if(sealed){hp=1;damage=healed-1}
    const counter=hp?b.hits[r.turn]+(b.index===4&&repeat?3:0):0;
    const guarded=Math.min(counter,a.guard+(defend?3:0)),loss=counter-guarded;
    const cracked=b.index===2&&!r.cracked&&guarded>0;
    const light=Math.max(0,r.light+recovered-loss);
    return {...a,rises,sealed,cracked,red,hp,damage,light,loss,recovered,guarded,defend,combo,surge,counter,enemyHeal,
      absorbed:power-damage};
  }
  function play(s,i,defend=false){
    const r=s.veil.run,p=preview(s,i,defend);
    if(!p)return;
    const [card]=r.hand.splice(i,1);
    // The imprint protects exactly the opening card in each battle, not the entire run.
    if(!p.red)s.stock[card.id][card.q]--;
    if(p.defend)r.defended=true;
    if(p.rises)r.reborn=true;
    if(p.cracked)r.cracked=true;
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
    return {stock,copies:n,red:n>=2,gold:n*n*2,sparks:n};
  }
  function bank(s,i){
    const v=s.veil,r=v.run,c=r?.played[i];
    if(!c||r.phase!=='camp'||!int(i,r.played.length-1)||!r.wins||!int(r.wins,3))return;
    const sparks=v.sparks===undefined?0:v.sparks;
    if(!int(sparks,v.cleared)||!int(v.cleared,Number.MAX_SAFE_INTEGER-r.wins))return;
    const loot=spoils(r);
    for(const [id,n] of Object.entries(loot.stock))s.stock[id][0]+=n;
    s.stock[c.id][c.q]+=loot.copies;
    if(loot.red&&!v.red.includes(c.id))v.red.push(c.id);
    if(s.seen.has('gold'))s.gold+=loot.gold;
    const ending=Math.floor(v.cleared/9)<Math.floor((v.cleared+r.wins)/9);
    v.sparks=sparks+loot.sparks;
    v.cleared+=r.wins;v.run=null;
    return {...loot,card:c,ending};
  }
  // After the first circuit, three banked single wins are an alternative to risking two in a row.
  const imprintPrice=3;
  function imprint(s,id){
    const v=s.veil;
    if(v.run||!int(v.cleared,Number.MAX_SAFE_INTEGER)||v.cleared<guardians.length||
       !int(v.sparks,v.cleared)||v.sparks<imprintPrice||!s.seen.has(id)||v.red.includes(id))return false;
    v.sparks-=imprintPrice;
    v.red.push(id);
    return true;
  }
  return {initial,restore,guardians,school,signs,kinds,stats,boss,enter,preview,play,spoils,bank,imprint,imprintPrice};
});


if(typeof window!=='undefined') window.AshVeil.mount=function(api){
  'use strict';
  const V=window.AshVeil,N=NextEngine.content.names,R=['I','II','III','IV'];
  const {card,close,draw,tone,world,reset,state}=api;
  // The host recreates the modal and focuses its close button on each draw.
  // Keep the keyboard on the just-changed choice, never on a destructive action.
  function panel(...args){
    scrollWatcher?.disconnect();
    const focus=document.activeElement;
    const key=focus?.matches(':focus-visible')?focus.dataset.veil:null;
    api.panel(...args);
    if(!key)return;
    const target=key==='start'||key==='play'?document.querySelector('.va-fight .card'):
      [...document.querySelectorAll('.v-panel [data-veil]')].find(el=>el.dataset.veil===key);
    target?.focus({preventScroll:true});
  }
  let scrollWatcher;
  let deck=[],order=[],tiers={},rest=false,filter=-1,log='',marked=-1,pending=null,defend=false;
  const btn=(key,text,cl='secondary',off=false,attrs='')=>'<button data-veil="'+key+'" class="'+cl+'" '+(off?'disabled ':'')+attrs+'>'+text+'</button>';
  const plate=(c,key,extra='')=>card(c.id,c.q,'data-veil="'+key+'" '+extra)
    .replace('</button>',quantity(state().stock[c.id][c.q])+'</button>');
  const title=x=>'<div class="va-caption">'+x+'</div>';
  const line=x=>'<p class="va-caption-line">'+x+'</p>';
  const row=x=>'<div class="va-row">'+x+'</div>';
  const name=c=>N[c.id]+' '+R[c.q];
  const shapes={
    0:'M12 2c2 6-5 8-3 13-2-1-3-3-3-5-7 12 13 17 13 4 0-5-3-7-3-7s1 3-1 4c1-5-3-9-3-9ZM12 14c-6 7 6 8 0 0Z',
    1:'M2 14 6 6 13 3 19 7 22 15 16 21 7 20ZM2 14l6 1 4-5 7-3M8 15l-1 5m5-10L6 6m6 4 4 11',
    2:'M12 2C10 6 5 10 5 15a7 7 0 0 0 14 0C19 10 14 6 12 2ZM8 15q0 3 3 3',
    3:'M3 9h9a3 3 0 1 0-3-3M2 13h16a3 3 0 1 0-3-3M5 17h8a2.5 2.5 0 1 1-2.5 2.5',
    lamp:'M9 5a3 3 0 1 1 6 0M5 9l4-4h6l4 4H5ZM7 9v9l-2 3h14l-2-3V9M7 18h10M12 11c-2 3-3 5 0 5s2-2 0-5',
    heart:'M12 21 3 12c-5-7 4-14 9-7 5-7 14 0 9 7Z',
    hit:'M2 16 14 2l-3 8h10L9 22l3-8Z',
    stock:'M6 3h12v15H6ZM2 7v15h12',
    gold:'M12 2 22 12 12 22 2 12ZM12 7l4 5-4 5-4-5Z',
    mark:'M4 13l5 5L20 6',
    arrow:'m9 6 6 6-6 6',
    danger:'M12 3 2 21h20ZM12 10v4m0 3v.2',
    spark:'M12 1 14.8 9.2 23 12 14.8 14.8 12 23 9.2 14.8 1 12 9.2 9.2Z',
    guide:'M12 22A10 10 0 1 0 12 2a10 10 0 1 0 0 20ZM9 9a3 3 0 1 1 4 3q-1 .4-1 2M12 17v.4',
    shield:'M12 2 21 5v6c0 5-4 9-9 11C7 20 3 16 3 11V5Zm0 4v12'
  };
  const icon=i=>'<svg class="va-glyph va-g'+i+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+shapes[i]+'"/></svg>';
  const roles=[
    'Пламя после Пламени или Влаги даёт ещё 2 урона.',
    'Блокирует до 3 урона от ответного удара.',
    'Восстанавливает до 2 здоровья перед ответом стража.',
    'Следующая карта в этом бою наносит на 3 урона больше.'
  ];
  const crimson='Открой бой багровой картой. Она ударит на 1 сильнее и останется в запасе.';
  const uses='Искра заменит три копии в Кузне или половину одной стопки в Мире.';
  const imprint='Две победы за поход дают багровый оттиск.';
  const sparkLabel=n=>n+(n===1?' искра':' искры');
  const added=n=>'+'+n+(n===1?' копия':' копии');
  function tale(b,scene){
    const story=window.AshStory;
    return story?.guardians?.[b.index]?.[scene]||story?.lore?.[b.image]||'';
  }
  function desc(c){
    const a=V.stats(c);
    return V.signs[a.type]+'. Урон '+a.power+'. '+roles[a.type];
  }
  function quantity(n){
    return '<span class="va-quantity" role="img" data-digits="'+String(n).length+'" aria-label="В запасе '+n+'">'+n+'</span>';
  }
  function properties(c,n,power){
    const a=V.stats(c),fight=power!==undefined;
    return V.signs[a.type]+'. '+(fight?'Урон сейчас ':'Базовый урон ')+(fight?power:a.power)+'. В запасе '+n+'. '+roles[a.type];
  }
  function badges(c,n,power){
    const a=V.stats(c),value=power??a.power,label=properties(c,n,power);
    return '<span class="va-badges va-values" role="img" aria-label="'+label+'" title="'+label+'">'+
      '<span>'+icon(a.type)+'</span><b>'+icon('hit')+value+'</b></span>';
  }
  function rules(b){
    const entries=[
      ['heart','Страж','Сведи здоровье стража к нулю. На решающий удар он не ответит.'],
      ['lamp','Лампа','Твоё здоровье. Выживший страж бьёт в ответ. Если лампа погаснет или карты закончатся раньше победы, добыча этого похода пропадёт.'],
      ['hit','Урон','Число под картой показывает, сколько здоровья она отнимет. В бою учтены все эффекты.'],
      ['stock','Запас','Число на самой карте показывает запас копий. Сыгранная копия сгорит. Остальные останутся у тебя.'],
      ['shield','Защита','Раз за бой можешь уменьшить урон выбранной карты на 2 и заблокировать до 3 урона в ответ. Эффект школы сохранится.'],
      ...V.signs.map((sign,i)=>[i,sign,roles[i]]),
      ['spark','Искра',uses]
    ];
    return '<details class="va-rules"><summary aria-label="Обозначения и правила боя" title="Обозначения и правила боя">'+icon('guide')+'</summary>'+
      '<div class="va-glossary"><h3>Правила Завесы</h3>'+
      line('Выбери карту, посмотри прогноз и подтверди ход. Страж отвечает после тебя. В начале каждого боя рука обновляется.')+
      '<dl>'+entries.map(([key,label,detail])=>'<dt>'+icon(key)+label+'</dt><dd>'+detail+'</dd>').join('')+
      '</dl>'+line('Комбо — это удар после Ветра или Пламя после Влаги либо Пламени.')+
      line(imprint+' '+crimson)+(b.law?'<h4>'+b.title+'</h4>'+line(b.law):'')+btn('hideRules','Закрыть правила','secondary va-resume')+'</div></details>';
  }
  function meter(key,text,n,total,projected){
    const after=projected??n;
    const label=text+' '+n+' из '+total+(n===after?'':', после хода '+after);
    const paint='--base:'+100*Math.min(n,after)/total+'%;--diff:'+100*Math.abs(n-after)/total+'%';
    return '<div class="va-meter va-'+key+(after>n?' va-gain':'')+'" role="meter" aria-valuemin="0" aria-valuemax="'+total+
      '" aria-valuenow="'+n+'" aria-label="'+label+'">'+
      '<span>'+icon(key)+text+'</span><span class="va-track" style="'+paint+'"><i></i><b></b></span>'+
      '<strong>'+n+(projected!==undefined?icon('arrow')+after:'<small> / '+total+'</small>')+'</strong></div>';
  }
  function portrait(b){
    const img=api.artFor?api.artFor(b.image):LabArt.cards[b.image],coords=[19,40,9,10,10,7,8,14];
    // Use the same URLs as the card rail, including the final guardian's atlas crop.
    const src='design/table-lab/'+(typeof img==='string'?img:img.sheet);
    const focus=img.rect?.map((value,i)=>i===3?value*.35:value);
    const art=typeof img==='string'?'<img data-archive-src="'+src+'" style="object-position:50% '+coords[b.index]+'%" alt="">':
      '<svg viewBox="'+focus.join(' ')+'" preserveAspectRatio="xMidYMid slice"><image data-archive-src="'+src+'" width="'+img.size[0]+'" height="'+img.size[1]+'"/></svg>';
    return '<div aria-hidden="true" class="va-art">'+art+'</div>';
  }
  function banner(b,hp,light,p){
    return '<div class="va-banner">'+portrait(b)+'<div class="va-name">'+title((b.cycle?'Отражение ':'Страж ')+(b.index+1)+' / 9')+
      '<h3>'+b.title+'</h3><div class="va-steps" aria-hidden="true">'+V.guardians.map((_,i)=>'<i class="'+(i===b.index?'here':i<b.index?'passed':'')+'"></i>').join('')+
      '</div></div><div class="va-meters">'+meter('heart','Страж',hp,b.hp,p?.hp)+meter('lamp','Ты · Лампа',light,6,p?.light)+
      '<span class="va-bounty" title="'+uses+'">'+icon('spark')+'<span>1 искра<small>'+(b.cycle?' за победу':' и воспоминание')+'</small></span>'+'</span></div></div>'+rules(b);
  }
  function queue(b,t,length,r,p){
    const counts=b.hits.slice(t,t+length).map((hit,j)=>{
      if(!j&&p?.counter)hit=p.counter;
      const spent=!j&&p&&!p.loss?' is-avoided':'';
      const label='Ход '+(t+j+1)+'. Ответ '+hit+(spent?' не снимет здоровья.':'');
      return '<span class="va-turn'+spent+'" role="img" title="'+label+'" aria-label="'+label+'"'+(!j?' aria-current="step"':'')+'>'+hit+'</span>';
    });
    const law=b.index===2&&r?.cracked?'Броня разбита. Твои карты наносят полный урон.':
      b.index===7&&r?.reborn?'Страж уже воскрес. Его можно добить любой картой.':b.law;
    return '<div class="va-timeline" aria-label="План стража"><span>Ответы стража</span><div>'+counts.join(icon('arrow'))+'</div></div>'+
      (law?'<div class="va-law">'+law+'</div>':'');
  }
  const available=()=>[...state().seen].flatMap(id=>state().stock[id].map((n,q)=>({id,q,n})).filter(c=>c.n)).reverse();
  function prepare(heal=false){
    rest=heal;filter=-1;log='';pending=null;
    const s=state(),cards=available();
    // Start from the rank the player sees on the table. A previous expedition
    // remembers the card names, never a rank which is stale or already spent.
    const visible=new Map();
    for(const c of cards){
      const chosen=s.q?.[c.id]??s.veil.deck.find(d=>d.id===c.id)?.q;
      if(!visible.has(c.id)||c.q===chosen)visible.set(c.id,{id:c.id,q:c.q});
    }
    deck=s.veil.deck.map(c=>visible.get(c.id)).filter(Boolean);
    if(!deck.length&&visible.size<=5)deck=[...visible.values()];
    // Freeze the order for this screen. Selecting, replacing or changing a rank
    // must not move cards under a finger, even when a school filter is active.
    order=[...new Set([...deck.map(c=>c.id),...visible.keys()])];
    tiers=Object.fromEntries([...visible.values()].map(c=>[c.id,c.q]));
    selection();
  }
  function face(c,key,chosen,power,more=''){
    const n=c.n??state().stock[c.id][c.q];
    const attr='aria-description="'+properties(c,n,power)+'"';
    return '<div class="va-piece'+(chosen?' is-chosen':'')+'">'+
      plate(c,key,'aria-pressed="'+chosen+'" '+(power!==undefined&&chosen?'aria-describedby="va-result" ':'')+attr)+
      (chosen?'<i class="va-check">'+icon('mark')+'</i>':'')+
      badges(c,n,power)+more+'</div>';
  }
  function roster(items){
    return '<div class="va-scrollbox"><div class="va-roster"><div class="va-grid">'+(items||line('Здесь пока нет карт.'))+'</div></div>'+
      '<input class="va-scrollbar" type="range" min="0" step="1" value="0" aria-label="Прокрутить карты" hidden></div>';
  }
  function selection(spot=0,chosen){
    const s=state(),v=s.veil,r=v.run,b=V.boss(v);
    const groups=new Map();
    for(const c of available()){
      if(!groups.has(c.id))groups.set(c.id,[]);
      groups.get(c.id).unshift(c);
    }
    const inDeck=id=>deck.some(c=>c.id===id);
    deck.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
    const pick=order.filter(id=>groups.has(id)).map(id=>[id,groups.get(id)]).filter(([id])=>pending||filter===4?inDeck(id):filter===-1||V.school(id)===filter)
      .map(([id,cards])=>cards.find(c=>c.q===tiers[id])||cards[0]);
    const first=!v.cleared&&!r&&v.tips!==false;
    const strip=pending?btn('cancel','Отмена','va-plain'):groups.size>5?
      '<nav class="va-filters" aria-label="Школы">'+[-1,0,1,2,3,4].map(i=>btn('filter:'+i,i===-1?'Все':i===4?'Рука':icon(i)+'<span>'+V.signs[i]+'</span>',filter===i?'on':'',false,'aria-label="'+(i===-1?'Все':i===4?'Выбранные':V.signs[i])+'" aria-pressed="'+(filter===i)+'"')).join('')+'</nav>':'';
    const items=pick.map(c=>{
      const ranks=groups.get(c.id);
      const grades=!pending&&ranks.length>1?'<div class="va-grades">'+ranks.map(g=>btn('rank:'+g.id+':'+g.q,R[g.q],g.q===c.q?'on':'',false,'aria-label="'+name(g)+'" aria-pressed="'+(g.q===c.q)+'"')).join('')+'</div>':'';
      return face(c,'choose:'+c.id+':'+c.q,inDeck(c.id)&&!pending,undefined,grades);
    }).join('');
    const light=(!r||rest)?6:r.light;
    const danger=deck.length>=3&&!pending&&!possible(s,deck,light,b.hp);
    const hint=pending?'На чьё место встанет «'+N[pending.id]+'»?':
      groups.size<3&&r?'В запасе мало карт. Забери добычу и пополни руку в Кузне.':
      groups.size<3?'Нужны три разные карты. Пополни запас в Кузне.':
      deck.length<3?'Возьми от трёх до пяти разных карт.':
      danger&&r?'Этой рукой не победить. Забери добычу и повысь ранг карт на столе перед новым походом.':
      danger?'Этой рукой не победить. '+(deck.length<5?'Добавь карту.':b.index===8?'Возьми Ветер для решающего комбо и две карты Камня.':'Замени карты или повысь их ранг.'):
      chosen?N[chosen.id]+' · '+desc(chosen):
      first?'Рука собрана. Можешь взять от 3 до 5 разных карт. За ход сгорает только сыгранная копия.':
      rest?'Лампа полна. За заправку получишь на 8 карт каждой стихии меньше.':
      deck.some(c=>v.red.includes(c.id))?crimson:
      b.index>=3?'Желателен ранг '+(b.index>=6?'III':'II')+' или выше. Сыгранные карты сгорят.':
      'Сыгранные карты сгорят. '+(r?.wins===1?imprint:uses);
    const meterHand='<div class="va-slots" aria-label="В руке '+deck.length+' из 5">'+Array.from({length:5},(_,i)=>'<i class="'+(deck[i]?'filled':'')+'"></i>').join('')+'</div>';
    panel('За Завесой','<div class="va-opponent">'+banner(b,b.hp,light)+'<p class="va-verse">'+tale(b,'before')+'</p>'+
      queue(b,0,deck.length>=3?deck.length:5)+'</div><div class="va-table">'+
      '<div class="va-deckhead"><strong>'+(pending?'Замена':'Твоя рука')+'</strong>'+meterHand+strip+'</div>'+
      roster(items)+
      '<div class="va-bottom"><p role="status" class="'+(danger?'va-warning':'')+'">'+(danger?icon('danger'):'')+hint+'</p>'+
      row(btn(r?'open':'return',r?'К добыче':'К столу',danger?'primary':'va-plain')+
        btn('start',danger?'Всё равно начать':'Начать бой',danger?'secondary':'primary',deck.length<3||!!pending))+'</div></div>',
      'v-panel va-prepare'+(first&&!danger?' va-first':''));
    syncRoster(spot);
  }
  // Overlay scrollbars often remain invisible until the first wheel event.
  // Provide a persistent, draggable rail while there is more than one visible row.
  function syncRoster(spot){
    const list=document.querySelector('.va-roster');
    const rail=document.querySelector('.va-scrollbar');
    let watcher;
    const update=()=>{
      if(!list.isConnected){watcher?.disconnect();return}
      const span=list.scrollHeight-list.clientHeight;
      rail.hidden=span<2;
      if(!rail.hidden){
        rail.style.setProperty('--top',list.offsetTop+8+'px');
        rail.style.setProperty('--extent',list.offsetHeight-16+'px');
        rail.max=span;
        rail.value=list.scrollTop;
        rail.style.setProperty('--thumb',Math.max(28,Math.round(list.clientHeight**2/list.scrollHeight))+'px');
      }
    };
    list.scrollTop=spot;
    update();
    rail.addEventListener('input',()=>{list.scrollTop=+rail.value});
    list.addEventListener('scroll',()=>{rail.value=list.scrollTop},{passive:true});
    if(typeof ResizeObserver!=='undefined'){
      watcher=scrollWatcher=new ResizeObserver(update);
      scrollWatcher.observe(list);
      scrollWatcher.observe(list.firstElementChild);
    }
  }

  // This is a feasibility check, never an auto-player. Simulate both choices
  // for the single-use defence without touching inventory, timers or save data.
  function possible(s,hand,light,hp){
    const tryTurn=run=>{
      const sim={stock:s.stock,veil:{...s.veil,run}};
      for(const guard of run.defended?[false]:[false,true]){
        for(let i=0;i<run.hand.length;i++){
          const p=V.preview(sim,i,guard);
          if(!p||!p.light)continue;
          if(!p.hp)return true;
          if(run.hand.length>1&&tryTurn({...run,turn:run.turn+1,hand:run.hand.filter((_,k)=>k!==i),
            played:[...run.played,run.hand[i]],hp:p.hp,light:p.light,wind:p.wind,
            defended:run.defended||guard,cracked:run.cracked||p.cracked,reborn:run.reborn||p.rises}))return true;
        }
      }
      return false;
    };
    return tryTurn({hand,light,hp,phase:'battle',turn:0,wind:0,wins:s.veil.run?.wins||0,played:[]});
  }
  function lesson(r,b,guide){
    if(guide&&!b.index&&!r.turn)return 'Лампа — твоё здоровье. Ты бьёшь первым. Если страж выживет, ответит на '+b.hits[0]+'. Выбери карту для прогноза.';
    if(guide&&!b.index&&r.turn===1)return 'Если страж выживет, ответит на '+b.hits[r.turn]+'. На победный удар он не ответит.';
    if(guide&&b.index===1&&!r.turn)return 'После Ветра следующая карта бьёт на 3 сильнее. Влага восстановит здоровье перед ответом.';
    if(guide&&b.index===1&&r.turn===1&&!r.defended)return 'Раз за бой «Защита» меняет 2 урона карты на блок до 3. Сравни прогноз с ней и без неё.';
    if(guide&&b.index===2&&!r.cracked)return 'Разбей броню. Для этого выдержи ответ картой Камня или включи защиту.';
    return '';
  }
  function forecast(b,r,c,p,safeGuard){
    const lost=p.hp&&(!p.light||r.hand.length===1);
    const skill=[
      p.combo===2?'Комбо Пламени +2.':'Для комбо +2 сыграй Пламя после Влаги или Пламени.',
      p.counter?'Камень блокирует до 3.':'Блок Камня не нужен.',
      p.recovered?'Влага лечит на '+p.recovered+(p.counter?' до ответа.':'.'):'Лечение +2 не сработает — ты здоров.',
      p.hp&&!lost?'Комбо Ветра даст +3 к следующему удару.':'Ветер даёт +3, но следующего хода не будет.'
    ][p.type];
    const notes=[
      p.red?'Багровая карта не сгорит. Урон +1.':'',
      p.combo===3?'Комбо Ветра +3.':'',
      skill,
      p.surge?'Урон +4 за лечение.':'',
      p.enemyHeal?'Страж лечится на '+p.enemyHeal+'.':'',
      b.index===4&&p.counter>b.hits[r.turn]?'Повтор школы усилит ответ на 3.':'',
      b.index===5&&r.turn%2===0?(p.combo?'Комбо обойдёт песню.':'Песня вдвое ослабит удар.'):
        p.sealed?'Без комбо страж не погибнет.':
        b.index===6&&p.absorbed?'Повтор школы отменит урон.':
        p.absorbed?'Броня поглотит '+p.absorbed+'.':'',
      p.rises?'Страж воскреснет.':'',
      p.cracked?'Броня треснет.':'',
      p.counter&&p.guarded?'Блок '+p.guarded+' из '+p.counter+'.':'',
      p.defend&&p.hp&&p.counter<=p.guard?'Защиту лучше сберечь.':''
    ].filter(Boolean);
    const verdict=!p.hp?'Победа. Страж не ответит.':
      lost?(p.light?'Карты закончатся раньше победы.':safeGuard?'Лампа погаснет. Попробуй защиту.':'Лампа погаснет. Ты проиграешь.'):
      !p.loss?'Ответ не ранит тебя.':'Ответ отнимет '+p.loss+' здоровья.';
    return '<strong>'+N[c.id]+' · Урон '+p.damage+'.</strong> '+notes.join(' ')+' '+verdict;
  }
  function battle(){
    const s=state(),v=s.veil,r=v.run,b=V.boss(v),t=r.turn;
    const c=r.hand[marked],p=V.preview(s,marked,defend);
    const guide=!b.cycle&&b.index<3&&v.tips!==false;
    const lost=p?.hp&&(!p.light||r.hand.length===1);
    const step=lesson(r,b,guide);
    const safeGuard=lost&&!p.light&&r.hand.length>1&&!r.defended&&!defend&&V.preview(s,marked,true)?.light;
    const practiceGuard=guide&&(safeGuard||!r.defended&&!defend&&((b.index===1&&t===1)||(b.index===2&&!r.cracked)));
    const hand=r.hand.map((c,i)=>{
      const a=V.preview(s,i,defend);
      return '<div class="va-move">'+face(c,'aim:'+i,marked===i,a?a.damage:'—')+'</div>';
    }).join('');
    const canFlare=t&&[0,2].includes(V.school(r.played.at(-1)?.id))&&r.hand.some(x=>V.school(x.id)===0);
    const effect=r.wind?'Ветер · Следующий удар +3':canFlare?'Пламя даст комбо +2':'';
    const note=c?(p?forecast(b,r,c,p,guide&&safeGuard):'Нет копий. Отложи бой и создай ещё одну.'):
      step||log||'Выбери карту, чтобы увидеть исход хода.';
    const shield=btn('guard',icon('shield')+'<span>'+(r.defended?'Потрачена':'Защита')+'</span>','va-shield',r.defended,
      'aria-pressed="'+defend+'" aria-label="'+(r.defended?'Защита потрачена':'Защита')+'" title="'+
      (r.defended?'Защита потрачена':'Раз за бой обменяй 2 урона на блок до 3')+'"');
    const status=defend?'Защита · Урон −2, блок +3':effect||(guide?icon('hit')+'Урон карты':'');
    panel(b.title,'<div class="va-opponent">'+banner(b,r.hp,r.light,p)+queue(b,t,r.hand.length,r,p)+'</div><div class="va-table">'+
      '<div class="va-deckhead"><strong>Ход '+(t+1)+'</strong><span class="va-effect">'+status+'</span></div>'+
      '<div class="va-fight">'+hand+'</div>'+
      '<div class="va-bottom"><p id="va-result" role="status" class="'+(lost?'va-warning':'')+'">'+(lost?icon('danger'):'')+note+'</p>'+
      row(btn('retreat','Отступить','va-plain')+shield+btn('play',p?'Сыграть '+icon('hit')+p.damage:'Выбери карту','primary',!p))+'</div></div>',
      'v-panel va-battle'+(guide?' va-teaching':'')+(p?' va-predict':'')+(defend?' va-guarding':'')+(practiceGuard?' va-guard-lesson':''));
  }
  function rewards(loot,s){
    return '<div class="va-rewards">'+Object.entries(loot.stock).map(([id,n])=>'<span title="'+N[id]+'">'+icon(V.school(id))+'<span>'+N[id]+'</span> ×'+n+'</span>').join('')+
      (s.seen.has('gold')?'<span title="Золото">'+icon('gold')+' ×'+loot.gold+'</span>':'')+'</div>';
  }
  function treasure(n,notice){
    const v=state().veil;
    const hint=notice||(v.cleared>=V.guardians.length&&v.red.length<55?'В Атласе выбери открытую карту. За 3 искры она станет багровой.':uses);
    const label=v.run?sparkLabel(n):'+'+sparkLabel(n)+' · теперь '+v.sparks;
    return '<div class="va-sparks"><span>'+icon('spark')+label+'</span><small>'+hint+'</small></div>';
  }
  const canMark=v=>v.run.wins>=2&&v.run.played.some(c=>!v.red.includes(c.id));
  function camp(){
    const s=state(),v=s.veil,r=v.run,b=V.boss(v,r.wins-1),next=V.boss(v);
    const loot=V.spoils(r),mark=canMark(v);
    const ending=!b.cycle&&b.index===V.guardians.length-1;
    const notice=ending?'Все девять стражей побеждены. Забери добычу, чтобы сохранить победу.'+
      (r.wins===3?' Дальше — повторные бои за оттиски.':''):'';
    const offer=ending&&r.wins===1?'За вторую победу в походе получишь багровый оттиск.':
      r.wins===1&&v.red.length===55?'В походе до трёх боёв. Победа добавит искру и ещё одну копию трофея.':
      r.wins===1?'В походе до трёх боёв. Вторая победа даст багровый оттиск. На первом ходу такая карта бьёт на 1 сильнее и не сгорает.':'Последний бой за третью искру.';
    const more=r.wins<3?'<div class="va-crossroad">'+title((next.cycle?'Повтор · ':'Дальше · ')+next.title)+
      line(offer)+'<strong>При поражении потеряешь добычу похода.</strong>'+
      row(btn('deeper','Идти дальше')+(r.light<6?btn('rest','Заправить и идти'):''))+
      (r.light<6?'<small>Полное здоровье стоит 8 карт каждой стихии из следующей награды.</small>':'')+'</div>':'';
    panel('Страж повержен','<div class="va-seal"><div class="va-memorial">'+portrait(b)+title('Победа · '+(b.cycle?'Отражение ':'Страж ')+(b.index+1)+' / 9')+
      '<h3>'+b.title+'</h3>'+meter('lamp','Ты · Лампа',r.light,6)+'</div>'+
      '<p class="va-verse">'+tale(b,'after')+'</p>'+treasure(loot.sparks,notice)+rewards(loot,s)+'</div><div class="va-options">'+
      (loot.red?line(mark?'На первом ходу багровая карта бьёт на 1 сильнее и не сгорает.':'Все сыгранные карты уже багровые. Выбери дополнительные копии.'):'')+
      row(btn('prize',mark?'Забрать добычу и выбрать оттиск':'Забрать добычу','primary'))+more+'</div>','v-panel v-camp');
  }
  const canAwaken=(s,id)=>!s.awake.has(id)&&(NextEngine.content.elements.includes(id)||id==='life');
  function prize(){
    const s=state(),r=s.veil.run,loot=V.spoils(r),mark=canMark(s.veil);
    const options=r.played.map((c,i)=>{
      if(r.played.findIndex(x=>x.id===c.id&&x.q===c.q)!==i)return '';
      const ready=canAwaken(s,c.id)?'<small>Можно в Кузню</small>':'';
      const marked=mark&&s.veil.red.includes(c.id)?'<small>Только копии</small>':'';
      return '<div class="va-piece">'+plate(c,'take:'+i)+'<div class="va-reclaim">'+name(c)+'<small>'+added(loot.copies)+'</small>'+ready+marked+'</div></div>';
    }).join('');
    panel('Раздел добычи',title('Заберёшь с собой · '+sparkLabel(loot.sparks))+'<h3>'+(mark?'Багровый оттиск':'Выбери трофей')+'</h3>'+
      line(mark?'Все копии выбранной карты станут багровыми навсегда. '+crimson:
        loot.red?'Выбери сыгранную карту. Все они уже багровые.':'Выбери сыгранную карту. К искре добавится ещё одна копия.')+
      roster(options)+row(btn('open','Назад','va-plain')),'v-panel va-prize');
    syncRoster(0);
  }
  function exit(lost){
    const v=state().veil,r=v.run,b=V.boss(v);
    const advice=[
      'Попробуй Пламя после Влаги или другого Пламени. Комбо даст 2 урона сверх обычного.',
      'Если Влага лечит, удар усилится на 4. На втором ходу попробуй защиту.',
      'Заблокируй первый ответ, чтобы расколоть броню. Возьми Камень или включи защиту.',
      'Влага лечит корни. Возьми ещё одну карту Камня вместо второй карты Влаги.',
      'Чередуй школы и оставь блок на второй удар.',
      'Сыграй Ветер на втором ходу. Комбо обойдёт песню на третьем.',
      'Меняй школу после каждого хода. Следи за значками под картами.',
      'Сбереги Влагу или Камень для последнего удара. Возьми две карты Камня.',
      'Заверши бой картой после Ветра или сыграй Пламя следом за Влагой.'
    ];
    const label=lost?(r.light?'Карты иссякли':'Лампа погасла'):'Покинуть Завесу?';
    panel(label,'<div class="va-memorial">'+portrait(b)+title(b.title)+'<h3>'+label+'</h3></div>'+
      line(lost?'Страж унёс добычу этого похода. Твои прежние искры в безопасности.':'Добыча этого похода пропадёт. Закрой окно, чтобы отложить бой.')+
      (lost&&r.wins?line('В новом походе первым будет «'+V.boss(v,0).title+'».'):'')+
      (lost?line(advice[b.index]): '')+
      row((lost?'':btn('open','К бою'))+btn('abandon',lost?'К столу':'Отступить','primary')),'v-panel v-camp');
  }
  function open(){
    const r=state().veil.run;
    marked=-1;log='';defend=false;
    if(!r)return prepare();
    if(r.phase==='battle')return battle();
    if(r.phase==='camp')return camp();
    exit(true);
  }
  function action(key){
    const [op,a,b]=key.split(':'),s=state(),v=s.veil,r=v.run;
    if(op==='hideRules'){
      const rules=document.querySelector('.va-rules[open]');
      if(rules){
        rules.open=false;
        rules.querySelector('summary').focus({preventScroll:true});
        rules.querySelector('.va-glossary').scrollTop=0;
      }
      return;
    }
    if(op==='open')return open();
    if(op==='return')return close();
    if(op==='world')return world();
    if(op==='rest'||op==='deeper')return prepare(op==='rest');
    if(op==='filter'){filter=+a;return selection()}
    if(op==='cancel'){pending=null;return selection()}
    if(op==='rank'){
      const y=document.querySelector('.va-roster').scrollTop;
      tiers[a]=+b;
      deck=deck.map(c=>c.id===a?{id:a,q:+b}:c);
      return selection(y,{id:a,q:+b});
    }
    if(op==='choose'){
      const i=deck.findIndex(c=>c.id===a),y=document.querySelector('.va-roster').scrollTop;
      if(pending&&i>=0){
        deck[i]=pending;pending=null;
      }else if(i>=0&&deck[i].q===+b)deck.splice(i,1);
      else if(i>=0)deck[i]={id:a,q:+b};
      else if(deck.length<5)deck.push({id:a,q:+b});
      else pending={id:a,q:+b};
      tone(+b,'aim',a);return selection(y,deck.find(c=>c.id===a));
    }
    if(op==='start'){
      if(!V.enter(s,deck,rest))return open();
      if(s.q)for(const c of deck)s.q[c.id]=c.q;
      marked=-1;log='';defend=false;reset();draw();return battle();
    }
    if(!r)return;
    if(op==='aim'&&r.phase==='battle'){
      marked=+a;tone(r.hand[marked]?.q,'aim',r.hand[marked]?.id);return battle();
    }
    if(op==='guard'&&r.phase==='battle'&&!r.defended){
      defend=!defend;
      const c=r.hand[marked];
      tone(c?.q||0,'aim',c?.id||'earth');
      return battle();
    }
    if(op==='play'){
      const c=r.hand[marked],p=V.play(s,marked,defend);
      if(!p)return open();
      tone(c.q,'hit',c.id);
      log=N[c.id]+' · Урон '+p.damage+'. '+(p.loss?'Ответ '+p.loss+'.':'Без потерь здоровья.');
      defend=false;
      marked=-1;draw();
      if(r.phase!=='battle')return open();
      battle();
      const visual=document.querySelector('.va-banner');
      if(!document.body.classList.contains('still-table')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        visual.animate([{filter:'brightness(1.7)',transform:'translateX(4px)'},{transform:'translateX(-3px)'},{filter:'brightness(1)',transform:'none'}],{duration:320});
      return;
    }
    if(op==='retreat')return exit(false);
    if(op==='abandon'){v.run=null;close();draw();return}
    if(op==='prize')return prize();
    if(op==='take'){
      const alreadyMarked=v.red.includes(r.played[+a]?.id);
      const before=v.cleared,won=V.bank(s,+a);if(!won)return;
      const c=won.card;
      const gain=Math.min(9,v.cleared)-Math.min(9,before);
      const finish=s.seen.size===55&&s.worldDone.length>=12?'Ты собрал все воспоминания, 55 образов и 12 мест. Вернись к столу.':'Открой все 55 карт и восстанови 12 мест, чтобы прочесть последнюю страницу.';
      draw();tone(c.q,'new',c.id);
      const first=!s.worldDone.length&&!s.worldJob;
      const forge=canAwaken(s,c.id)?'<button class="secondary" data-awake-open="'+c.id+'" data-q="'+c.q+'">В Кузню</button>':'';
      const ready=NextEngine.quoteWorld(s,'hearth').ok;
      const restored=won.ending&&before<9;
      const label=restored?'Все воспоминания вернулись':won.red&&!alreadyMarked?'Багровый оттиск':'Добыча получена';
      const next=NextEngine.content.world[s.worldDone.length];
      const route=v.cleared>=V.guardians.length&&v.sparks>=V.imprintPrice&&v.red.length<s.seen.size?'<button data-desk="shelf:known" class="primary">Выбрать карту в Атласе</button>':first?btn('world','К Первому очагу','primary'):next&&!s.worldJob?'<button data-desk="world" class="primary">Открыть Мир</button>':'';
      const purpose=restored?finish:
        first?(ready?'Восстанови Первый очаг в Мире, чтобы открыть ранг II.':'Собери по восемь карт Огня и Земли для Первого очага. В нём откроется ранг II.'):
        next&&!s.worldJob?'Следующее место — '+next.name+'.':won.ending?'Ещё один круг завершён.':'Следующий страж — '+V.boss(v).title+'.';
      panel(label,'<div class="va-seal">'+title(won.ending?'Круг завершён':'За Завесой')+'<h3>'+label+'</h3>'+
        treasure(won.sparks)+
        '<div class="va-trophy">'+plate(c,'look:'+c.id+':'+c.q)+'</div>'+
        '</div><div class="va-options">'+line(name(c)+' · '+added(won.copies)+(won.red&&!alreadyMarked?' · '+crimson:''))+rewards(won,s)+
        (gain?title('Скорость Кузни +'+gain*15+'%'):'')+
        line(purpose)+row(btn('return','К столу',route?'va-plain':'primary')+forge+route)+'</div>','v-panel v-camp va-return');
    }
  }
  return {open,action,desc,icon,badges,quantity};
};
