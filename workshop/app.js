'use strict'
const $=s=>document.querySelector(s), page=$('#page'),modal=$('#modal'),note=$('#note')
const {start,book,ids,schools,levelXP,mix,key,path,rituals,altars,count,tier,score,material,rankCost,enough,craft,plan,depth,yieldFor}=Lab
const names=id=>art[id][0],rank=['','I','II','III','IV'],k='ashen.workshop.1'
const icons={
 logo:'<circle cx="12" cy="12" r="8"/><path d="M12 0v5m0 14v5M0 12h5m14 0h5M3 3l3 3m12 12 3 3M3 21l3-3M18 6l3-3M6 16l6-12 6 12zM9 10l3 7 3-7z"/>',
 sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m-6 0 6-6"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2M12 17v.2"/>',
 close:'<path d="M6 6l12 12m0-12L6 18"/>',
 table:'<path d="M9 3h6m-5 0v6L3 20h18L14 9V3M7 14h10"/>',
 album:'<path d="M12 6Q8 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
 mastery:'<circle cx="12" cy="12" r="9"/><path d="M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z"/>',
 duo:'<path d="M8 3l7 9-7 9-7-9zM16 3l7 9-7 9-7-9z"/>',
 hand:'<path d="M7 13V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6a1.6 1.6 0 0 1 3.2 0v7-4a1.6 1.6 0 0 1 3.2 0v6q0 7-6 8H11c-2 0-3-1-4-3l-4-6q-1-3 2-2l2 2"/>',
 fire:'<path d="M12 3L22 20H2z"/>',earth:'<path d="M12 21L22 4H2zM3 11h18"/>',
 water:'<path d="M12 21L22 4H2z"/>',air:'<path d="M12 3L22 20H2zM3 13h18"/>',
 star:'<path d="M12 1l2 8 8 3-8 2-2 9-2-9-8-2 8-3z"/>',
 copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M4 16V4h12"/>',
 flip:'<path d="M2 10a10 10 0 0 1 18-3l2 3m0-6v6h-6M22 14a10 10 0 0 1-18 3l-2-3m0 6v-6h6"/>'
}
function ico(id,size=21){return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[id]+'</svg>'}
const btn=(a,t,c='',extra='')=>`<button data-a="${a}" class="${c}" ${extra}>${t}</button>`
const iconBtn=(a,t,i)=>btn(a,ico(i),'icon','aria-label="'+t+'" title="'+t+'"')
const nTitle=(t)=>'<div class="over">'+t+'</div>'
let temporary=false,conflict=false,broken=false
function load(){
 try{const raw=localStorage.getItem(k)
  if(!raw)return Lab.fresh()
  const data=JSON.parse(raw)
  if(Lab.valid(data))return safeImport(raw)
  broken=true
 }catch(e){if(e.name!=='SecurityError')broken=true;else temporary=true}
 return Lab.fresh()
}
let s=load(),tab='table',picked=null,busy=false,search='',filter='all',tipTimer,audio,viewCard,duoMode='quest',ritual=0,role=0,peer='',selectedTrade=[],drag=null
const minimal=()=>s.reduce||matchMedia('(prefers-reduced-motion: reduce)').matches
function toast(text,time=3400){
 note.textContent=text;note.classList.add('visible')
 clearTimeout(tipTimer);tipTimer=setTimeout(()=>note.classList.remove('visible'),time)
}
function warn(){
 if(conflict)toast('Игра изменилась в другой вкладке. Обновите страницу перед продолжением.',12000)
 else if(broken)toast('Сохранение повреждено. Исходные данные сохранены. Откройте помощь для восстановления.',12000)
 else if(temporary)toast('Браузер блокирует сохранение. Скачайте резервную копию в справке.',8000)
}
function save(){
 if(replay)return
 if(broken||conflict){warn();return}
 try{
 const raw=localStorage.getItem(k)
 if(raw){let old=JSON.parse(raw);if(old.rev!==s.rev||old.id!==s.id){conflict=true;warn();return}}
 s.rev++;localStorage.setItem(k,JSON.stringify(s));temporary=false
 }catch{temporary=true;warn()}
}
addEventListener('storage',e=>{if(e.key===k||!e.key){conflict=true;warn()}})
function ring(){
 return '<svg class="orbit" aria-hidden="true" viewBox="0 0 600 600" fill="none" stroke="currentColor">'+
 [210,230,263,280,285].map((r,i)=>`<circle cx="300" cy="300" r="${r}" stroke-width="${i===3?1:.6}" ${i===1?'stroke-dasharray="2 7"':''}/>`).join('')+
 Array.from({length:72},(_,i)=>`<path transform="rotate(${i*5} 300 300)" d="M300 20v${i%6?6:15}${i%6?'':'m0 7l4 7-4 7-4-7z'}"/>`).join('')+
 '<path stroke-width=".6" d="M300 34L530 433H70Z M300 566L530 167H70Z"/></svg>'
}
const motes=Array.from({length:39},(_,i)=>`<i style="left:${(i*47)%100}%;top:${i*73%100}%;--time:${7+i%9}s;animation-delay:-${i%17}s"></i>`).join('')
$('#dust').innerHTML=motes
function play(type){
 if(!s.sound)return
 try{
 audio ||= new AudioContext()
 if(audio.state==='suspended')audio.resume().catch(()=>{})
 const chords={tap:[392],craft:[146,220,294],new:[392,587,784,988,1175],bad:[196,174],rank:[330,494,660,988]}
 ;(chords[type]||chords.tap).forEach((hz,i)=>{
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.088
 o.frequency.setValueAtTime(hz,t);o.type='sine'
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.095,t+.026)
 const end=t+(type==='tap'?.22:1.35)
 g.gain.exponentialRampToValueAtTime(.0001,end);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(end+.02)
 })
 }catch{}
}
function card(id,action,cl='',qty=false,unknown=false){
 const [title,sheet,x,y]=art[id],r=s.ranks[id]||0,foil=s.foil[id],name=unknown?'Не открыто':title
 const visual=unknown?'':`--art:url(cards${sheet}.webp);--sz:${sheet?'300% 200%':'200% 100%'};--p:${x}% ${y}%`
 const mark=start.includes(id)?id:['fire','water','earth','air'][book[id].school]
 const num=count(s,id)
 return `<button class="card ${id} r${r} ${cl} ${foil?'crimson':''} ${unknown?'unknown':''}" data-id="${id}" data-a="${action}" style="${visual}" aria-label="${unknown?'Узнать рецепт':title}${qty?', в запасе '+(num===Infinity?'без ограничений':num):''}">
 <span class="surface"><span class="picture"></span><span class="foil"></span><span class="frame"></span>
 <span class="corners"></span><span class="medal">${unknown?'?':ico(mark,26)}</span>
 ${!unknown&&r>1?'<span class="rank">'+rank[r]+'</span>':''}
 <span class="rune">${unknown?'✧':ico('star',18)}</span><span class="name ${name.length>9?'long':''} ${name.includes(' ')?'twolines':''}">${name}</span>
 ${qty?'<span class="qty">'+(num===Infinity?'∞':'×'+num)+'</span>':''}
 ${s.equipped===id?'<span class="activeMark">✦</span>':''}</span></button>`
}
function pop(content,kind=''){
 modal.className=kind;modal.innerHTML=content
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function panel(title,body,kind=''){
 pop(`<div class="cap"><h2 id="modalName">${title}</h2>${iconBtn('close','Закрыть','close')}</div>${body}`,kind)
}
// A skyline drawn from the current save. Buildings light up as their residents return.
function skyline(s,large=false){
 const progress=s.town,lit=progress.map((n,i)=>n===districts[i].jobs.length)
 const [gate,harbor,grove,forge,sky]=lit,day=sky?'#db9461':harbor?'#7a6571':'#39556b'
 const seed=i=>Math.abs(Math.sin(i*66.13+5.7))
 const series=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('')
 const path=(d,fill)=>'<path d="'+d+'" fill="'+fill+'"/>'
 const ridge=(base,amp,color,k)=>path('M0 242 '+series(55,i=>'L'+(i*21)+' '+(base+Math.round(amp*(seed(i+k)-.6))+Math.round(30*Math.sin(i*.13)))+' ')+'V242Z',color)
 const light=(x,y,r,c='#ffd996')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const roof=(w,h)=>path('M-3 0 L'+(w*.5)+' -'+h+' L'+(w+3)+' 0Z','#0c1e30')
 const windows=(w,h,on,wide=3)=>series(Math.floor(h/16),r=>series(Math.floor(w/10),c=>'<rect rx="1.4" x="'+(c*10+4)+'" y="'+(r*14+7)+'" width="'+wide+'" height="6" fill="'+(on&&seed(c+r*w)>.26?'#ffda8a':'#34495a')+'"/>'))
 const tower=(x,y,w,h,on)=>'<g transform="translate('+x+' '+y+')"><rect width="'+w+'" height="'+h+'" fill="#122636"/>'+roof(w,w*.95)+windows(w,h,on)+'</g>'
 const halo=(x,y,w)=>'<circle class="warm" cx="'+x+'" cy="'+y+'" r="'+w+'" fill="url(#glow)"/>'
 const tree=(x,y,h)=>'<g transform="translate('+x+' '+y+') scale('+h/100+')">'+path('M0 0l-2-15 -18 2 10-15 -8 2 10-18 -7 2 11-25 -5 3L0-100 9-65 5-66 16-42 8-45 20-24 12-28 24-12 2-15 2 0Z',grove?'#123831':'#102333')+'</g>'
 const boughs=series(30,i=>tree(370+i*4,193+seed(i)*17,23+seed(i+4)*56))
 const arch=path('M0 190H1100V250H0Z','#081723')
 const awakened=gate?5:s.stage
 const gold='#fac780'
 const banner=sky?['#344572','#ede1ae']:['#071529',day]
 return `<svg class="skyline ${large?'large':''}" role="img" aria-label="Город у моря. ${gate?'Ворота открыты.':'Ворота закрыты.'} ${harbor?'Маяк горит.':''} ${grove?'Сад цветёт.':''} ${forge?'В кузне горит огонь.':''} ${sky?'Солнце взошло.':''}" viewBox="0 0 1100 246" preserveAspectRatio="xMidYMid meet">
 <defs>
 <linearGradient id="airsky" x2="0" y2="1"><stop stop-color="${banner[0]}"/><stop offset=".8" stop-color="${banner[1]}"/></linearGradient>
 <linearGradient id="waterline" x2="0" y2="1"><stop stop-color="#294255"/><stop offset="1" stop-color="#081422"/></linearGradient>
 <radialGradient id="glow"><stop stop-color="#ffce77" stop-opacity=".68"/><stop offset="1" stop-color="#ff9924" stop-opacity="0"/></radialGradient>
 <linearGradient id="beam"><stop stop-color="#fff4b8" stop-opacity=".7"/><stop offset="1" stop-color="#fff4b8" stop-opacity="0"/></linearGradient>
 </defs>
 <rect width="1100" height="246" fill="url(#airsky)"/>
 ${series(74,i=>light(seed(i)*1100,seed(2*i)*128,i%4?.65:1,'#fff9dbac'))}
 ${halo(685,74,sky?130:58)}${light(685,74,sky?36:22,'#ffe8b8')}
 ${ridge(132,75,'#29394a',16)}${ridge(158,50,'#1c3042',28)}
 ${series(44,i=>tower(i*26,166-seed(i+4)*32,25,69,lit[[1,2,0,3,4][Math.floor(i/9)]]))}
 ${series(17,i=>tree(i*20,188,seed(i)*52+35))}
 <g transform="translate(884 87)"><path d="M-46 26A46 46 0 0 1 46 26Z" fill="#132537" stroke="#d7b883"/><path d="M-50 28H50L56 116H-56Z" fill="#102535"/><path d="M-31 27Q0-64 31 27M0-20V-52" fill="none" stroke="#d7b883"/><g transform="translate(-37 30)">${windows(73,77,sky)}</g>${sky?halo(0,-43,54)+light(0,-43,5):''}</g>
 ${tower(763,83,19,110,forge)}${tower(716,98,21,90,forge)}
 <g transform="translate(690 129)">${roof(111,43)}<rect width="111" height="72" fill="#101e29"/>${windows(108,67,forge||s.stage>0,5)}</g>
 ${forge?halo(773,68,64)+series(14,i=>light(754+seed(i)*39,30+seed(i+5)*46,1.6)):''}
 ${boughs}${grove?series(48,i=>light(365+seed(i)*122,144+seed(i+4)*44,1.5+seed(i),i%2?'#fba98c':'#9ae8bb')):''}
 ${tower(473,80,42,128,gate)}${tower(585,80,42,128,gate)}
 <path d="M508 196V104H592V196H573V148Q550 103 527 148V196Z" fill="#0b1b28" fill-rule="evenodd"/>
 ${gate?halo(550,171,50)+'<path d="M527 200V148Q550 103 573 148V200Z" fill="#ffc97d"/><path d="M530 201V151Q550 111 570 151V201Z" fill="#513739"/>':series(6,i=>'<path d="M'+(530+8*i)+' 143v54" stroke="#0b1928" stroke-width="5"/>')}
 ${series(5,i=>light(522+i*14,115,3,awakened>i?gold:'#43596a'))}
 <g transform="translate(244 61)">
 <path d="M-25 131H25L12 13H-12Z" fill="#132837"/><rect x="-12" y="-9" width="24" height="23" fill="${harbor?gold:'#33475c'}"/><path d="M-17-9L0-26 17-9ZM-19 12H19V16H-19Z" fill="#081523"/>
 ${harbor?halo(0,0,66)+'<path class="beam" d="M0-5L257-43V37L0 5Z" fill="url(#beam)"/>':''}</g>
 ${arch}
 <rect y="199" width="1100" height="50" fill="url(#waterline)"/>
 ${series(140,i=>'<path d="M'+(seed(i)*1100)+' '+(201+seed(i+2)*45)+'h'+(3+seed(i+17)*35)+'" stroke="#80a7be33"/>')}
 ${[550,244,425,749,884].map((x,j)=>lit[j]?series(17,i=>'<path d="M'+(x-27+seed(i)*42)+' '+(201+i*2.4)+'h'+(4+seed(i+5)*20)+'" stroke="#ffc278" opacity="'+(.9-i*.05)+'"/>'):'').join('')}
 <g class="ship" transform="translate(${harbor?326:100} 208)"><path d="M-30-9H30L20 0H-19ZM-1-10V-52L-26-11ZM2-46L22-12H2Z" fill="${harbor?'#eac994':'#0c1825'}"/>${light(-19,-12,2)}</g>
 ${series(7,i=>tree(i*18,238,55+seed(i+2)*92)+tree(1100-i*21,232,62+seed(i)*70))}
 ${forge?'<path d="M707 40q-27-20-54-5 28 0 41 21l10-4 21 5-5-8q23-25 49-23-38-13-62 14Z" fill="#081421"/>':''}
 </svg>`
}
const {migrate,districts,letters,openSites,task,route,imprint,useCard,lift,complete,clues,tales}=Lab
const navNames={table:'Город',album:'Альбом',free:'Алхимия',duo:'С другом'}
icons.free=icons.table
icons.table='<path d="M3 21V8l4-5 4 5v13M13 21V8l4-5 4 5v13M2 21h20M7 11v3m10-3v3M11 10h2"/>'
let explicit=false,wrong='',replay=null
function navTabs(){
 if(s.stage<6)return []
 let a=['table','album']
 if(complete(s,1)||tab==='free'||s.pending.length)a.push('free','duo')
 return a
}
function render(){
 document.body.classList.toggle('still',minimal())
 const tabs=navTabs()
 const nav=tabs.length?`<nav>${tabs.map(t=>btn('tab:'+t,ico(t)+navNames[t],tab===t?'current':'',tab===t?'aria-current="page"':'')).join('')}</nav>`:''
 page.className=(s.stage<6?'opening ':'')+(tabs.length?'withnav':'')
 page.innerHTML=`<header><div class="brand">${ico('logo',40)}<span>Пепельный архив</span></div>${nav}<div class="tools">${iconBtn('sound',s.sound?'Выключить звук':'Включить звук',s.sound?'sound':'mute')}${iconBtn('help','Помощь и сохранения','help')}</div></header>
 <main class="${tab}">${({table:tableView,album:albumView,free:freeView,duo:duoView})[tab]()}</main>`
 if(tab==='album'){$('#find').value=search;$('#sort').value=filter}
}
const lessons=[
 ['Первая искра','Создайте лаву','Пепел завалил ворота. Из лавы мы добудем сердце Голема. Он откроет жителям путь домой.'],
 ['Сердце Голема','Остудите лаву','Под коркой камня спрятана руда. Вода остудит лаву.'],
 ['Сердце Голема','Выплавьте металл','Из руды получится крепкое сердце. Верните камень в огонь.'],
 ['Тело Голема','Замесите глину','Сердце готово. Слепите для него тело из сырой земли.'],
 ['Страж ворот','Оживите Голема','Соедините глиняное тело с металлическим сердцем.'],
 ['У городских ворот','Поднимите решётку','Один Голем не справится. Соедините два оттиска в одну сильную карту.']
]
const plus='<div class="plus"><span>+</span></div>'
function lesson(){
 const [label,title,story]=lessons[s.stage],pair=book[path[s.stage]]?.pair||['golem','golem']
 const draw=i=>card(pair[i],s.stage===5?'join:'+i:'pick:'+pair[i],'hero '+(picked===(s.stage===5?String(i):pair[i])?'picked':''))
 return `<section class="lesson">${ring()}<div class="head">${nTitle(label)}<h1>${title}</h1><p>${story}</p></div>
 <div class="pair">${draw(0)}${plus}${draw(1)}</div>
 <div class="coach"><span>${ico('hand',23)}</span><p>${picked?'Теперь выберите вторую карту.':s.stage===0?'Перетащите Огонь на Землю или нажмите на обе карты.':s.stage===5?'Соедините карты, чтобы Голем открыл ворота.':clues[path[s.stage]]}</p></div></section>`
}
function order(list,n){
 const out=list.slice()
 for(let i=out.length-1;i>0;i--){n=(n*1664525+1013904223)>>>0;const j=n%(i+1);[out[i],out[j]]=[out[j],out[i]]}
 return out
}
function nextPuzzle(){
 const job=task(s)
 if(tab==='table'&&(!job||count(s,job[0])))return
 const target=tab==='table'?job[0]:s.goal
 if(!target)return
 const id=route(s,target)[0],pair=book[id].pair
 const distractors=ids.filter(x=>s.ranks[x]&&!pair.includes(x))
 const seed=(ids.indexOf(id)+1)*5749
 const known=!!s.ranks[id]
 let extra=known?0:complete(s,1)?(complete(s,4)?3:2):s.town[1]||id==='crystal'?1:0
 const pool=order(distractors,seed)
 // After the beacon, arrange a second real discovery when the album allows it.
 if(extra>=2){
  const other=Object.keys(book).find(x=>x!==id&&x!==target&&!s.ranks[x]&&book[x].pair.every(y=>s.ranks[y]))
  if(other)for(const x of book[other].pair)if(pool.includes(x))pool.unshift(...pool.splice(pool.indexOf(x),1))
 }
 return {id,target,pair,known,hand:order([...pair,...pool.slice(0,extra)],seed+11)}
}
function puzzle(p){
 const {id,target,pair,known,hand}=p
 const clue=clues[id]||'Соедините карту «Смерть» с картой «'+names(pair.find(x=>x!=='death'))+'».'
 const show=explicit||known||hand.length===2
 const hint=show?pair.map(names).join(' + '):clue
 return `<div class="riddle"><h2>${id===target?'Создайте карту':'Сначала нужна карта'} «${names(id)}»</h2>
 <p class="clue" aria-live="polite">${wrong||hint}</p>
 <div class="hand h${hand.length}">${hand.map(x=>card(x,'pick:'+x,'piece '+(picked===x?'picked ':'')+(show&&!pair.includes(x)?'dim':''))).join('')}</div>
 <div class="controls">${!show?btn('hint','Показать пару','link'):picked?'Теперь нажмите на вторую карту.':known?'Голем вспомнил рецепт. Соедините эти карты.':'Соедините эти две карты.'}</div></div>`
}
function townHead(){
 const final=complete(s,4),d=districts[s.district],job=task(s)
 if(final&&!job)return '<div class="head">'+nTitle('Все письма прочитаны')+'<h1>Город снова живёт</h1><p>Вы вернули жителей домой и помогли каждому, кто вам писал.</p></div>'
 if(!job)return '<div class="head">'+nTitle('Гавань ожила')+'<h1>Куда пойдём?</h1><p>Кузнецу нужно согреть дома, а садовнику — накормить людей. Вы успеете помочь обоим.</p></div>'
 return `<div class="head">${nTitle(final?'Письмо из города':d.name)}<h1>${job[1]}</h1><p>${job[2]}</p></div>`
}
function tableView(){
 if(s.stage<6)return lesson()
 const job=task(s),p=nextPuzzle(),final=complete(s,4)
 const landscape=skyline(s)
 let body
 if(!job&&final){
 const missing=ids.find(id=>!s.ranks[id])
 body='<div class="finish">'+(missing?btn('goal:'+missing,'Открыть карту «'+names(missing)+'»','primary'):btn('tab:album','Посмотреть коллекцию','primary'))+btn('challenge','Загадка дня','sub')+'</div>'
 }else if(!job){
 body='<div class="fork">'+[2,3].map(i=>btn('branch:'+i,`<span>${ico(i===2?'earth':'fire',30)}</span><b>${i===2?'Вырастить сад':'Разжечь кузню'}</b><small>${i===2?'Сначала дадим людям еду':'Сначала согреем дома'}</small>`)).join('')+'</div>'
 }else if(!p){
 body=`<div class="ready">${card(job[0],'use','display')}<p>Вложите одну копию. Карта останется в альбоме.</p>${btn('use',job[3],'primary')}</div>`
 }else body=puzzle(p)
 return `<section class="city">${townHead()}${landscape}${body}
 ${job&&!final?btn('city','Что изменилось в городе?','link aboutTown'):''}
 ${final&&job?btn('challenge','Загадка дня','link aboutTown'):''}</section>`
}
function panorama(){
 const history=districts.flatMap((d,i)=>d.jobs.slice(0,s.town[i]))
 const latest=(history.find(j=>j[0]===s.lastJob)||history.at(-1))?.[4]
 const current=task(s)
 panel('Ваш город',skyline(s,true)+'<p>'+(latest||'За воротами ждут жители.')+'</p><p>'+(current?current[1]+'. За район вы получите багровую карту «'+names(districts[s.district].prize)+'».':'Выберите, кому помочь дальше.')+'</p>'+btn('close','Вернуться','primary'),'panorama')
}
function aftermath(r){
 save();render();scrollTo(0,0);play('rank')
 const {won,i,prize,unlocked,letter,job}=r
 const ending=i===4&&won
 let title=letter?'Письмо доставлено':won?['Ворота открыты','Маяк горит','Сад расцвёл','Кузня пылает','Город проснулся'][i]:'Готово'
 let caption=letter?s.letters===letters.length?'Вернуться в город':'Следующее письмо':ending?'Открыть первое письмо':!task(s)?'Выбрать путь':task(s)[1]
 let gift=won?`<div class="gift">${card(prize,'gleam','display crimson')}<div><h3>Багровая карта «${names(prize)}»</h3><p>${unlocked?'Она уже в альбоме. Нажмите на неё, чтобы увидеть блеск.':'Этот вариант уже есть в альбоме.'}</p></div></div>`:''
 let tip=i===0?'Теперь Голем воссоздаёт знакомые ингредиенты. В городе тратится только карта, которую вы примените.':i===1&&won?'Теперь в задании можно найти и другие рецепты. Любое новое открытие останется у вас.':''
 pop(`<section class="aftermath"><h2 id="modalName">${title}</h2>${skyline(s,true)}<p>${job[4]}</p>${gift}${tip?'<p class="muted">'+tip+'</p>':''}${btn('close',caption,'primary')}</section>`,'panorama')
 if(prize)burst()
}
function go(t){
 if(t!=='free')returnDuo=false
 if(t==='duo'&&s.crimson.includes(rituals[ritual][3])){
  const next=rituals.findIndex(r=>!s.crimson.includes(r[3]))
  if(next!==-1)ritual=next
 }
 modal.close();note.classList.remove('visible');tab=t;picked=null;wrong='';explicit=false;search='';filter='all';render();scrollTo(0,0)
 if(t==='duo'&&!s.seen.friendGuide){
 s.seen.friendGuide=true;save()
 panel('Помощь друга','<p>Все багровые карты можно получить одному, восстанавливая город. Здесь можно получить их раньше или обменяться копиями с другом.</p><p>Выберите один ритуал на двоих и разные стороны. Каждый создаёт свои карты, вводит номер друга и передаёт ему код.</p>'+btn('close','Понятно','primary'),'small')
 }
}
function guide(id){
 if(s.stage<6)return go('table')
 s.goal=id;save();go('free')
}
function freeView(){
 const p=nextPuzzle()
 if(p)return `<section class="city"><div class="head">${nTitle('Свободная алхимия')}<h1>${names(p.target)}</h1><p>Открытые карты служат образцами. Они останутся у вас.</p></div>${puzzle(p)}${btn('cancelgoal','Отложить рецепт','link aboutTown')}</section>`
 const order=ids.filter(id=>s.ranks[id]).sort((a,b)=>(s.made[b]||0)-(s.made[a]||0))
 return `<div class="head">${nTitle('Свободная алхимия')}<h1>${picked?'Карта «'+names(picked)+'»':'Что получится?'}</h1>
 <p>${wrong||(picked?'С чем её соединить? Повторное нажатие отменит выбор.':'Пробуйте любые пары из альбома. Образцы не расходуются.')}</p></div>
 <div class="controls">${btn('recipes','Подсказать открытие','sub')}${btn('challenge','Загадка дня','sub')}</div>
 <div class="grid handgrid">${order.map(id=>card(id,'pick:'+id,'mini '+(picked===id?'picked':explicit&&!mix[key(picked,id)]?'dim':''))).join('')}</div>`
}
function recipes(){
 const list=Object.keys(book).filter(x=>!s.ranks[x]).sort((a,b)=>route(s,a).length-route(s,b).length).slice(0,3)
 panel('Следующее открытие',list.length?'<p>Выберите одну карту. Голем подскажет, с чего начать.</p>'+list.map(id=>btn('goal:'+id,names(id),'sub idea')).join(''):'<p>Все карты открыты. Попробуйте загадку дня.</p>'+btn('challenge','Играть','primary'),'small')
}
function albumView(){
 return `<div class="head">${nTitle('Ваша коллекция')}<h1>Альбом</h1><p>Нажмите на карту, чтобы рассмотреть её или сделать копию.</p></div>
 <div class="filters"><input id="find" placeholder="Найти карту" aria-label="Найти карту" maxlength="40"><select id="sort" aria-label="Фильтр"><option value="all">Все открытые</option><option value="up">Улучшения</option><option value="red">Багровые</option></select></div>
 <div id="albumGrid" class="grid">${albumGrid()}</div>`
}
function albumGrid(){
 const list=ids.filter(id=>s.ranks[id]&&(!search||names(id).toLowerCase().includes(search.toLowerCase()))&&({all:true,up:!!rankCost(s,id)&&count(s,material(id))>=rankCost(s,id),red:s.crimson.includes(id)})[filter]).sort((a,b)=>Number(s.crimson.includes(b))-Number(s.crimson.includes(a))||Lab.power(s,b)-Lab.power(s,a))
 return list.map(id=>card(id,'look:'+id,'mini')).join('')||'<p class="none">Таких карт пока нет.</p>'
}
function detail(id){
 const r=s.ranks[id],c=book[id],cost=rankCost(s,id),qty=count(s,id),spend=material(id),held=count(s,spend)
 const text=c?`<strong>${names(id)}</strong><span>${c.pair.map(names).join(' + ')}</span><span>${schools[c.school]}</span>`:`<strong>${names(id)}</strong><span>Стихия</span><span>Всегда под рукой</span>`
 const upgrade=cost?`<p>${c?'После улучшения вы будете получать не меньше '+(r+1)+' копий за одно создание.':'С этой стихией быстрее растёт навык школы.'}</p><p>Нужно для улучшения · ${names(spend)} ×${cost}</p>${held>=cost?btn('upgrade:'+id,'Улучшить карту','primary'):btn('goal:'+spend,'Сделать копию «'+names(spend)+'»','sub')}`:'<p>Карта полностью улучшена.</p>'
 panel(names(id),`<div class="detail"><div class="turn">${card(id,'flip','display')}<button class="reverse" data-a="flip" aria-label="Лицевая сторона">${ico('logo',43)}${text}</button></div>
 ${btn('flip',ico('flip',17)+' Перевернуть','link flip')}
 ${c?'<p class="inStock">Копий в запасе · '+qty+'</p>':''}
 <div class="actions">${c?btn('goal:'+id,'Создать ещё','primary'):''}${s.crimson.includes(id)?btn('foil:'+id,s.foil[id]?'Обычный вид':'Багровый вид','sub'):''}</div>
 <details><summary>Улучшение карты</summary>${upgrade}</details>
 ${c?'<details><summary>Мастерство · '+schools[c.school]+'</summary><p>Чем чаще вы создаёте карты этой школы, тем чаще получаете лишнюю копию.</p><p>Следующее создание даст '+(r-1+yieldFor(s,id).qty)+' шт.</p>'+(r>1?btn('equip:'+id,s.equipped===id?'Снять талисман':'Носить как талисман','sub')+'<p>Ваш единственный талисман ускоряет бонус своей школы.</p>':'')+'</details>':''}</div>`,'details')
}
function needs(items){
 return '<div class="needs">'+items.map(id=>btn('goal:'+id,(count(s,id)?'✓ ':'＋ ')+names(id),count(s,id)?'done':'')).join('')+'</div>'
}
function options(list,selection){
 return list.map(id=>`<option value="${id}" ${selection===id?'selected':''}>${names(id)}${count(s,id)?' ×'+count(s,id):''}</option>`).join('')
}
function ticket(code){
 return `<div class="ticket"><code>${code.match(/.{1,5}/g).join(' ')}</code>${btn('copy:'+code,ico('copy',18),'icon','aria-label="Скопировать код"')}</div>`
}
function duoView(){
 const [name,left,right,prize]=rituals[ritual],mine=[left,right][role],other=[left,right][1-role]
 const sent=s.pending.find(d=>d.type==='R'&&d.a===ritual)
 const stock=ids.filter(id=>book[id]&&count(s,id))
 const can=duoMode==='quest'?enough(s,mine):stock.length
 const finished=s.crimson.includes(prize),exchange=duoMode==='trade'
 const setup=exchange?`<h2>Обмен копиями</h2><p>Вы отдаёте одну копию. Напарник вводит код и отдаёт свою карту. Введите его ответ, чтобы получить её.</p>
 ${stock.length?`<label>Отдаю<select id="give">${options(stock,selectedTrade[0])}</select></label><label>Хочу получить<select id="want">${options(Object.keys(book),selectedTrade[1])}</select></label>`:'<p>В запасе пусто. Создайте карту для обмена.</p>'}`:
 `<label>Совместный ритуал<select id="ritual">${rituals.map(([n,,,id],i)=>`<option value="${i}" ${i===ritual?'selected':''}>${s.crimson.includes(id)?'✓ ':''}${n}</option>`).join('')}</select></label>
 <div class="prize">${card(prize,'preview:'+prize,'crimson')}<div><h2>${names(prize)}</h2><p>Багровый вариант</p><p>${finished?'Уже в альбоме.':'Можно получить и в одиночку, помогая городу.'}</p></div></div>
 ${finished?'':sent?'<p>Ваша часть готова. Передайте код напарнику и введите его код в ответ.</p>'+ticket(sent.code):
 `<p>Выберите один ритуал на двоих и разные роли. Каждый собирает и вкладывает свои карты.</p>
 <div class="switch">${[0,1].map(i=>btn('role:'+i,i?'Правая печать':'Левая печать',i===role?'active':'')).join('')}</div>
 <h3>Ваша часть</h3>${needs(mine)}
 <p>Напарнику нужны ${other.map(names).join(' и ')}. Когда оба вложите карты, обменяйтесь кодами печатей.</p>`}`
 const create=exchange||(!finished&&!sent)
 return `<div class="head">${nTitle('Игра с другом')}<h1>Общий стол</h1><p>Ваш номер мастера</p>${ticket(s.id)}</div>
 <div class="switch choice">${btn('mode:quest','Ритуалы',exchange?'':'active')}${btn('mode:trade','Обмен',exchange?'active':'')}</div>
 <div class="schools"><article>${setup}
 ${create?`<label>Номер мастера напарника<input id="peer" placeholder="5 знаков" maxlength="5" autocomplete="off" value="${peer}"></label>
 ${btn('offer',exchange?'Предложить обмен':'Подготовить печать','primary',can?'':'disabled')}`:''}</article>
 <article><h2>Принять код</h2>
 <p>Вставьте код печати, обмена или ответа друга. Коды привязаны к вашему номеру мастера.</p>
 <textarea id="receive" rows="2" placeholder="Код из 21 знака" aria-label="Код от напарника" maxlength="50"></textarea>${btn('check','Проверить код','sub')}
 <hr><h3>Ваши коды</h3>${s.pending.map(x=>`<p>${x.to} · ${x.type==='R'?rituals[x.a][0]+(x.b?' · правая':' · левая'):names(ids[x.a])+' за '+names(ids[x.b])}</p>${ticket(x.code)}`).join('')||'<p>Пока нет открытых предложений.</p>'}
 ${s.history.length?'<details><summary>Завершённые · '+s.history.length+'</summary>'+s.history.map(x=>'<p>'+x.from+' · '+names(x.id)+'</p>'+ticket(x.reply)).join('')+'</details>':''}
 <p>Для игры по договорённости с друзьями. Коды работают без сервера. Защиты от копирования сохранений нет.</p></article></div>`
}
let draft,received
function offer(){
 peer=$('#peer').value.toUpperCase().trim()
 if(!/^[A-Z0-9]{5}$/.test(peer)||peer===s.id){peer='';return toast('Введите пять знаков номера другого мастера.')}
 let a=ritual,b=role,type='R',body
 if(duoMode==='trade'){
 type='T';selectedTrade=[$('#give').value,$('#want').value];[a,b]=selectedTrade.map(x=>ids.indexOf(x))
 if(a===b)return toast('Выберите две разные карты.')
 body='Вы отдаёте «'+names(ids[a])+'» в обмен на «'+names(ids[b])+'».'
 }else body='Вы вкладываете по одной копии карт «'+rituals[a][1+b].map(names).join('» и «')+'».'
 draft=[peer,type,a,b]
 panel('Подтвердите вклад','<p>Напарник · '+peer+'</p><p>'+body+' Карты будут списаны сразу. Отменить отправку нельзя. Проверьте номер вместе.</p>'+btn('send','Вложить и получить код','primary'),'small')
}
function checkCode(){
 const d=Lab.inspect(s,$('#receive').value)
 if(!d)return toast('Код не подходит. Проверьте номер, роли и активные предложения.',5000)
 received=d.code
 let ok=d.type!=='T'||count(s,ids[d.b])
 panel('От мастера '+d.from,`<p>${d.type==='R'?'Завершить ритуал «'+rituals[d.a][0]+'» и получить багровый вариант?':d.type==='A'?'Вам передают «'+names(ids[d.b])+'».':'Получите «'+names(ids[d.a])+'». Потратите «'+names(ids[d.b])+'». Передайте ответный код другу.'}</p>${ok?btn('accept','Подтвердить','primary'):btn('goal:'+ids[d.b],'Сначала создать '+names(ids[d.b]),'sub')}`,'small')
}
let trial=null
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()}
function challenge(){
 const day=today(),index=Math.floor(Date.UTC(...day.split('-').map((n,i)=>+n-(i===1?1:0)))/86400000)
 const candidates=Object.keys(book).filter(id=>depth(id)>=3)
 const target=candidates[index%candidates.length]
 if(s.daily===day)return panel('Загадка решена','<p>Карта «'+names(target)+'» уже у вас. Завтра будет другая задача.</p>'+btn('close','Вернуться','primary'),'small')
 trial={day,target,hand:[...start],first:null,line:'В начале доступны только четыре стихии. Открывайте новые сочетания, пока не получите нужную карту.',hint:false}
 playTrial()
}
function playTrial(){
 const t=trial
 const next=route({ranks:Object.fromEntries(t.hand.map(x=>[x,1]))},t.target)[0]
 const tips=t.hint?'Попробуйте пару «'+book[next].pair.map(names).join('» и «')+'».':t.line
 panel('Найдите карту «'+names(t.target)+'»','<p>Загадка дня · Награда останется в альбоме.</p><p aria-live="polite">'+tips+'</p>'+btn('trialHint','Подсказка','link')+'<div class="trial">'+t.hand.map(id=>card(id,'trial:'+id,'mini '+(t.first===id?'picked':''))).join('')+'</div>','daily')
}
function trialPick(id){
 const t=trial
 if(!t||!t.hand.includes(id))return
 if(t.first&&t.first!==id){
 const result=mix[key(t.first,id)]
 t.first=null;t.hint=false
 if(result===t.target){
 if(s.daily===t.day)return modal.close()
 Lab.grant(s,result);s.daily=t.day;trial=null;save();render()
 return reward(result,'Загадка решена','Карта останется в альбоме. Завтра вас ждёт другая загадка.','close','Забрать')
 }
 if(result&&!t.hand.includes(result)){t.hand.unshift(result);t.line='Получилось! Теперь доступна карта «'+names(result)+'».';play('rank')}
 else{t.line=result?'Эта карта уже на столе.':'Попробуйте другую пару. Все карты на месте.';play('bad')}
 }else t.first=t.first?null:id
 playTrial()
}
function introReturn(){
 const text='Голем уже открыл ворота. В альбоме вас ждёт багровая Лава. Зажгите маяк, чтобы лодки с жителями нашли путь домой.'
 panel('Город ждёт',skyline(s,true)+'<p>'+text+'</p><p>Ваши карты, улучшения и обмены сохранены.</p>'+btn('close','К маяку','primary')+btn('replay','Вспомнить начало','link replay'),'panorama')
}
function restartStory(){
 replay=s;s=Lab.fresh(s.id);s.sound=replay.sound;s.reduce=replay.reduce;migrate(s)
 go('table')
}
function returnStory(){
 const old=replay;replay=null;s=old;go('table')
}
function help(){
 panel('Путь домой',`<p>Помогите жителям вернуться в город. Выберите две карты или перетащите одну на другую. Ошибка ничего не отнимает.</p>
 ${s.stage===6?'<p>В городе Голем запоминает рецепты. Карты можно соединять снова без затрат. Только помощь жителю расходует копию. Открытие навсегда останется в альбоме.</p><p>Восстанавливайте город, чтобы собрать все пять багровых карт. Играть можно одному.</p>':''}
 ${btn('reduce',s.reduce?'Вернуть анимацию':'Уменьшить движение','sub')}
 ${replay?btn('leave','Вернуться к сохранению','sub'):s.stage===6?btn('replay','Повторить начало без потери прогресса','sub'):''}
 ${!replay?'<hr><h3>Сохранение на устройстве</h3><p>Скачайте файл перед переходом на другой телефон или браузер.</p><div class="actions">'+btn('export','Скачать','sub')+'<label class="sub file">Загрузить<input type="file" id="import" accept=".json,application/json"></label></div>':''}
 <p>Иллюстрации из «Пепельного архива». Шрифты <a href="display-OFL.txt">Cormorant Garamond</a> и <a href="body-OFL.txt">Golos Text</a>.</p>`)
}
function wrongPair(a,b){
 picked=null;play('bad')
 const p=nextPuzzle()
 if(p){
 const id=mix[key(a,b)]
 wrong=(id?'Получилась бы карта «'+names(id)+'». ':'Эти карты не соединяются. ')+'Попробуйте другую пару.'
 }else wrong='Попробуйте другую пару. Все карты на месте.'
 render()
}
function nextHint(id){
 if(s.stage<6)return tales[id]
 const job=task(s)
 if(tab==='table'&&job){
 if(job[0]===id)return 'Карта готова. '+(complete(s,4)?'Пора ответить на письмо.':'Примените её в городе. В альбоме она сохранится.')
 const next=nextPuzzle()
 if(next)return 'Следующая карта — «'+names(next.id)+'». '+(next.id!==job[0]?'Она поможет создать карту «'+names(job[0])+'».':'Теперь вы можете завершить дело.')
 }
 return s.goal?'Продолжайте путь к карте «'+names(s.goal)+'».':'Карта добавлена в альбом. Её можно использовать в других сочетаниях.'
}
function creation(r){
 const {id,first}=r,job=task(s)
 if(s.stage===5)return reward(id,'Вы создали',tales[id],'close','Соединить оттиски')
 if(s.stage<5)return reward(id,'Вы создали',tales[id],'close',['','Остудить лаву','Выплавить металл','Слепить тело','Оживить Голема'][s.stage])
 if(tab==='table'&&job&&id===job[0])return reward(id,'Вы создали',nextHint(id),'use',job[3])
 if(tab==='free'&&!s.goal&&returnDuo){
  const back=returnDuo;returnDuo=false
  return reward(id,'Карта готова','Копия уже в запасе. Можно вернуться к другу.',back?'tab:duo':'close','К другу')
 }
 if(first&&tab==='table'&&nextPuzzle()&&nextPuzzle().id===r.detour)return reward(id,'Тайное открытие','Карта уже в альбоме. Для города всё ещё нужна карта «'+names(nextPuzzle().id)+'».','close','Вернуться к заданию')
 if(first||tab==='table')reward(id,'Вы создали',nextHint(id),'close',tab==='table'?'Продолжить':'Забрать')
 else{play('rank');toast('В запасе · '+names(id)+' ×'+count(s,id))}
}
let returnDuo=false
async function join(index){
 if(s.stage!==5||busy)return
 if(picked===null||picked===index){picked=picked===index?null:index;render();play('tap');return}
 busy=true;play('craft')
 const duo=document.querySelectorAll('.pair .card')
 if(!minimal()){
  const distance=(duo[1].getBoundingClientRect().left-duo[0].getBoundingClientRect().left)/2
  duo.forEach((e,i)=>e.animate([{transform:'translateX(0)'},{transform:'translateX('+(i?-distance:distance)+'px) scale(.95)',filter:'brightness(2.6)'}],{duration:510,easing:'ease-in',fill:'forwards'}))
  await pause(510)
 }
 picked=null;busy=false
 const result=lift(s)
 if(!result)return
 if(replay){returnStory();play('rank');return panel('Ворота открыты','<p>Голем поднял решётку. Вы вернулись к своему сохранению.</p>'+btn('close','Продолжить','primary'),'small')}
 aftermath(result)
}
function storyEvent(a,v){
 if(a==='join')join(v)
 else if(a==='replay')restartStory()
 else if(a==='leave')returnStory()
 else if(a==='branch'&&openSites(s).includes(+v)){s.district=+v;save();go('table')}
 else if(a==='city')panorama()
 else if(a==='hint'){explicit=true;wrong='';picked=null;render()}
 else if(a==='use'){
  const r=useCard(s);if(r){picked=null;explicit=false;wrong='';aftermath(r)}
 }
 else if(a==='recipes')recipes()
 else if(a==='challenge')challenge()
 else if(a==='trial')trialPick(v)
 else if(a==='trialHint'&&trial){trial.hint=true;trial.first=null;playTrial()}
 else return false
 return true
}
function burst(){
 if(minimal())return
 const target=modal.querySelector('.display')
 for(let i=0;i<38;i++){
 const e=document.createElement('i'),a=i*2.4,r=110+Math.random()*190
 e.className='spark';target.append(e)
 e.animate([{opacity:0,transform:'scale(0)'},{opacity:1,offset:.12},{opacity:0,transform:'translate('+Math.sin(a)*r+'px,'+Math.cos(a)*r+'px) scale(.25)'}],{duration:900+Math.random()*700,delay:Math.random()*300,fill:'both'}).onfinish=()=>e.remove()
 }
}
function reward(id,label,txt='',action='close',caption='В альбом'){
 play('new')
 pop(`<div class="celebrate">${nTitle(label)}<h2 id="modalName">${names(id)}</h2>${card(id,'gleam','display')}<p>${txt}</p>${btn(action,caption,'primary')}</div>`,'reveal')
 burst()
}
const pause=t=>new Promise(r=>setTimeout(r,t))
async function combine(a,b){
 if(busy)return
 const id=mix[key(a,b)],els=[a,b].map(x=>document.querySelector('.pair [data-id="'+x+'"],.slots [data-id="'+x+'"]')||document.querySelector('[data-id="'+x+'"]'))
 if(conflict||broken){warn();return}
 const puzzleNow=s.stage===6?nextPuzzle():null
 const sideRecipe=puzzleNow&&id!==puzzleNow.id
 if(s.stage===6&&(!id||sideRecipe&&(!complete(s,1)||s.ranks[id])))return wrongPair(a,b)
 if(!id||s.stage<5&&id!==path[s.stage]||s.stage<6&&!enough(s,[a,b])){
 play('bad');picked=null;render()
 return toast('Эти карты не соединяются. Запас сохранён.')
 }
 busy=true
 const r=s.stage===6?imprint(s,a,b):craft(s,a,b);picked=null;explicit=false;wrong=''
 if(!r){busy=false;return}
 if(sideRecipe)r.detour=puzzleNow.id
 note.classList.remove('visible')
 save();play('craft')
 const quick=!r.first&&s.stage===6
 try{
 if(!minimal()&&els.every(Boolean)){
 const boxes=els.map(e=>e.getBoundingClientRect())
 const dest=document.querySelector('.hand,.handgrid,.pair').getBoundingClientRect()
 const x=dest.x+dest.width/2,y=dest.height>innerHeight*.75?innerHeight/2:dest.y+dest.height/2
 const ms=quick?290:690
 els.forEach((el,i)=>{
 const box=boxes[i],clone=el.cloneNode(true)
 clone.className+=' flying'
 clone.style.cssText+=';left:'+box.left+'px;top:'+box.top+'px;width:'+box.width+'px;height:'+box.height+'px'
 document.body.append(clone);el.style.visibility='hidden'
 let translate='translate('+(x-box.x-box.width/2)+'px,'+(y-box.y-box.height/2)+'px)'
 clone.animate([{transform:'scale(1)'},{transform:'translateY(-13px) rotate('+(i?7:-7)+'deg) scale(1.05)',offset:.28},{transform:translate+' rotate('+(i?16:-16)+'deg) scale(.83)',filter:'brightness(2)',offset:.82},{transform:translate+' scale(.05)',filter:'brightness(7)',opacity:0}],{duration:ms,easing:'cubic-bezier(.42,0,.7,1)',fill:'forwards'})
 })
 await pause(ms*.72)
 const flash=document.createElement('div')
 flash.className='flash';flash.style.cssText='left:'+x+'px;top:'+y+'px';document.body.append(flash)
 setTimeout(()=>flash.remove(),850);await pause(ms*.28)
 }
 }finally{
 document.querySelectorAll('.flying').forEach(x=>x.remove());busy=false;render();scrollTo(0,0)
 }
 creation(r);warn()
}
function pick(id){
 if(picked&&picked!==id)return combine(picked,id)
 picked=picked?null:id;wrong='';play('tap');render()
 if(tab==='free'&&!s.goal)scrollTo(0,0)
}
let imported
function safeImport(raw){
 if(raw.length>2000000)throw Error()
 const a=JSON.parse(raw)
 if(!Lab.valid(a)||a.pending.some(x=>typeof x.code!=='string')||a.goal!=null&&typeof a.goal!=='string'||a.equipped!=null&&typeof a.equipped!=='string'||typeof a.id!=='string'||!Number.isSafeInteger(a.rev)||a.pending.length>24||a.crimson.some(i=>!ids.includes(i)||!book[i])||a.seals.some(i=>!Number.isInteger(i)||!altars[i]))throw Error()
 if(a.goal&&!ids.includes(a.goal)||a.equipped&&!book[a.equipped]||a.equipped&&!ids.includes(a.equipped)||!a.ranks.earth||a.stage>0&&!a.ranks.water||a.stage===6&&!a.ranks.air||a.stage===5&&count(a,'golem')<2||a.stage<5&&!enough(a,book[path[a.stage]].pair))throw Error()
 a.pending=a.pending.map(x=>{const d=Lab.decode(x.code);if(!d||d.from!==a.id||d.type==='A')throw Error();return d})
 for(const h of a.history)if(!ids.includes(h.id)||typeof h.from!=='string'||!/^[0-9A-Z]{5}$/.test(h.from)||typeof h.reply!=='string'||!Lab.decode(h.reply))throw Error()
 return Lab.migrate(a)
}
async function act(action,el){
 if(busy)return
 const [a,v]=action.split(':')
 if(conflict&&a!=='close'){warn();return}
 if(broken&&!['help','close','export','restore'].includes(a)){warn();return}
 if(storyEvent(a,v))return
 if(a==='pick')return pick(v)
 if(a==='close')return modal.close()
 if(a==='help')return help()
 if(a==='tab')return go(v)
 if(a==='look')return detail(v)
 if(a==='flip'){modal.querySelector('.turn').classList.toggle('back');play('tap');return}
 if(a==='gleam'){burst();play('tap');return}
 if(a==='goal'){returnDuo=tab==='duo';return guide(v)}
 if(a==='goals')return recipes()
 if(a==='cancelgoal'){returnDuo=false;s.goal=null;save();return go('free')}
 if(a==='sound'){s.sound=!s.sound;save();play('tap');render();return}
 if(a==='reduce'){s.reduce=!s.reduce;save();render();return help()}
 if(a==='upgrade'&&Lab.upgrade(s,v)){
 save();render();play('rank');return reward(v,'Карта усилена',book[v]?'Каждый раз вы получите не меньше '+s.ranks[v]+' копий.':'Эта стихия ускоряет обучение при создании карт.','close','Готово')
 }
 if(a==='equip'){s.equipped=s.equipped===v?null:v;save();render();return detail(v)}
 if(a==='foil'){s.foil[v]=!s.foil[v];save();render();return detail(v)}

 if(a==='mode'){duoMode=v;render();return}
 if(a==='role'){role=+v;render();return}
 if(a==='copy'){try{await navigator.clipboard.writeText(v);toast('Код скопирован')}catch{toast('Выделите код и скопируйте вручную.')}return}
 if(a==='preview')return panel('Багровая карта','<div class="detail">'+card(v,'gleam','display crimson')+'<p>Багровый вариант карты «'+names(v)+'». Получите её за ритуал или за помощь городу. Переключать вид можно в альбоме.</p></div>','small')
 if(a==='offer')return offer()
 if(a==='check')return checkCode()
 if(a==='send'){
 const code=Lab.send(s,...draft)
 if(!code)return toast('Не удалось создать код. Проверьте запас и открытые предложения.')
 save();render();return panel('Передайте код','<p>Отправьте этот код мастеру '+peer+'. Он также сохранён в разделе «Ваши коды».</p>'+ticket(code)+btn('close','Готово','primary'),'small')
 }
 if(a==='accept'){
 const result=Lab.accept(s,received)
 if(!result)return toast('Проверьте код и запас карт.')
 save();render()
 if(result.reply)return panel('Обмен принят','<p>Вы получили «'+names(result.id)+'». Передайте этот код другу, чтобы он получил свою карту.</p>'+ticket(result.reply)+btn('close','Готово','primary'),'small')
 return reward(result.id,result.red?'Ритуал завершён':'Обмен завершён',result.red?'Багровая карта теперь в альбоме.':'Получена одна копия.','close','Забрать')
 }
 if(a==='export'){
 const file=document.createElement('a');file.href=URL.createObjectURL(new Blob([broken?localStorage.getItem(k):JSON.stringify(s)],{type:'application/json'}));file.download='archive-'+s.id+'.json';file.click();setTimeout(()=>URL.revokeObjectURL(file.href),5000);return
 }
 if(a==='restore'){
 try{imported.rev=s.rev+1;localStorage.setItem(k,JSON.stringify(imported));s=imported;temporary=false;broken=false;go('table');toast('Прогресс восстановлен')}catch{toast('Не удалось записать файл. Текущий прогресс сохранён.')}
 }
}
document.addEventListener('change',async e=>{
 const t=e.target
 if(t.id==='sort'){filter=t.value;$('#albumGrid').innerHTML=albumGrid()}
 if(t.id==='ritual'){ritual=+t.value;render()}
 if(t.id==='import'&&t.files[0]){
 try{imported=safeImport(await t.files[0].text());panel('Заменить прогресс?','<p>Мастер '+imported.id+' · '+Object.keys(imported.ranks).length+' карт. Текущий прогресс будет заменён. Импортируйте только собственные сохранения.</p>'+btn('restore','Восстановить из файла','primary'),'small')}
 catch{t.value='';panel('Файл не подошёл','<p>Проверьте файл сохранения Мастерской. Ваш текущий прогресс не изменён.</p>','small')}
 }
})
document.addEventListener('input',e=>{
 if(e.target.id==='find'){search=e.target.value;$('#albumGrid').innerHTML=albumGrid()}
 if(e.target.id==='peer')peer=e.target.value.toUpperCase().replace(/[^0-9A-Z]/g,'').slice(0,5)
})
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}})
let suppressUntil=0
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-a]')
 if(!b||e.detail&&performance.now()<suppressUntil)return
 act(b.dataset.a,b)
})
document.addEventListener('pointerdown',e=>{
 const card=e.target.closest('.card')
 if(!card||busy||!e.isPrimary||e.button!==0||!card.dataset.a.match(/^(pick|join):/)||modal.open)return
 const r=card.getBoundingClientRect()
 drag={card,x:e.clientX,y:e.clientY,w:r.width,h:r.height,p:e.pointerId}
})
function resetDrag(){if(!drag)return;drag.clone?.remove();drag.card.classList.remove('moving');drag=null}
document.addEventListener('pointercancel',resetDrag)
addEventListener('blur',resetDrag)
let tilted
document.addEventListener('pointermove',e=>{
 if(!e.isPrimary)return
 if(drag&&e.pointerId===drag.p){
 if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<9&&!drag.clone)return
 if(!drag.clone){
 drag.clone=drag.card.cloneNode(true);drag.clone.className+=' flying held'
 drag.clone.style.cssText+=';width:'+drag.w+'px;height:'+drag.h+'px'
 document.body.append(drag.clone);drag.card.classList.add('moving')
 }
 drag.clone.style.left=e.clientX-drag.w/2+'px';drag.clone.style.top=e.clientY-drag.h/2+'px'
 return
 }
 const el=e.target.closest('.card')
 if(tilted&&tilted!==el){tilted.style.removeProperty('--rx');tilted.style.removeProperty('--ry');tilted.style.removeProperty('--glow');tilted=null}
 if(!el||minimal()||el.classList.contains('unknown'))return
 tilted=el
 const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
 el.style.setProperty('--rx',(0.5-y)*21+'deg');el.style.setProperty('--ry',(x-.5)*25+'deg');el.style.setProperty('--glow',x*125+'%')
})
document.addEventListener('pointerup',e=>{
 if(!drag||drag.p!==e.pointerId)return
 const a=drag.card.dataset.id,moved=drag.clone,source=drag.card
 resetDrag();if(!moved)return
 suppressUntil=performance.now()+350
 if(s.stage===5){const dest=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-a^="join:"]');if(dest&&dest!==source){picked=source.dataset.a.split(':')[1];join(dest.dataset.a.split(':')[1])}return}
 const other=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-a^="pick:"]')?.dataset.id
 if(other&&other!==a)combine(a,other)

})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open&&!busy){picked=null;render()}})
migrate(s);render();warn()
if(s.welcome&&!broken){s.welcome=false;save();introReturn()}
