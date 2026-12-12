(()=>{
'use strict'
const G=window.Archive
const {names,cards,C,forces,groups,recipe,sites,formulas,relics}=G
const $=s=>document.querySelector(s), main=$('main'), dialog=$('dialog')
const key='ashen-archive.keeper.v2'
let s=G.fresh(), saved=null, sound=false, locked=false, damaged=false
let view='path',hand=[],bowl=[],filter='',target=null,revealed=false,query='',timer,pending
const warn=text=>$('#warning').textContent=text
try{
  saved=localStorage.getItem(key)
  if(saved!==null){
    try{s=G.restore(saved)}catch{damaged=true;throw Error()}
  }
  sound=localStorage.getItem(key+'.sound')==='1'
}catch{
  locked=true
  warn(damaged?'Повреждённое сохранение оставлено без изменений. Открой настройки для восстановления предыдущего хода.':'Сохранение недоступно. Игра идёт в памяти. Исходные данные сохранены без изменений. Экспорт доступен в настройках.')
}
function save(){
  if(locked)return
  try{
    if(localStorage.getItem(key)!==saved){
      locked=true
      warn('Другая вкладка изменила игру. Автосохранение остановлено. Экспортируй этот путь или обнови страницу.')
      return
    }
    const next=JSON.stringify(s)
    if(damaged)localStorage.setItem(key+'.damaged',saved)
    else if(saved)localStorage.setItem(key+'.backup',saved)
    localStorage.setItem(key,next)
    saved=next
    if(damaged){damaged=false;warn('')}
  }catch{locked=true;warn('Запись недоступна. Экспортируй игру в настройках до закрытия страницы.')}
}
function play(name){
  if(!sound)return
  const a=new Audio('assets/audio/'+name+'.wav')
  a.volume=.36
  a.play().catch(()=>{})
}
function toast(text){
  $('#toast').textContent=text
  clearTimeout(timer)
  timer=setTimeout(()=>$('#toast').textContent='',2900)
}
const icons={
  flame:'M12 2C14 9 3 10 5 17Q6 21 12 22Q22 21 19 12L17 8L15 12Q16 6 12 2ZM12 13Q7 19 12 22Q17 19 12 13Z',
  rock:'M12 2L22 10L18 20H6L2 10Z M2 10H22M8 10L12 2L16 10L12 20Z',
  eye:'M1 12Q12 -2 23 12Q12 26 1 12ZM16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12Z',
  path:'M2 5L9 2L15 5L22 2V19L15 22L9 19L2 22ZM9 2V19M15 5V22',
  lab:'M8 2H16M10 2V9L3 20Q3 22 5 22H19Q21 22 21 20L14 9V2M7 14Q10 12 13 14T18 14M12 17V18',
  book:'M2 4Q7 2 12 6Q17 2 22 4V20Q17 18 12 22Q7 18 2 20ZM12 6V22',
  relic:'M12 2L21 12L12 22L3 12ZM12 7L16 12L12 17L8 12ZM1 5L4 8M23 5L20 8',
  sound:'M3 9H7L12 4V20L7 15H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19',
  mute:'M3 9H7L12 4V20L7 15H3ZM16 9L22 15M16 15L22 9',
  settings:'M3 6H7M11 6H21M3 18H7M11 18H21M3 12H14M18 12H21M7 4H11V8H7ZM14 10H18V14H14ZM7 16H11V20H7Z',
  help:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12ZM9 9A3 3 0 1 1 14 11Q12 12 12 14M12 17V17.5',
  arrow:'M2 12H22M15 5L22 12L15 19',close:'M5 5L19 19M19 5L5 19',
  tick:'M4 13L9 18L20 6',reset:'M4 10A8.5 8.5 0 1 1 5 17M4 4V10H10',
  star:'M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4Z',
  lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10',
  cards:'M8 4H21V21H8ZM5 17L2 5L6 4M14.5 9L17 12L14.5 15L12 12Z'
}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`
const power=i=>icon(['flame','rock','eye'][i])
const logo=`<svg class="logo" viewBox="-30 -30 60 60" aria-hidden="true"><circle r="19"/><circle r="16"/>${Array.from({length:24},(_,i)=>`<path transform="rotate(${i*15})" d="M0 -19V-${i%3?22:28}"/>`).join('')}<path fill="currentColor" d="M0 -14Q1 -2 5 0Q15 9 0 14Q-14 10 -7 -1L-6 4Q-3 1 0 -14"/><path fill="#161412" d="M0 2Q-8 12 0 14Q7 11 0 2Z"/></svg>`
const btn=(a,t,cls='',attrs='')=>`<button data-a="${a}" class="${cls}" ${attrs}>${t}</button>`
const tool=(a,k,title)=>btn(a,icon(k),'tool',`title="${title}" aria-label="${title}"`)
const pad=n=>String(n).padStart(2,'0')
function art(id){
  const a=window.LabArt.cards[id]
  if(typeof a==='string')return `<span class="art"><img src="${a.slice(6)}" alt="" draggable="false"></span>`
  const [x,y,w,h]=a.rect,[W,H]=a.size
  return `<span class="art"><span class="crop" style="aspect-ratio:${w}/${h}"><img alt="" draggable="false" style="width:${100*W/w}%;height:${100*H/h}%;left:${-100*x/w}%;top:${-100*y/h}%" src="${a.sheet.slice(6)}"></span></span>`
}
const stats=values=>`<span class="stats">${values.map((n,i)=>n?`<span class="p${i}" aria-label="${forces[i]} ${n}">${power(i)}${n}</span>`:'').join('')}</span>`
function ability(c){return `<span class="p${c.bonus}">+${c.amount} ${power(c.bonus)}<span class="sr">${forces[c.bonus]}</span></span> ${c.clause}`}
function card(id,mode){
  const c=cards[id], selected=mode==='choose'?hand:mode==='mix'?bowl:[]
  const pos=selected.indexOf(id), off=mode==='choose'&&s.spent.includes(id),known=G.owns(s,id)||(mode==='choose'&&s.echo)
  const on=mode==='choose'&&pos>=0&&G.score(s,hand)?.fired.includes(id)
  const label=off?'Отдыхает':!known?'Не открыто':pos>=0?'Выбрано · '+(pos+1):''
  return btn(mode+':'+id,`${art(id)}<span class="rim"></span>
    <span class="seal">${!known?icon('lock'):pos>=0?pos+1:power(c.stats.indexOf(Math.max(...c.stats)))}</span>
    <span class="face"><strong>${names[id]}</strong>${stats(c.stats)}
    <small class="${on?'lit':''}">${off?'Отдыхает':ability(c)}</small></span>`,
    'card '+(pos>=0?'selected ':'')+(off?'spent ':'')+(!known?'unknown ':'')+(names[id].length>11?'long':''),
    `aria-label="${names[id]}. ${label} ${c.stats.map((n,i)=>forces[i]+' '+n).join(', ')}. +${c.amount} ${forces[c.bonus]}, ${c.clause}" ${mode==='detail'?'':'aria-pressed="'+(pos>=0)+'"'}`)
}
function top(){
  $('header').innerHTML=`<div class="top">
  ${btn('view:path',logo+'<span>Пепельный архив</span>','brand')}
  <nav>${[['path','Путь'],['lab','Алхимия'],['book','Атлас'],['relic','Реликвии']].map(([id,t])=>
    btn('view:'+id,icon(id)+t,view===id?'active':'',view===id?'aria-current="page"':'')).join('')}</nav>
  <div class="tools">${tool('sound',sound?'sound':'mute',sound?'Выключить звук':'Включить звук')}
  ${tool('help','help','Как играть')}${tool('settings','settings','Настройки')}</div></div>`
}
function modal(title,html,tag=''){
  dialog.innerHTML=`<div class="mhead"><div><div class="kicker">${tag}</div><h2 id="modalName">${title}</h2></div>${tool('close','close','Закрыть')}</div>${html}`
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  dialog.querySelector('button').focus({preventScroll:true})
}
const chapter=i=>'Глава '+['I','II','III'][i]+' · '+C.chapters[i].name
function trail(i){
  return `<div class="trail">${btn('map',icon('path')+chapter(i>>2),'chapter')}
    <div class="nodes">${sites.map((site,j)=>btn('site:'+j,'<i></i>',(j<s.done?'done ':'')+(j===i?'here ':'')+(j%4===0?'break':''),
    `title="${site.name}" aria-label="${site.name} · ${j<s.done?'восстановлено':j===s.done?'текущее место':'закрыто'}"`)).join('')}</div>
    ${btn('map','Места &nbsp; '+s.done+' / 12 '+icon('arrow'),'link')}</div>`
}
function slots(list,n,mode){
  return `<div class="slots">${Array.from({length:n},(_,i)=>list[i]?btn(mode+':'+list[i],art(list[i])+'<span>'+names[list[i]]+'</span>'+icon('close'),'slot filled',`aria-label="Убрать · ${names[list[i]]}"`):`<span class="slot">${['I','II','III'][i]}</span>`).join('')}</div>`
}
const needs={matter:'Материя',beast:'Существо',herb:'Растение',spirit:'Дух'}
function ritual(){
  const t=G.trial(s),v=G.score(s,hand),round=s.spent.length?2:1,site=sites[G.index(s)]
  return `<div class="ritual">
  <div class="ritual-title"><b>${t.label}</b><span>${s.echo?'✧':round+' / '+site.rounds.length}</span></div>
  <div class="gauges">${t.target.map((n,i)=>n?`<div class="gauge p${i} ${s.echo&&v.value[i]>n?'over':''}">${power(i)}<span>${forces[i]}</span>
    <div class="meter">${Array.from({length:n},(_,k)=>`<i class="${k<v.value[i]?'full':''}"></i>`).join('')}</div>
    <b>${v.value[i]} / ${n}</b></div>`:'').join('')}</div>
  ${t.need?`<div class="need ${v.met?'met':''}">${v.met?'✓':'◇'} Обязательно · ${needs[t.need]||names[t.need]}</div>`:''}
  ${slots(hand,t.limit,'choose')}
  <div class="actions">${btn('play',(s.echo?'Вернуть память':round<site.rounds.length?'Завершить этап':'Восстановить')+icon('arrow'),'primary',v.ok?'':'disabled')}
    ${tool('hint','help','Подсказка к испытанию')}</div></div>`
}
function path(){
  const i=G.index(s),site=sites[i]
  if(!site)return endPage()
  const intro=s.echo?'Выбери три из шести карт памяти. Все три силы должны точно совпасть с целью. Реликвии здесь не действуют.':i===6?'У зверей, рождённых в Архиве, ещё нет дома. Найди им укрытие.':i===0?'Дракон кружит над пепелищем. Верни тепло в опустевшие дома.':site.intro
  return trail(i)+`<section class="scene" style="--art:url('../assets/art/${site.art}.webp')">
    <div class="land ${i===0?'first':''}"></div><div class="sparks">${Array.from({length:19},(_,i)=>`<i style="left:${29+i*79%38}%;bottom:${i*37%55}%;animation-delay:-${i*.7}s"></i>`).join('')}</div>
    <div class="text"><div class="kicker">${s.echo?'Отголосок':'Место'} ${pad(i+1)} &nbsp; / &nbsp; 12</div>
    <h1>${site.name}</h1><p>${intro}</p>
    <div class="advice">${icon('star')}<span>${s.echo?'Учитывай порядок карт. Излишек силы тоже нарушает равновесие.':i===0?'Сначала выбери Огонь, затем Землю.':s.spent.length?'Карты первого этапа отдыхают. Выбери другие или начни место заново.':site.rounds.length>1?'Два этапа. Сбереги карты для второго.':'Собери нужные силы. Новые карты открываются в Алхимии.'}</span></div>
    <div class="links">${i&&!s.echo?btn('hint','Условия этапов','link'):''}${s.spent.length?btn('reset',icon('reset')+' Заново','link'):''}
    ${s.active!==null?btn('back','Вернуться на путь','link'):''}</div></div>
    ${ritual()}</section>
    ${collection('choose')}`
}
function dock(mode){
  if(mode==='detail')return ''
  const path=mode==='choose', v=path?G.score(s,hand):G.match(bowl)
  const detail=path?G.trial(s).target.map((n,i)=>n?'<span class="p'+i+'">'+power(i)+' '+v.value[i]+'/'+n+'</span>':'').join(''):
    (v?names[v.id]:bowl.length+' / 3')
  const ready=path?v.ok:v&&!G.owns(s,v.id)
  return '<div class="dock" aria-live="polite">'+btn('up',detail,'dockinfo')+
    btn(ready?(path?'play':'craft'):'up',ready?(path?'Применить':'Соединить'):'К столу ↑',ready?'primary':'secondary')+'</div>'
}
function collection(mode){
  const all=mode==='detail',mix=mode==='mix'
  const title=all?'Атлас':mix?'Ингредиенты':s.echo?'Карты памяти':'Карты хранителя'
  const pool=all?G.ids:!mix&&s.echo?G.trial(s).pool:s.known
  const shown=pool.filter(x=>!filter||cards[x].group===filter)
  const tabs=Object.entries(groups).filter(([id])=>pool.some(x=>cards[x].group===id))
  return `<section class="collection">${dock(mode)}<div class="heading"><h2>${title}</h2>
  <span class="count">${icon('cards')} ${mix||all||!s.echo?s.known.length+' / 55':'6 / 6'}</span><i></i>
  ${mode==='choose'&&!s.echo&&s.relics.length?btn('view:relic',icon('relic')+(names[s.equipped]||'Взять реликвию'),'link'):''}
  ${mode==='choose'&&!s.echo&&available().length?btn('view:lab',icon('lab')+'Создать карту','secondary'):''}</div>
  ${pool.length>7?`<div class="filters">${[['','Все'],...tabs].map(([id,n])=>btn('filter:'+id,n,id===filter?'chosen':'')).join('')}
  <input id="query" type="search" maxlength="35" placeholder="Найти карту" aria-label="Найти карту"></div>`:''}
  <div class="grid ${pool.length<=5?'short':''}">${shown.map(x=>card(x,mode)).join('')||'<p>Таких карт нет.</p>'}</div></section>`
}
function available(){
  return formulas.filter(r=>!G.owns(s,r.id)&&r.inputs.every(id=>G.owns(s,id)))
}
function lab(){
  const options=available()
  const step=G.nextStep(s,target)||options[0], found=G.match(bowl)
  if(!step)return `<div class="summary"><h1>Алхимия завершена</h1><p>Все 55 карт и 9 реликвий открыты.</p>${btn('view:path','Вернуться на путь','primary')}</div>`
  const can=found&&!G.owns(s,found.id)
  const hint=cards[step.id]?G.hints[step.id]:null
  const goal=target||step.id
  return `<section class="workbench"><div><div class="kicker">${goal===step.id?'Алхимия':'На пути к цели · '+names[goal]}</div>
    <h1>${names[step.id]}</h1>
    <p>${revealed||!hint?step.inputs.map(x=>names[x]).join(' + '):hint+' · '+step.inputs.length+' карты'}</p>
    <div class="links">${btn('recipes','Выбрать рецепт · '+options.length,'link')}
      ${!revealed&&hint?btn('reveal','Показать состав','link'):btn('fill:'+step.id,'Выложить состав','link')}</div>
    </div><div class="mixbox"><p>${!bowl.length?'Выбери две или три карты. Они останутся в руке.':found?(can?'Новое открытие · ':'Уже открыто · ')+names[found.id]:formulas.some(r=>bowl.every(x=>r.inputs.includes(x))&&r.inputs.length>bowl.length)?'Добавь ещё одну карту':'Такого сочетания нет. Замени карту.'}</p>
    ${slots(bowl,3,'mix')}<div class="actions">${btn('craft',icon('lab')+'Соединить','primary',can?'':'disabled')}${tool('clear','reset','Очистить стол')}</div></div></section>${collection('mix')}`
}
function recipes(){
  modal('Доступные рецепты',`<p>Выбери цель, чтобы прочитать загадку. Можно смешивать и другие карты.</p>
    <div class="rows">${available().map(r=>btn('goal:'+r.id,names[r.id]+'<small>'+r.inputs.length+' карты</small>'+icon('arrow'))).join('')}</div>`)
}
function equipment(){
  return `<div class="heading"><h2>Реликвии</h2><span class="count">${s.relics.length} / 9</span></div>
  <p>Одна реликвия усиливает весь отряд. Сними её и пройди оба этапа без помощи, чтобы получить звезду места.</p>
  <div class="equipment">${relics.map(r=>{
    const owned=G.owns(s,r.id),wear=s.equipped===r.id
    return `<article class="${wear?'worn':''}"><div class="heading"><h3>${names[r.id]}</h3>${stats(r.stats)}</div>
      <div class="pieces">${r.inputs.map(x=>btn('detail:'+x,art(x)+'<span>'+names[x]+'</span>',G.owns(s,x)?'':'unknown')).join('')}</div>
      ${btn((owned?'equip:':'goal:')+r.id,wear?'Снять реликвию':owned?'Взять с собой':'К рецепту '+icon('arrow'),wear?'primary':'secondary')}</article>`
  }).join('')}</div>`
}
function detail(id){
  const c=cards[id],r=recipe[id],uses=formulas.filter(f=>f.inputs.includes(id))
  modal(names[id],`<div class="profile">${art(id)}<div>${stats(c.stats)}
    <p>${ability(c)}</p><p>${C.lore[id]}</p></div></div>
    ${r?'<h3>Состав</h3><div class="links">'+r.inputs.map(x=>btn('detail:'+x,names[x],'link')).join(' + ')+'</div>':''}
    <h3>Используется в рецептах</h3><div class="links">${uses.map(f=>btn(cards[f.id]?'detail:'+f.id:G.owns(s,f.id)?'view:relic':'goal:'+f.id,names[f.id]+(G.owns(s,f.id)?' ✓':''),'link')).join('')}</div>
    ${!G.owns(s,id)?btn('goal:'+id,'Начать создание','primary'):''}`,groups[c.group])
}
function map(){
  modal('Путь хранителя',C.chapters.map((c,j)=>`<h3>${chapter(j)}</h3><p>${c.intro}</p><div class="rows">
  ${sites.slice(j*4,j*4+4).map((site,k)=>{
    const i=j*4+k
    return btn('site:'+i,pad(i+1)+' · '+site.name+(s.solved.includes(i)?' ◈':'')+icon(s.perfect.includes(i)?'star':i<s.done?'tick':i===s.done?'arrow':'lock'))
  }).join('')}</div>`).join('')+'<p>Звезда отмечает место, восстановленное без реликвии. Выбирай пройденные места для головоломок. ◈ Отголоски · '+s.solved.length+' / 12.</p>',s.done+' / 12 мест')
}
function story(i,won=false){
  const site=sites[i]
  modal(site.name,`<div class="storyart" style="background-image:url('assets/art/${site.art}.webp')"></div>
  <p>${site.story}</p>
  ${s.perfect.includes(i)?'<p class="gold">✧ Звезда за прохождение без реликвии</p>':''}
  ${btn('echo:'+i,(s.solved.includes(i)?'◈ Ещё раз':'◇ Отголосок')+' · головоломка','secondary')}
  ${won?btn('close',(s.done===12?'К финалу':'Дальше · '+sites[s.done].name)+icon('arrow'),'primary'):btn('replay:'+i,'Повторить испытание','secondary')}`,'Место восстановлено')
}
function hint(){
  if(s.echo)return modal('Отголосок','<p>Выложи ровно три карты. Избыток любой силы подсвечен красным. Карты памяти доступны только внутри головоломки.</p>'+btn('solve','Показать решение','secondary'))
  const site=sites[G.index(s)]
  modal('Испытания',site.rounds.map((r,j)=>`<h3>${j+1}. ${r.label} ${s.spent.length&&!j?'✓':''}</h3>
    ${stats(r.target)} ${r.need?' · '+(needs[r.need]||names[r.need]):''}`).join('')+
    `<p>Собери не меньше указанных значений ${G.trial(s).limit===2?'двумя картами':'двумя или тремя картами'}. Бонус «в конце» действует со второй карты. Соседи должны стоять вплотную.</p>
    ${s.spent.length?'<p>Отдыхают · '+s.spent.map(x=>names[x]).join(', ')+'</p>':''}
    ${btn('solve','Подсказать отряд','primary')}`,site.name)
}
function suggest(){
  const party=G.solve(s)
  if(party){
    modal('Возможный отряд','<p>'+party.map(x=>names[x]).join(' → ')+'</p>'+btn('use:'+party.join(','),'Выложить карты','primary'))
    return
  }
  const need=G.trial(s).need
  const candidates=G.ids.filter(x=>!G.owns(s,x)).sort((a,b)=>Number(!recipe[a].inputs.every(x=>G.owns(s,x)))-Number(!recipe[b].inputs.every(x=>G.owns(s,x))))
  const id=candidates.find(x=>x===need||cards[x].group===need)||candidates[0]
  modal('Нужны другие карты',`<p>Сейчас подходящего отряда нет. ${id?'Попробуй открыть карту «'+names[id]+'» в Алхимии.':''} ${s.spent.length?'Можно также пройти первый этап другим составом.':''}</p>
    ${id?btn('goal:'+id,'К рецепту · '+names[id],'primary'):''}
    ${s.spent.length?btn('reset','Начать место заново','secondary'):''}`)
}
function endPage(){
  return `<section class="summary"><div class="kicker">Все 12 мест восстановлены</div><h1>Сердце архива</h1>
  <p>${sites[11].story}</p><h2>Судьба хранителя</h2>
  <div class="rows">${G.endings.map(([name],i)=>btn('end:'+i,name+icon(s.endings.includes(i)?'tick':i===2&&s.relics.length<9?'lock':'arrow'))).join('')}</div>
  <p>Открыто финалов · ${s.endings.length} / 3 &nbsp; ✧ &nbsp; Звёзды · ${s.perfect.length} / 12 &nbsp; ◈ &nbsp; Отголоски · ${s.solved.length} / 12</p>
  ${btn('map','Повторить места','secondary')} ${btn('view:relic','Реликвии · '+s.relics.length+' / 9','secondary')}</section>`
}
function settings(){
  modal('Настройки',`<p>${locked?'Запись остановлена.':'Прогресс сохраняется в этом браузере.'} Сохранения версии 5.4.6 остаются отдельно.</p>
  <div class="rows">${btn('export','Скачать сохранение ↓')}${btn('import','Загрузить сохранение v2 ↑')}
  ${btn('backup','Восстановить предыдущий ход')}${btn('new','Начать заново')}
  <a href="legacy.html">Открыть Legacy · 5.4.6 ↗</a></div>`,'Пепельный архив · v2')
}
function help(){
  modal('Как играть',`<p>Восстанови 12 мест. Для каждого испытания набери нужные силы, выбрав карты по порядку.</p>
  <div class="legend">${forces.map((f,i)=>`<span class="p${i}">${power(i)} ${f}</span>`).join('')}</div>
  <p>На карте указаны силы и условие бонуса. Выбранные карты можно убрать повторным нажатием. Восстановление доступно, когда все условия выполнены. Цифра в углу показывает порядок выбора.</p>
  <p>С третьего места в испытании два этапа. Отряд первого этапа отдыхает до конца места. Нажми «Заново», чтобы изменить его.</p>
  <p>На карте пути выбери восстановленное место, чтобы решить «Отголосок». Его карты действуют только в головоломке.</p><p>В Алхимии соедини две или три карты. Все ингредиенты остаются у тебя. В Атласе выбери любую цель, чтобы пройти цепочку рецептов.</p>
  <p>Собери девять реликвий для тайного финала. За прохождение без их помощи получишь звёзды.</p>
  ${btn('close','К игре','primary')}`)
}
function searchCards(){
  const grid=$('.grid')
  if(!grid)return
  let visible=0
  for(const node of grid.querySelectorAll('.card')){
    const name=names[node.dataset.a.split(':')[1]]
    node.hidden=!name.toLowerCase().includes(query.trim().toLowerCase())
    if(!node.hidden)visible++
  }
  grid.querySelector('.empty')?.remove()
  if(!visible)grid.insertAdjacentHTML('beforeend','<p class="empty">Таких карт нет.</p>')
}
function draw(up=false){
  const focus=document.activeElement?.dataset.a
  top()
  main.innerHTML=({path,lab,book:()=>collection('detail'),relic:equipment})[view]()+`<footer><span>Пепельный архив &nbsp; · &nbsp; v2</span>
    <a href="legacy.html">Legacy 5.4.6 ↗</a></footer>`
  if($('#query')){$('#query').value=query;searchCards()}
  requestAnimationFrame(checkDock)
  if(up)window.scrollTo(0,0)
  else if(focus){
    const matches=document.querySelectorAll('header [data-a="'+CSS.escape(focus)+'"],main [data-a="'+CSS.escape(focus)+'"]')
    const visible=[...matches].filter(el=>el.offsetWidth)
    const button=visible.find(el=>el.matches('.card'))||visible[0]
    button?.focus({preventScroll:true})
  }
}
function go(next){
  view=next;filter=query='';draw(true)
}
function confirmLoad(next){
  pending=next
  modal('Заменить текущий путь?',`<p>В выбранной игре открыто ${next.known.length} карт и восстановлено ${next.done} мест. Сохрани копию текущего пути перед заменой.</p>
    ${btn('export','Скачать текущий путь','secondary')} ${btn('confirm','Заменить','primary')}`)
}
function change(action){
  const [a,id]=action.split(':'),num=Number(id)
  if(dialog.open&&!['export','import'].includes(a))dialog.close()
  switch(a){
    case 'up':window.scrollTo(0,0);return
    case 'close':return
    case 'view':return go(id)
    case 'sound':
      sound=!sound
      try{localStorage.setItem(key+'.sound',sound?'1':'0')}catch{}
      play('collect');top();return
    case 'settings':return settings()
    case 'help':return help()
    case 'hint':return hint()
    case 'solve':return suggest()
    case 'use':hand=id.split(',');filter=query='';draw(true);return
    case 'map':return map()
    case 'site':
      if(num<s.done)return story(num)
      if(num>s.done)return toast('Сначала восстанови место «'+sites[s.done].name+'».')
      if(s.active!==null)return change('back')
      return hint()
    case 'echo':case 'back':case 'reset':case 'replay':
      if(s.spent.length&&a!=='reset')return modal('Прервать испытание?',`<p>Придётся пройти первый этап этого места ещё раз. Открытия сохранятся.</p>${btn('leave:'+action.replace(':','-'),'Продолжить','primary')}`)
      G.restart(s,a==='reset'?s.active:['replay','echo'].includes(a)?num:null,a==='echo')
      hand=[];save();return go('path')
    case 'leave':G.restart(s,id.includes('-')?Number(id.split('-')[1]):null,id.startsWith('echo-'));hand=[];save();return go('path')
    case 'filter':filter=id;return draw()
    case 'choose':case 'mix':{
      const path=a==='choose', list=path?hand:bowl
      if(path&&s.spent.includes(id))return toast('Эта карта отдыхает до конца места.')
      const pos=list.indexOf(id)
      if(pos>=0)list.splice(pos,1)
      else if(list.length<(path?G.trial(s).limit:3))list.push(id)
      else return toast('Все места заняты. Повторный выбор убирает карту.')
      play(pos<0?'pick-0':'drop-0')
      draw()
      return
    }
    case 'play':{
      const i=G.index(s),result=G.play(s,hand)
      if(!result)return
      hand=[];save();play('quest');go('path')
      if(result==='echo')return modal('Память вернулась', '<p>'+C.stories[G.echoes[i].pool[0]]+'</p>'+btn('map','К другим местам','secondary')+' '+btn('close','Дальше','primary'),'Отголоски · '+s.solved.length+' / 12')
      return result==='site'?story(i,true):toast('Первый этап пройден. Собери второй отряд.')
    }
    case 'recipes':return recipes()
    case 'goal':target=id;revealed=false;bowl=[];return go('lab')
    case 'reveal':revealed=true;return draw()
    case 'fill':bowl=[...recipe[id].inputs];return draw(true)
    case 'clear':bowl=[];return draw()
    case 'craft':{
      const got=G.craft(s,bowl)
      if(!got)return
      if(target===got)target=null
      bowl=[];revealed=false;save();play('discover');go('lab')
      const c=cards[got]
      modal(names[got],`<div class="profile">${art(c?got:recipe[got].inputs[0])}<div>
        ${stats((c||recipe[got]).stats)}
        <p>${c?ability(c):'Реликвия усиливает отряд.'}</p>
        <p>${C.lore[got]||(got===s.equipped?'Уже надета.':'Выбери её в разделе «Реликвии».')}</p>
        </div></div><div class="actions">${btn('view:path','К испытанию','primary')}${btn('close',target?'Дальше по рецепту':'К алхимии','secondary')}</div>`,c?'Новая карта':'Новая реликвия')
      return
    }
    case 'detail':return detail(id)
    case 'equip':
      if(!s.relics.includes(id))return
      s.equipped=s.equipped===id?null:id;save();play('collect');draw();toast(s.equipped?'Надето · '+names[id]:'Реликвия снята');return
    case 'end':
      if(!G.finish(s,num))return modal('Запечатанная страница','<p>Создай все девять реликвий, чтобы прочитать своё имя.</p>'+btn('view:relic','К реликвиям','primary'))
      save();draw();play('quest')
      return modal(G.endings[num][0],'<p>'+G.endings[num][1]+'</p>'+btn('close','Вернуться в архив','primary'),'Финал '+(num+1)+' · Пепельный архив')
    case 'export':{
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}))
      link.download='archive-v2.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);return
    }
    case 'import':return $('#file').click()
    case 'new':return confirmLoad(G.fresh())
    case 'backup':
      try{return confirmLoad(G.restore(localStorage.getItem(key+'.backup')))}catch{return toast('Нет подходящей резервной копии.')}
    case 'confirm':
      if(!pending)return
      if(damaged)locked=false
      s=pending;pending=null;hand=[];bowl=[];target=null;revealed=false;save();return go('path')
  }
}
function checkDock(){
  const tray=$('.dock')
  if(tray)tray.classList.toggle('visible',tray.parentElement.getBoundingClientRect().top<0)
}
window.addEventListener('scroll',checkDock,{passive:true})
window.addEventListener('resize',checkDock)
document.addEventListener('click',e=>{
  const button=e.target.closest('button[data-a]')
  if(button)change(button.dataset.a)
})
document.addEventListener('input',e=>{
  if(e.target.id!=='query')return
  query=e.target.value
  searchCards()
})
$('#file').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
    if(file.size>50000)throw Error()
    confirmLoad(G.restore(await file.text()))
  }catch{modal('Не удалось прочитать файл','<p>Нужно сохранение v2 в формате JSON. Текущий путь не изменён.</p>')}
}
document.addEventListener('error',e=>{
  if(e.target.tagName!=='IMG')return
  const img=e.target
  img.hidden=true
  if(locked)return
  warn('Часть иллюстраций не загрузилась. ')
  const retry=document.createElement('button');retry.textContent='Повторить'
  retry.onclick=()=>{warn('');for(const el of document.querySelectorAll('img[hidden]')){el.hidden=false;el.src=el.src}}
  $('#warning').append(retry)
},true)
draw()
})()
