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
  if(Lab.valid(data))return data
  broken=true
 }catch(e){if(e.name==='SyntaxError')broken=true;else temporary=true}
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
 <span class="rune">${unknown?'✧':ico('star',18)}</span><span class="name ${name.length>9?'long':''}">${name}</span>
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
const navNames={table:'Алхимия',album:'Альбом',mastery:'Мастерство',duo:'Вдвоём'}
function render(){
 document.body.classList.toggle('still',minimal())
 const intro=s.stage<6&&tab==='table'
 const nav=s.stage===0?'':`<nav>${Object.keys(navNames).slice(0,s.stage<6?2:4).map(t=>btn('tab:'+t,ico(t)+navNames[t],tab===t?'current':'',tab===t?'aria-current="page"':'')).join('')}</nav>`
 page.className=(intro?'opening ':'')+(s.stage?'withnav':'')
 page.innerHTML=`<header><div class="brand">${ico('logo',40)}<span>Пепельный архив</span></div>${nav}<div class="tools">${iconBtn('sound',s.sound?'Выключить звук':'Включить звук',s.sound?'sound':'mute')}${iconBtn('help','Помощь и сохранения','help')}</div></header>
 <main class="${tab}">${({table:tableView,album:albumView,mastery:masterView,duo:duoView})[tab]()}</main>`
}
const lessons=[
 ['Первая искра','Соедините две стихии','Перетащите одну карту на другую или нажмите на обе.'],
 ['Новая стихия','Остудите Лаву','Теперь у вас есть Вода. Стихии бесконечны, а копия Лавы уйдёт на создание Камня.'],
 ['Путь к Голему · 1 из 3','Выплавьте Металл','Огонь раскроет силу Камня. Его рисунок останется в альбоме.'],
 ['Путь к Голему · 2 из 3','Замесите Глину','Металл уже в запасе. Соедините Землю и Воду для тела Голема.'],
 ['Путь к Голему · 3 из 3','Пробудите Голема','Соберите первую редкую карту. За этот опыт вы получите сразу две копии.'],
 ['Первое улучшение','Усильте Голема','Нажмите на карту. Две копии можно превратить в постоянный ранг II.']
]
function tableView(){
 if(s.stage<6){
 const [label,title,hint]=lessons[s.stage],pair=book[path[s.stage]]?.pair
 const draw=i=>card(pair[i],'pick:'+pair[i],'hero '+(picked===pair[i]?'picked':''))
 return `<section class="lesson">${ring()}<div class="head">${nTitle(label)}<h1>${title}</h1></div>
 <div class="pair">${pair?draw(0)+'<div class="plus"><span>+</span></div>'+draw(1):card('golem','look:golem','hero single',true)}</div>
 <div class="coach"><span>${ico('hand',23)}</span><p>${picked?'Теперь выберите вторую карту.':hint}</p></div></section>`
 }
 let goal=s.goal,steps=plan(s,goal),next=steps[0],pair=next?book[next].pair:[]
 const options=ids.filter(i=>count(s,i)>0)
 const usable=id=>picked&&!!mix[key(picked,id)]
 options.sort((a,b)=>Number(usable(b))-Number(usable(a))||Number(pair.includes(b))-Number(pair.includes(a))||Number(!s.made[a])-Number(!s.made[b]))
 return `<section class="bench">${ring()}<div class="head">${nTitle(goal?'Цель · '+names(goal)+' · осталось '+steps.length:'Мастерская')}
 <h1>${next?pair.map(names).join(' + '):picked?'Выберите пару':'Соедините карты'}</h1>
 <p>${next?'Следующий результат — '+names(next)+'. '+btn('cancelgoal','Снять цель','link'):picked?'Подсвечены подходящие карты. Повторное нажатие отменит выбор.':'Выберите две карты из запаса или наметьте цель в альбоме.'}</p></div>
 <div class="slots">${[0,1].map(i=>{
 const id=i===0?picked:null,ghost=pair.filter(x=>x!==picked)[i-(picked?1:0)]
 return i===0&&id?card(id,'pick:'+id,'slotcard picked'):ghost&&count(s,ghost)?card(ghost,'pick:'+ghost,'slotcard wanted'):`<div class="empty">${ico('star',34)}${i?'Вторая карта':'Первая карта'}</div>`
 }).join('<div class="plus"><span>+</span></div>')}</div></section>
 <div class="bar"><h2>Запас <small>${options.length}</small></h2>${btn('goals','Выбрать рецепт','sub')}</div>
 <div class="grid">${options.map(id=>card(id,'pick:'+id,(picked===id?'picked ':usable(id)||!picked&&pair.includes(id)?'suggest ':picked?'dim ':'')+'mini',true)).join('')}</div>`
}
function albumView(){
 return `<div class="head">${nTitle('Открыто '+Object.keys(s.ranks).length+' из '+ids.length)}<h1>Альбом</h1><p>Ценность коллекции · ${score(s)} ✦</p></div>
 <div class="filters"><input id="find" placeholder="Найти карту" aria-label="Найти карту" maxlength="40"><select id="sort" aria-label="Фильтр"><option value="all">Все карты</option><option value="own">Открытые</option><option value="new">Новые рецепты</option><option value="up">Можно улучшить</option><option value="red">Багровые</option></select></div>
 <div id="albumGrid" class="grid">${albumGrid()}</div>`
}
function albumGrid(){
 const list=ids.filter(id=>{
 const known=!!s.ranks[id]
 return (!search||names(id).toLowerCase().includes(search.toLowerCase()))&&({all:true,own:known,new:!known,up:!!rankCost(s,id)&&count(s,material(id))>=rankCost(s,id),red:s.crimson.includes(id)})[filter]
 }).sort((a,b)=>Lab.power(s,b)-Lab.power(s,a)||depth(a)-depth(b))
 return list.map(id=>card(id,'look:'+id,'mini',!!s.ranks[id],!s.ranks[id])).join('')||'<p class="none">По этому фильтру карт нет.</p>'
}
function confirmHelp(id,title,txt){
 if(s.seen[id])return
 s.seen[id]=true;save()
 panel(title,`<p>${txt}</p>${btn('close','Понятно','primary')}`,'small')
}
function go(t){
 note.classList.remove('visible')
 modal.close();tab=t;picked=null;search='';filter='all';render();scrollTo(0,0)
 if(t==='album')confirmHelp('album','Ваш альбом','Открытые карты останутся здесь навсегда. Нажмите на карту, чтобы рассмотреть её и перевернуть. Число в углу показывает запас копий.')
 if(t==='mastery')confirmHelp('skill','Четыре школы','У каждой карты своя школа. Каждое создание даёт ей опыт. Чем выше ступень, тем чаще получаете вторую копию. Соберите четыре печати, чтобы восстановить Архив.')
 if(t==='duo')confirmHelp('friends','Два мастера','Откройте игру на двух устройствах и пройдите обучение. Каждый собирает свою половину ритуала. Для связи нужно обменяться короткими кодами. Работает и за одним столом, и на расстоянии.')
}
function guide(id){
 if(s.stage<6)return go('table')
 s.goal=id;save();go('table')
}
function recipes(){
 const list=Object.keys(book).sort((a,b)=>Number(!!s.ranks[a])-Number(!!s.ranks[b])||plan(s,a).length-plan(s,b).length)
 panel('Путеводитель','<p>Выберите цель. Стол проведёт по всей цепочке с учётом запаса.</p><div class="rows">'+list.map(id=>btn('goal:'+id,`<b>${names(id)}${s.ranks[id]?'':' ✧'}</b><small>${book[id].pair.map(names).join(' + ')}</small><em>×${plan(s,id).length}</em>`,'row')).join('')+'</div>')
}
function detail(id,back=false){
 viewCard=id
 const r=s.ranks[id],c=book[id],cost=rankCost(s,id),qty=count(s,id),level=depth(id)
 if(!r){
 panel(c?names(id):'Стихия',c?`<p>${schools[c.school]} · ${plan(s,id).length} соединений до цели</p><h3>${c.pair.map(names).join(' + ')}</h3>${s.stage===6?btn('goal:'+id,'Собрать по шагам','primary'):'<p>Завершите первое улучшение, чтобы открыть путеводитель.</p>'}`:'<p>Эта стихия откроется в ходе обучения.</p>','small');return
 }
 const info=c?yieldFor(s,id):null
 const text=c?`<strong>${names(id)}</strong><span>${c.pair.map(names).join(' + ')}</span><span>${schools[c.school]} · +${info.xp} опыта</span><span>Бонусная копия каждые ${info.period} созд.</span>`:`<strong>${names(id)}</strong><span>Стихия</span><span>Не расходуется при создании карт.</span>`
 const spend=material(id),held=count(s,spend)
 const upgrade=cost&&(s.stage===6||id==='golem')?`<p>Ранг ${rank[r+1]} · +${(level+1)*(2*r+1)} ✦ и +1 опыта ${c?'при создании этой карты':'в рецептах с этой стихией'}.<br>Цена · ${names(spend)} ×${cost}</p>${held>=cost?btn('upgrade:'+id,'Повысить ранг','primary'):btn('goal:'+spend,'Создать ещё · нужно '+(cost-held),'primary')}`:''
 panel(names(id),`<div class="detail"><div class="turn ${back?'back':''}">${card(id,'flip','display')}<button class="reverse" data-a="flip" aria-label="Лицевая сторона">${ico('logo',57)}${text}</button></div>
 ${btn('flip',ico('flip',17)+' Перевернуть','link flip')}
 <div class="meta">${c?schools[c.school]+' · Ранг '+rank[r]+' · '+qty+' коп.':'Стихия · '+rank[r]+' · ∞'} · ${Lab.power(s,id)} ✦</div>
 ${upgrade}
 ${c&&s.stage===6?`<div class="actions">${r>1?btn('equip:'+id,s.equipped===id?'Снять талисман':'Носить как талисман','sub'):''}${btn('goal:'+id,'Создать копию','sub')}${s.crimson.includes(id)?btn('foil:'+id,s.foil[id]?'Обычный вид':'Багровый вид','sub'):''}</div>${r>1?'<p>Талисман сокращает интервал бонуса всей школы на '+(r-1)+'. Активен один талисман.</p>':''}`:''}</div>`,'details')
}
function masterView(){
 const win=s.seals.length===4
 return `<div class="head">${nTitle('Печати · '+s.seals.length+' из 4')}<h1>${win?'Архив пробуждён':'Четыре школы'}</h1>
 <p>${win?'Все четыре печати горят. Ваша следующая цель — полная коллекция.':'Принесите карты к четырём алтарям, чтобы пробудить Архив.'}</p>
 <p>Талисман · ${s.equipped?names(s.equipped)+' '+rank[s.ranks[s.equipped]]:'не выбран'}</p></div>
 <div class="schools">${schools.map((school,i)=>{
 const level=tier(s,i),xp=s.xp[i],to=levelXP[level],from=levelXP[level-1],seal=s.seals.includes(i),[altar,items]=altars[i]
 return `<article><div class="bar"><h2>${ico(['fire','water','earth','air'][i])} ${school}</h2><strong>T${level}</strong></div>
 <progress max="${to?to-from:1}" value="${to?xp-from:1}"></progress><p>${xp}${to?' / '+to:''} опыта · ${to?'На T'+(level+1)+' бонус на один ход чаще (предел — раз в два хода).':'Мастер · +1 копия при каждом создании.'}</p>
 ${btn('school:'+i,'Рецепты школы','link')}<hr><h3>${altar} ${seal?'✦':''}</h3>
 ${seal?'<p>Печать зажжена · +25 опыта</p>':needs(items)+btn('seal:'+i,'Вложить карты · +25 опыта','sub',enough(s,items)?'':'disabled')}</article>`
 }).join('')}</div>`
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
 <div class="prize">${card(prize,'preview:'+prize,'crimson')}<div><h2>${names(prize)}</h2><p>Багровый вариант · +25 ✦</p><p>${finished?'Уже в альбоме.':'Доступен только за этот ритуал.'}</p></div></div>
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
function help(){
 panel('Мастерская',`<p>Соедините две карты перетаскиванием или нажатием. Если рецепт не найден, карты остаются у вас.</p>
 ${s.stage?'<p>Стихии бесконечны. Остальные карты расходуются по одной копии. В альбоме рисунки и ранги сохраняются. Нажмите на карту и переверните её, чтобы увидеть рецепт.</p>':''}
 ${s.stage===6?'<p>Укажите цель в альбоме или выберите рецепт на столе. Нажимайте на подсвеченные карты, чтобы пройти цепочку. Повторные соединения дают запас для улучшений.</p><p>На рангах II–IV карту можно носить как талисман. Её школа чаще даёт бонусные копии. Сила талисмана равна рангу минус один. Ценность карты равна квадрату ранга, умноженному на число уровней в цепочке.</p><p>Выполните четыре задания в мастерстве. Багровые варианты открываются только в совместных ритуалах.</p>':''}
 ${btn('reduce',s.reduce?'Вернуть анимацию':'Уменьшить движение','sub')}
 <hr><h3>Сохранение на устройстве</h3><p>Номер мастера · ${s.id}. Для переноса прогресса скачайте файл. В новой игре используйте загрузку файла.</p>
 <div class="actions">${btn('export','Скачать','sub')}<label class="sub file">Загрузить<input type="file" id="import" accept=".json,application/json"></label></div>
 <p>Иллюстрации из «Пепельного архива». Шрифты <a href="display-OFL.txt">Cormorant Garamond</a> и <a href="body-OFL.txt">Golos Text</a>.</p>`)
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
 if(!id||s.stage<5&&id!==path[s.stage]||!enough(s,[a,b])){
 play('bad');picked=null;render()
 return toast('Эти карты не соединяются. Запас сохранён.')
 }
 busy=true
 const r=craft(s,a,b);picked=null
 if(!r){busy=false;return}
 note.classList.remove('visible')
 save();play('craft')
 const quick=!r.first&&s.stage===6
 try{
 if(!minimal()&&els.every(Boolean)){
 const boxes=els.map(e=>e.getBoundingClientRect())
 const dest=document.querySelector('.slots,.pair').getBoundingClientRect()
 const x=dest.x+dest.width/2,y=dest.bottom<50?innerHeight/2:dest.y+dest.height/2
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
 if(r.first||s.stage<6){
 const hint=['','Ваша первая карта навсегда в альбоме. Вы открыли новую стихию — Воду.','Камень хранит металл. Из него вы создадите Голема.','Первая часть Голема готова. Теперь нужна Глина.','Обе части готовы. Время их соединить.','Первая редкая карта. Обе копии уже в вашем запасе.'][s.stage]
 reward(id,'Вы создали',hint||schools[book[id].school]+' · +'+r.xp+' опыта'+(r.promoted?' · Новая ступень!':'')+(r.qty>1?' · ×'+r.qty:''),s.stage===5?'look:golem':'close',s.stage===5?'Улучшить Голема':s.stage===1?'Забрать карту':'Продолжить')
 }else{toast(names(id)+' ×'+r.qty+'  ·  '+schools[book[id].school]+' +'+r.xp+(r.promoted?'  ·  T'+tier(s,book[id].school):''));play('rank')}
 warn()
}
function pick(id){
 if(picked&&picked!==id)return combine(picked,id)
 picked=picked?null:id;play('tap');render()
 if(s.stage===6)scrollTo(0,0)
}
let imported
function safeImport(raw){
 if(raw.length>2000000)throw Error()
 const a=JSON.parse(raw)
 if(!Lab.valid(a)||a.pending.some(x=>typeof x.code!=='string')||a.goal!=null&&typeof a.goal!=='string'||a.equipped!=null&&typeof a.equipped!=='string'||typeof a.id!=='string'||!Number.isSafeInteger(a.rev)||a.pending.length>24||a.crimson.some(i=>!ids.includes(i)||!book[i])||a.seals.some(i=>!Number.isInteger(i)||!altars[i]))throw Error()
 if(a.goal&&!ids.includes(a.goal)||a.equipped&&!book[a.equipped]||a.equipped&&!ids.includes(a.equipped)||!a.ranks.earth||a.stage>0&&!a.ranks.water||a.stage===6&&!a.ranks.air||a.stage===5&&count(a,'golem')<2||a.stage<5&&!enough(a,book[path[a.stage]].pair))throw Error()
 a.pending=a.pending.map(x=>{const d=Lab.decode(x.code);if(!d||d.from!==a.id||d.type==='A')throw Error();return d})
 for(const h of a.history)if(!ids.includes(h.id)||typeof h.from!=='string'||!/^[0-9A-Z]{5}$/.test(h.from)||typeof h.reply!=='string'||!Lab.decode(h.reply))throw Error()
 return a
}
async function act(action,el){
 if(busy)return
 const [a,v]=action.split(':')
 if(conflict&&a!=='close'){warn();return}
 if(broken&&!['help','close','export','restore'].includes(a)){warn();return}
 if(a==='pick')return pick(v)
 if(a==='close')return modal.close()
 if(a==='help')return help()
 if(a==='tab')return go(v)
 if(a==='look')return detail(v)
 if(a==='flip'){modal.querySelector('.turn').classList.toggle('back');play('tap');return}
 if(a==='gleam'){burst();play('tap');return}
 if(a==='goal')return guide(v)
 if(a==='goals')return recipes()
 if(a==='cancelgoal'){s.goal=null;save();return go('table')}
 if(a==='sound'){s.sound=!s.sound;save();play('tap');render();return}
 if(a==='reduce'){s.reduce=!s.reduce;save();render();return help()}
 if(a==='upgrade'){
 const first=s.stage===5
 if(Lab.upgrade(s,v)){
 save();render();play('rank')
 reward(v,'Ранг '+rank[s.ranks[v]],first?'Голем теперь ваш талисман. Он ускоряет бонус Кузни. На столе появился Воздух. Выберите следующий рецепт.':'Усиление сохранено в альбоме.',first?'goals':'close',first?'Выбрать рецепт':'Готово')
 }return
 }
 if(a==='equip'){s.equipped=s.equipped===v?null:v;save();render();return detail(v)}
 if(a==='foil'){s.foil[v]=!s.foil[v];save();render();return detail(v)}
 if(a==='school'){
 const list=Object.keys(book).filter(id=>book[id].school===+v)
 return panel(schools[v],'<p>Выберите карту для создания. Более длинные цепочки и высокие ранги дают больше опыта.</p>'+list.map(id=>btn('goal:'+id,'<b>'+names(id)+'</b><small>+'+yieldFor(s,id).xp+' опыта</small><em>×'+plan(s,id).length+'</em>','row')).join(''))
 }
 if(a==='seal'&&Lab.seal(s,+v)){
 save();render();play('rank')
 return panel(s.seals.length===4?'Архив пробуждён':'Печать зажжена',nTitle(altars[v][0])+'<p>'+(s.seals.length===4?'Четыре очага снова горят. В альбоме '+Object.keys(s.ranks).length+' карт. Собирайте недостающие варианты и продолжайте путь к Т8.':'Школа получила 25 опыта. Печатей собрано '+s.seals.length+' из 4.')+'</p>'+btn('close','Продолжить','primary'),'small')
 }
 if(a==='mode'){duoMode=v;render();return}
 if(a==='role'){role=+v;render();return}
 if(a==='copy'){try{await navigator.clipboard.writeText(v);toast('Код скопирован')}catch{toast('Выделите код и скопируйте вручную.')}return}
 if(a==='preview')return panel('Багровая карта','<div class="detail">'+card(v,'gleam','display crimson')+'<p>Багровый вариант карты «'+names(v)+'» за ритуал. Переключать вид можно в альбоме.</p></div>','small')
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
 if(!card||busy||!e.isPrimary||e.button!==0||!card.dataset.a.startsWith('pick:')||modal.open)return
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
 const a=drag.card.dataset.id,moved=drag.clone
 resetDrag();if(!moved)return
 suppressUntil=performance.now()+350
 const other=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-a^="pick:"]')?.dataset.id
 if(other&&other!==a)combine(a,other)
 else if(!other&&document.elementFromPoint(e.clientX,e.clientY)?.closest('.slots'))pick(a)
})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open&&!busy){picked=null;render()}})
render();warn()
