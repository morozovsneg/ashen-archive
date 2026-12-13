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
         (r.reborn!=null&&r.reborn!==true)||!int(r.hp,70)||!int(r.wind,3)||!int(r.turn,5)||!hand(r.hand)||
         !okList(r.played,15,valid)||!int(r.rests,2)||r.rests>r.wins||
         r.phase==='camp'&&!r.wins||r.phase==='battle'&&(r.wins===3||!r.hand.length||!r.hp||!r.light||r.turn+r.hand.length>5))
        throw Error('veil run');
    }
    // Profiles created before sparks existed have no balance yet.
    return {...v,sparks:v.sparks??0};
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
    const counter=hp?b.hits[r.turn]+(b.index===4&&repeat?3:0):0;
    const guarded=Math.min(counter,a.guard),loss=counter-guarded;
    const recovered=Math.min(a.heal,6-r.light),light=Math.max(0,r.light+recovered-loss);
    return {...a,rises,weak,red,hp,damage,light,loss,recovered,guarded};
  }
  function play(s,i){
    const r=s.veil.run,p=preview(s,i);
    if(!p)return;
    const [card]=r.hand.splice(i,1);
    // The imprint protects exactly the opening card in each battle, not the entire run.
    if(!p.red)s.stock[card.id][card.q]--;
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
  const {panel,card,close,draw,tone,world,reset,state}=api;
  let deck=[],tiers={},rest=false,filter=-1,log='',marked=-1,pending=null;
  const btn=(key,text,cl='secondary',off=false,attrs='')=>'<button data-veil="'+key+'" class="'+cl+'" '+(off?'disabled ':'')+attrs+'>'+text+'</button>';
  const plate=(c,key,extra='')=>card(c.id,c.q,'data-veil="'+key+'" '+extra);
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
    weakness:'M12 2 22 12 12 22 2 12ZM12 7v10M7 12h10'
  };
  const icon=i=>'<svg class="va-glyph va-g'+i+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+shapes[i]+'"/></svg>';
  const roles=[
    'Сильнее других школ того же ранга и вида.',
    'Блокирует до 3 единиц урона от стража.',
    'Перед ответным ударом восстанавливает до двух делений лампы.',
    'Следующая карта в этом бою наносит на 3 урона больше.'
  ];
  const crimson='Открой бой багровой картой. Она ударит на 1 сильнее и останется в запасе.';
  const uses='Искра заменит три копии в Кузне или половину одной стопки в Мире.';
  const imprint='Две победы за поход дают багровый оттиск.';
  const sparkLabel=n=>n+(n===1?' искра':' искры');
  function tale(b,scene){
    if(!b.cycle)return window.AshStory?.guardians?.[b.index]?.[scene]||b.lore;
    return scene==='before'?'Имя уже твоё. За Завесой осталась тень стража.':'Тень рассыпалась. В пепле всё ещё теплится искра.';
  }
  function desc(c){
    const a=V.stats(c);
    return V.signs[a.type]+'. Сила удара '+a.power+'. '+roles[a.type];
  }
  function badges(c,n,power){
    const a=V.stats(c),fight=power!==undefined;
    const value=fight?power:a.power;
    const label=V.signs[a.type]+'. '+(fight?'Удар сейчас ':'Сила удара ')+value+'. В запасе '+n+'. '+roles[a.type];
    return '<span class="va-badges va-values" role="img" aria-label="'+label+'" title="'+label+'">'+
      '<span>'+icon(a.type)+'</span><b>'+icon('hit')+value+'</b><small>'+icon('stock')+n+'</small></span>';
  }
  function rules(b){
    return '<details class="va-rules"><summary aria-label="Обозначения и правила боя" title="Обозначения и правила боя">'+icon('guide')+'</summary>'+
      '<div class="va-glossary"><h3>Правила Завесы</h3>'+
      line('У девяти стражей хранится твоё имя. Погаси сердце стража, пока горит лампа. Сыгранные карты сгорают. На победный удар страж не ответит.')+
      '<dl>'+['heart','lamp','hit','stock','weakness',0,1,2,3,'spark'].map((k,i)=>'<dt>'+icon(k)+(['Сердце','Лампа','Удар','Запас','Слабость'][i]||(k==='spark'?'Искра':V.signs[k]))+'</dt><dd>'+
      (['Здоровье стража. Штриховка показывает исход хода.','Твой запас света. Каждый удар стража гасит часть делений.','На столе и при подготовке указана базовая сила. В бою учтены все эффекты.','Сколько копий этого ранга осталось.','Школа карты совпала со слабостью? Удар сильнее на 2.'][i]||(k==='spark'?uses:roles[k]))+'</dd>').join('')+
      '</dl>'+line('В бою ходы идут слева направо. Значок обозначает слабость, число — силу ответа стража.')+
      line(imprint+' '+crimson)+'<h4>'+b.title+'</h4>'+line(b.lore)+'</div></details>';
  }
  function meter(key,text,n,total,after=n){
    const label=text+' '+n+' из '+total+(n===after?'':', после хода '+after);
    const paint='--base:'+100*Math.min(n,after)/total+'%;--diff:'+100*Math.abs(n-after)/total+'%';
    return '<div class="va-meter va-'+key+(after>n?' va-gain':'')+'" aria-label="'+label+'">'+
      '<span>'+icon(key)+text+'</span><span class="va-track" style="'+paint+'"><i></i><b></b></span>'+
      '<strong>'+n+(n!==after?icon('arrow')+after:'<small> / '+total+'</small>')+'</strong></div>';
  }
  function portrait(b){
    const img=LabArt.cards[b.image],coords=[24,32,23,23,25,24,31,34,32];
    // Use the same URLs as the card rail, including the final guardian's atlas crop.
    const src='design/table-lab/'+(typeof img==='string'?img:img.sheet);
    const art=typeof img==='string'?'<img data-archive-src="'+src+'" style="object-position:50% '+coords[b.index]+'%" alt="">':
      '<svg viewBox="'+img.rect.join(' ')+'" preserveAspectRatio="xMidYMid slice"><image data-archive-src="'+src+'" width="'+img.size[0]+'" height="'+img.size[1]+'"/></svg>';
    return '<div aria-hidden="true" class="va-art">'+art+'</div>';
  }
  function banner(b,hp,light,p){
    return '<div class="va-banner">'+portrait(b)+'<div class="va-name">'+title((b.cycle?'Отражение ':'Страж ')+(b.index+1)+' / 9')+
      '<h3>'+b.title+'</h3><div class="va-steps" aria-hidden="true">'+V.guardians.map((_,i)=>'<i class="'+(i===b.index?'here':i<b.index?'passed':'')+'"></i>').join('')+
      '</div></div><div class="va-meters">'+meter('heart','Сердце',hp,b.hp,p?.hp)+meter('lamp','Лампа',light,6,p?.light)+
      '<span class="va-bounty" title="'+uses+'">'+icon('spark')+(b.cycle?' 1 искра за победу':' 1 искра и часть имени')+'</span></div></div>'+rules(b);
  }
  function queue(b,t,length,p){
    return '<div class="va-timeline" aria-label="Слабость и сила ответа по ходам">'+b.weak.slice(t,t+length).map((w,j)=>{
      const hit=b.hits[j+t],value=!j&&p?p.loss:hit,info='Слабость — '+V.signs[w]+'. Ответ — '+value;
      return '<span class="va-turn" title="'+info+'" aria-label="'+info+'">'+(!j?'<span>Сейчас</span>':'')+icon(w)+'<b>'+value+'</b></span>';
    }).join(icon('arrow'))+'</div>';
  }
  const available=()=>[...state().seen].flatMap(id=>state().stock[id].map((n,q)=>({id,q,n})).filter(c=>c.n)).reverse();
  function prepare(heal=false){
    rest=heal;filter=-1;log='';pending=null;
    const s=state(),cards=available();
    deck=s.veil.deck.filter(c=>s.stock[c.id][c.q]);
    if(!deck.length&&cards.length<=5&&new Set(cards.map(c=>c.id)).size===cards.length)deck=cards.map(({id,q})=>({id,q}));
    tiers=Object.fromEntries(deck.map(c=>[c.id,c.q]));
    selection();
  }
  function face(c,key,chosen,power,more='',attr=''){
    return '<div class="va-piece'+(chosen?' is-chosen':'')+'">'+
      plate(c,key,'aria-pressed="'+chosen+'" '+attr)+
      (chosen?'<i class="va-check">'+icon('mark')+'</i>':'')+
      badges(c,c.n??state().stock[c.id][c.q],power)+more+'</div>';
  }
  function selection(spot=0,chosen){
    const s=state(),v=s.veil,r=v.run,b=V.boss(v);
    const groups=new Map();
    for(const c of available()){
      if(!groups.has(c.id))groups.set(c.id,[]);
      groups.get(c.id).unshift(c);
    }
    const inDeck=id=>deck.some(c=>c.id===id);
    const pick=[...groups].filter(([id])=>pending||filter===4?inDeck(id):filter===-1||V.school(id)===filter)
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
    const w=b.weak[0];
    const danger=deck.length>=3&&!pending&&!possible(s,deck,light,b.hp);
    const hint=pending?'На чьё место встанет «'+N[pending.id]+'»?':
      groups.size<3?'Нужны три разные карты. Пополни запас в Кузне.':
      deck.length<3?'Возьми от трёх до пяти разных карт.':
      danger?'Этой рукой не победить. '+(deck.length<5?'Добавь карту.':b.index===8?'Возьми две карты Камня или повысь ранг.':'Замени карты или повысь их ранг.'):
      chosen?N[chosen.id]+' · '+desc(chosen):
      first?'Сыгранные карты сгорят. '+uses:
      rest?'Лампа полна. За заправку получишь на 8 карт каждой стихии меньше.':
      deck.some(c=>v.red.includes(c.id))?crimson:
      b.index>=3?'Желателен ранг '+(b.index>=6?'III':'II')+' или выше. Сыгранные карты сгорят.':
      'Сыгранные карты сгорят. '+(r?.wins===1?imprint:uses);
    const meterHand='<div class="va-slots" aria-label="В руке '+deck.length+' из 5">'+Array.from({length:5},(_,i)=>'<i class="'+(deck[i]?'filled':'')+'"></i>').join('')+'</div>';
    panel('За Завесой',banner(b,b.hp,light)+'<p class="va-verse">'+tale(b,'before')+'</p>'+
      '<div class="va-trait">'+icon('weakness')+'Слабость '+icon(w)+'<strong>'+V.signs[w]+'</strong>'+(b.law?' <span>'+b.law+'</span>':'')+'</div>'+
      '<div class="va-deckhead"><strong>'+(pending?'Замена':'Твоя рука')+'</strong>'+meterHand+strip+'</div>'+
      '<div class="va-roster"><div class="va-grid">'+(items||line('Здесь пока нет карт.'))+'</div></div>'+
      '<div class="va-bottom"><p role="status" class="'+(danger?'va-warning':'')+'">'+(danger?icon('danger'):'')+hint+'</p>'+
      row(btn(r?'open':'return',r?'К добыче':'К столу','va-plain')+btn('start','Начать бой','primary',deck.length<3||!!pending))+'</div>','v-panel va-prepare');
    document.querySelector('.va-roster').scrollTop=spot;
  }

  // Simulate each order without touching the actual run, inventory or timers.
  // By rule, every card in the hand has a different id and can only be used once.
  function possible(s,hand,light,hp){
    const tryTurn=run=>run.hand.some((c,i)=>{
      const p=V.preview({stock:s.stock,veil:{...s.veil,run}},i);
      if(!p||!p.light)return false;
      if(!p.hp)return true;
      return tryTurn({...run,turn:run.turn+1,hand:run.hand.filter((_,k)=>k!==i),
        played:[...run.played,c],hp:p.hp,light:p.light,wind:p.wind,reborn:run.reborn||p.rises});
    });
    return tryTurn({hand,light,hp,phase:'battle',turn:0,wind:0,wins:s.veil.run?.wins||0,played:[]});
  }
  function battle(){
    const s=state(),v=s.veil,r=v.run,b=V.boss(v),t=r.turn;
    const c=r.hand[marked],p=V.preview(s,marked);
    const hand=r.hand.map((c,i)=>{
      const a=V.preview(s,i);
      return '<div class="va-move'+(a?.weak?' is-weak':'')+'">'+
        face(c,'aim:'+i,marked===i,a?a.damage:'—')+'</div>';
    }).join('');
    const lost=p?.hp&&(!p.light||r.hand.length===1);
    const first=!v.cleared&&!r.wins&&v.tips!==false;
    const coach=first&&!t?'Погаси сердце, пока горит лампа. Под картами — урон с учётом слабости.':
      first&&t===1?'Слабость меняется. Победный удар спасёт лампу от ответа.':'Выбери карту для прогноза.';
    let hint=log||coach;
    if(c){
      if(!p)hint='Запас иссяк. Закрой бой и создай ещё копию.';
      else{
        const effects=[
          p.red?'Багровая карта не сгорит. Удар +1.':'',
          p.weak?'Слабость +2.':'',
          p.recovered?'Лампа +'+p.recovered+'.':p.heal?'Лампа полна.':'',
          p.guarded?'Блок '+p.guarded+'.':'',
          p.wind&&p.hp&&!lost?'Следующий удар +3.':'',
          p.loss?'Страж погасит '+p.loss+' '+(p.loss===1?'деление.':p.loss<5?'деления.':'делений.'):''
        ].filter(Boolean);
        hint=(effects.join(' ')+' '+(!p.hp?'Страж падёт без ответа.':
          lost?(p.light?'Последний удар не добьёт стража. Добыча пропадёт.':'Лампа погаснет. Ты потеряешь добычу.'):
          p.rises?'Страж возродится с запасом здоровья 5.':
          first&&!t?'Штриховка показывает исход. Можно сменить карту.':'')).trim()||'Без потерь света.';
      }
    }
    panel(b.title,banner(b,r.hp,r.light,p)+queue(b,t,r.hand.length,p)+
      (b.law?'<div class="va-law">'+b.law+'</div>':'')+
      '<div class="va-deckhead"><strong>Ход '+(t+1)+'</strong><span class="va-weak">'+icon('weakness')+'Слабость '+icon(b.weak[t])+V.signs[b.weak[t]]+
      (r.wind?' <span class="va-wind">'+icon(3)+'+3</span>':'')+'</span></div>'+
      '<div class="va-fight">'+hand+'</div>'+
      '<div class="va-bottom"><p role="status" class="'+(lost?'va-warning':'')+'">'+(lost?icon('danger'):'')+hint+'</p>'+
      row(btn('retreat','Отступить','va-plain')+btn('play',p?'Ударить '+icon('hit')+p.damage:'Выбери карту','primary',!p))+'</div>','v-panel va-battle');
  }
  function rewards(loot,s){
    return '<div class="va-rewards">'+Object.entries(loot.stock).map(([id,n])=>'<span title="'+N[id]+'">'+icon(V.school(id))+'<span>'+N[id]+'</span> ×'+n+'</span>').join('')+
      (s.seen.has('gold')?'<span title="Золото">'+icon('gold')+' ×'+loot.gold+'</span>':'')+'</div>';
  }
  function treasure(n){
    const v=state().veil;
    const hint=v.cleared>=V.guardians.length&&v.red.length<55?'В Атласе выбери открытую карту. За 3 искры она станет багровой.':uses;
    return '<div class="va-sparks"><span>'+icon('spark')+sparkLabel(n)+'</span><small>'+hint+'</small></div>';
  }
  function camp(){
    const s=state(),v=s.veil,r=v.run,b=V.boss(v,r.wins-1),next=V.boss(v);
    const loot=V.spoils(r);
    const more=r.wins<3?'<div class="va-crossroad">'+title('Дальше · '+next.title)+
      line((r.wins===1?'Ещё победа — и одна карта станет багровой.':'Ещё одна победа принесёт третью искру.')+' При поражении добыча пропадёт.')+
      row(btn('deeper','Идти дальше')+(r.light<6?btn('rest','Заправить и идти'):''))+
      (r.light<6?'<small>Заправка стоит 8 карт каждой стихии из следующей награды.</small>':'')+'</div>':'';
    panel('Страж повержен','<div class="va-memorial">'+portrait(b)+title('Страж повержен · '+r.wins+' / 3')+
      '<h3>'+b.title+'</h3>'+meter('lamp','Лампа',r.light,6)+'</div>'+
      '<p class="va-verse">'+tale(b,'after')+'</p>'+treasure(loot.sparks)+rewards(loot,s)+
      (loot.red?line('Багровый оттиск твой. '+crimson):'')+
      row(btn('prize','Забрать добычу','primary'))+more,'v-panel v-camp');
  }
  const canAwaken=(s,id)=>!s.awake.has(id)&&(NextEngine.content.elements.includes(id)||id==='life');
  function prize(){
    const s=state(),r=s.veil.run,loot=V.spoils(r);
    const options=r.played.map((c,i)=>{
      if(r.played.findIndex(x=>x.id===c.id&&x.q===c.q)!==i)return '';
      const ready=canAwaken(s,c.id)?'<small>Можно в Кузню</small>':'';
      const marked=s.veil.red.includes(c.id)?'<small>Уже багровая</small>':'';
      return '<div class="va-piece">'+plate(c,'take:'+i)+'<div class="va-reclaim">'+name(c)+' +'+loot.copies+ready+marked+'</div></div>';
    }).join('');
    panel('Раздел добычи',title('Заберёшь с собой · '+sparkLabel(loot.sparks))+'<h3>'+(loot.red?'Багровый оттиск':'Выбери трофей')+'</h3>'+
      line(loot.red?'Все копии выбранной карты станут багровыми навсегда. '+crimson:'Выбери сыгранную карту. К искре добавится ещё одна копия.')+
      '<div class="va-roster"><div class="va-grid">'+options+'</div></div>'+row(btn('open','Назад','va-plain')),'v-panel va-prize');
  }
  function exit(lost){
    const v=state().veil,r=v.run,b=V.boss(v);
    const advice=[
      'Попробуй Лаву против первой слабости. Камень блокирует до трёх единиц ответа.',
      'Оставь Камень на второй ход, чтобы блокировать тяжёлый удар. Влага восстановит свет.',
      'Попадай в слабость. Возьми две разные карты Камня и повысь их ранг в Атласе.',
      'Влага лечит корни. Возьми ещё одну карту Камня вместо второй карты Влаги.',
      'Чередуй школы и оставь блок на второй удар.',
      'Начни с Ветра. Он пройдёт сквозь песню и усилит второй удар.',
      'Меняй школу после каждого хода. Следи за значками под картами.',
      'Сбереги Влагу или Камень для последнего удара. Возьми две карты Камня.',
      'Возьми две карты Камня. Сохрани Пламя для четвёртого хода.'
    ];
    const label=lost?(r.light?'Карты иссякли':'Лампа погасла'):'Покинуть Завесу?';
    panel(label,'<div class="va-memorial">'+portrait(b)+title(b.title)+'<h3>'+label+'</h3></div>'+
      line(lost?'Страж унёс добычу этого похода. Твои прежние искры в безопасности.':'Добыча этого похода пропадёт. Закрой окно, чтобы отложить бой.')+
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
      tone(0);return selection(y,deck.find(c=>c.id===a));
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
      tone(c.q,'new');log=N[c.id]+' · Удар '+p.damage+'. '+(p.loss?'Ответ '+p.loss+'.':'Без потерь света.');
      if(!v.cleared&&!r.wins&&v.tips!==false&&r.turn===1)log='';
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
      const before=v.cleared,won=V.bank(s,+a);if(!won)return;
      const c=won.card;
      const gain=Math.min(9,v.cleared)-Math.min(9,before);
      const finish=s.seen.size===55&&s.worldDone.length>=12?'Имя, Атлас и двенадцать мест вновь едины. Вернись к столу.':'Открой все 55 карт и восстанови 12 мест, чтобы прочесть последнюю страницу.';
      draw();tone(c.q,won.ending&&before<9?'home':'new',c.id);
      const first=!s.worldDone.length&&!s.worldJob;
      const forge=canAwaken(s,c.id)?'<button class="secondary" data-awake-open="'+c.id+'" data-q="'+c.q+'">В Кузню</button>':'';
      const ready=NextEngine.quoteWorld(s,'hearth').ok;
      const restored=won.ending&&before<9;
      const label=restored?'Имя возвращено':won.red?'Багровый оттиск':'Добыча получена';
      const next=NextEngine.content.world[s.worldDone.length];
      const route=v.cleared>=V.guardians.length&&v.sparks>=V.imprintPrice&&v.red.length<s.seen.size?'<button data-desk="shelf:known" class="primary">Выбрать карту в Атласе</button>':first?btn('world','К Первому очагу','primary'):next&&!s.worldJob?'<button data-desk="world" class="primary">Открыть Мир</button>':'';
      const purpose=restored?'В пустом шлеме ты узнаёшь себя. '+finish:
        first?(ready?'Восстанови Первый очаг в Мире, чтобы открыть ранг II.':'Собери по восемь карт Огня и Земли для Первого очага. В нём откроется ранг II.'):
        next&&!s.worldJob?'Следующее место — '+next.name+'.':won.ending?'Ещё один круг завершён.':'Следующий страж — '+V.boss(v).title+'.';
      panel(label,title(won.ending?'Круг завершён':'За Завесой')+'<h3>'+label+'</h3>'+
        treasure(won.sparks)+
        '<div class="va-trophy">'+plate(c,'look:'+c.id+':'+c.q)+'</div>'+
        line(name(c)+' +'+won.copies+(won.red?' · '+crimson:''))+rewards(won,s)+
        (gain?title('Скорость Кузни +'+gain*15+'%'):'')+
        line(purpose)+row(btn('return','К столу',route?'va-plain':'primary')+forge+route),'v-panel v-camp va-return');
    }
  }
  return {open,action,desc,icon,badges};
};
