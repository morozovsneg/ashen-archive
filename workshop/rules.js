// The album is permanent. Only physical copies can be spent.
(function(){
'use strict'
const schools=['Кузня','Приливы','Сад','Небосвод']
const start=['fire','earth','water','air']
const book={},mix={},ids=Object.keys(art)
const lines=[
'0 fire earth lava','1 fire water steam','3 fire air energy','2 water earth clay','0 earth air dust','1 water air mist',
'0 lava water stone','0 stone fire metal','0 clay metal golem','3 metal energy lightning','0 clay fire brick',
'3 steam air cloud','2 mist earth moss','2 moss energy life','0 life lava dragon','3 life fire phoenix',
'3 life cloud sylph','1 life water leviathan','2 moss life dryad','0 lightning life chimera','1 mist life wisp',
'3 stone energy crystal','0 moss fire coal','0 lava dust sulfur','0 metal dust copper','3 metal lightning magnet',
'0 copper sulfur gold','1 sulfur water acid','1 crystal water ice','1 sea fire salt','1 water stone sea',
'3 metal ice silver','3 silver cloud moon','2 acid moss poison','2 poison life death',
'0 coal death ember-spirit','0 dust death dust-spirit','3 air death wind-spirit','1 ice death ice-spirit',
'3 lightning death thunder-spirit','1 sea death drowned','1 salt death salt-spirit','0 metal death rust-spirit',
'3 moon death star-spirit','3 crystal death aurora-spirit','2 moss stone ivy','2 moon life moonflower',
'2 fire ivy fireflower','2 crystal life orchid','2 salt life saltplant','2 clay poison mandrake'
]
const key=(a,b)=>[a,b].sort().join('/')
for(const line of lines){
 const [school,a,b,id]=line.split(' ')
 if(mix[key(a,b)]||!art[a]||!art[b]||!art[id]) throw Error(line)
 book[id]={school:+school,pair:[a,b]}
 mix[key(a,b)]=id
}
function depth(id){return book[id]?1+Math.max(...book[id].pair.map(depth)):0}
const levelXP=[0,5,16,40,100,250,600,1500]
const path=['lava','stone','metal','clay','golem']
const rituals=[
 ['Пробуждение вулкана',['lava','brick'],['mist','stone'],'lava'],
 ['Грозовые врата',['lightning','magnet'],['ivy','crystal'],'golem'],
 ['Сердце зимы',['dragon','gold'],['leviathan','ice'],'dragon'],
 ['Затмение',['moonflower','moon'],['phoenix','fireflower'],'phoenix'],
 ['Последний рассвет',['star-spirit','aurora-spirit'],['ice-spirit','ember-spirit'],'moon']
]
const altars=[['Горн',['dragon','chimera','gold']],['Маяк',['leviathan','ice','wisp']],['Роща',['dryad','orchid','mandrake']],['Обсерватория',['phoenix','moon','sylph']]]
function rand(n){return Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>(x%36).toString(36)).join('').toUpperCase()}
function fresh(id=rand(5)){return {v:1,id,stage:0,stock:{},ranks:{fire:1,earth:1},made:{},xp:[0,0,0,0],equipped:null,goal:null,seals:[],crimson:[],foil:{},pending:[],used:[],history:[],seen:{},sound:true,reduce:false,rev:0}}
function valid(s){
 if(!s||s.v!==1||!/^[A-Z0-9]{5}$/.test(s.id)||!Number.isInteger(s.stage)||s.stage<0||s.stage>6)return false
 if(!['pending','history','used','seals','crimson','xp'].every(k=>Array.isArray(s[k]))||s.xp.length!==4||!s.xp.every(n=>Number.isSafeInteger(n)&&n>=0))return false
 for(const field of ['stock','ranks','made'])if(!s[field]||!Object.entries(s[field]).every(([k,n])=>ids.includes(k)&&Number.isSafeInteger(n)&&n>=0&&(field!=='ranks'||n<=4)))return false
 return !!(s.foil&&s.seen&&(!s.goal||book[s.goal])&&(!s.equipped||s.ranks[s.equipped])&&s.ranks.fire&&s.ranks.earth)
}
const count=(s,id)=>start.includes(id)?(s.ranks[id]?Infinity:0):s.stock[id]||0
const tier=(s,i)=>levelXP.filter(n=>s.xp[i]>=n).length
const power=(s,id)=>(s.ranks[id]||0)**2*(depth(id)+1)+(s.crimson.includes(id)?25:0)
const score=s=>ids.reduce((v,id)=>v+power(s,id),0)
const material=id=>({fire:'lava',earth:'clay',water:'steam',air:'energy'})[id]||id
const rankCost=(s,id)=>[0,2,4,8][s.ranks[id]]
function enough(s,list){const need={};return list.every(id=>count(s,id)>=(need[id]=(need[id]||0)+1))}
function take(s,list){if(!enough(s,list))throw Error('Не хватает карт');for(const id of list)if(book[id])s.stock[id]--}
function grant(s,id,n=1){s.ranks[id] ||=1;s.stock[id]=(s.stock[id]||0)+n}
function focus(s){return path[s.stage]||s.goal}
function plan(s,id){
 // Reserve inputs in a virtual inventory to account for shared subrecipes.
 const bag={...s.stock}, steps=[]
 function build(x,force=false){
  if(!book[x])return
  if(!force&&bag[x]>0){bag[x]--;return}
  book[x].pair.forEach(a=>build(a))
  steps.push(x)
 }
 if(id)build(id,true)
 return steps
}
function yieldFor(s,id){
 const {school:i}=book[id],level=tier(s,i),r=s.ranks[id]||1
 const echo=s.equipped&&book[s.equipped].school===i?s.ranks[s.equipped]-1:0
 const period=Math.max(2,10-level-echo-r+1)
 const next=(s.made[id]||0)+1
 return {period,qty:(s.stage===4&&id==='golem')?2:1+(next%period===0?1:0)+(level===8?1:0),xp:Math.min(depth(id),4)+(r-1)+book[id].pair.reduce((n,x)=>n+(start.includes(x)?s.ranks[x]-1:0),0)}
}
function craft(s,a,b){
 const id=mix[key(a,b)]
 if(!id||(s.stage<5&&path[s.stage]!==id)||s.stage===5||!enough(s,[a,b]))return null
 const first=!s.ranks[id],{school}=book[id],before=tier(s,school),{qty,xp}=yieldFor(s,id)
 take(s,[a,b]);grant(s,id,qty);s.made[id]=(s.made[id]||0)+1;s.xp[school]+=xp
 if(s.stage<5){s.stage++;if(s.stage===1)s.ranks.water=1}
 if(s.goal===id)s.goal=null
 return {id,first,qty,xp,promoted:tier(s,school)>before}
}
function upgrade(s,id){
 const cost=rankCost(s,id)
 if(!ids.includes(id)||!cost||count(s,material(id))<cost||s.stage<5||(s.stage===5&&id!=='golem'))return false
 take(s,Array(cost).fill(material(id)));s.ranks[id]++
 if(s.stage===5){s.stage=6;s.ranks.air=1;s.equipped='golem'}
 return true
}
function seal(s,i){
 if(s.stage!==6||!altars[i]||s.seals.includes(i)||!enough(s,altars[i][1]))return false
 take(s,altars[i][1]);s.xp[i]+=25;s.seals.push(i);return true
}
// Short directed receipts between friends. Checksum detects typing errors, not fraud.
function check(t){let n=17;for(const ch of t)n=(n*31+ch.charCodeAt(0))%1296;return n.toString(36).toUpperCase().padStart(2,'0')}
function encode(type,from,to,nonce,a,b){
 const raw=type+from+to+nonce+[a,b].map(n=>n.toString(36).toUpperCase().padStart(2,'0')).join('')
 return raw+check(raw)
}
function decode(value){
 const t=value.toUpperCase().replace(/[\s-]/g,'')
 if(!/^[RTA][A-Z0-9]{20}$/.test(t)||check(t.slice(0,-2))!==t.slice(-2))return
 const [type,from,to,nonce,a,b]=[t[0],t.slice(1,6),t.slice(6,11),t.slice(11,15),parseInt(t.slice(15,17),36),parseInt(t.slice(17,19),36)]
 if(type==='R'?!rituals[a]||b>1:!book[ids[a]]||!book[ids[b]]||a===b)return
 return {type,from,to,nonce,a,b,code:t}
}
function send(s,to,type,a,b){
 if(s.stage!==6||!/^[A-Z0-9]{5}$/.test(to)||to===s.id||!['T','R'].includes(type))return
 const code=encode(type,s.id,to,rand(4),a,b),d=decode(code)
 if(!d||a!==d.a||b!==d.b)return
 if(type==='R'&&(s.crimson.includes(rituals[a][3])||s.pending.some(x=>x.type==='R'&&x.a===a)))return
 const cost=type==='R'?rituals[a][1+b]:[ids[a]]
 if(!enough(s,cost)||s.pending.length>=24)return
 take(s,cost);s.pending.unshift(d);return code
}
function inspect(s,value){
 const d=decode(value)
 if(!d||s.stage!==6||d.to!==s.id||d.from===s.id||s.used.includes(d.code))return
 const p=s.pending.find(x=>x.to===d.from&&x.a===d.a&&(d.type==='R'?x.type==='R'&&x.b===1-d.b:x.type==='T'&&x.nonce===d.nonce&&x.b===d.b))
 if(d.type!=='T'&&!p)return

 return {...d,p}
}
function accept(s,value){
 const d=inspect(s,value)
 if(!d)return
 const {type,a,b,nonce,from,p}=d
 let reply=null,id
 if(type==='T'){
  if(!count(s,ids[b]))return
  take(s,[ids[b]]);grant(s,id=ids[a])
  reply=encode('A',s.id,from,nonce,a,b)
 }else{
  s.pending.splice(s.pending.indexOf(p),1)
  if(type==='A')grant(s,id=ids[b])
  else{grant(s,id=rituals[a][3]);if(!s.crimson.includes(id))s.crimson.push(id);s.foil[id]=true}
 }
 s.used.push(d.code);s.history.unshift({id,from,reply:reply||p.code})
 return {id,reply,red:type==='R'}
}
globalThis.Lab={start,book,ids,schools,mix,key,levelXP,depth,path,altars,rituals,fresh,valid,count,tier,power,score,material,rankCost,enough,grant,plan,focus,yieldFor,craft,upgrade,seal,send,decode,inspect,accept}
// Each commission has a concrete use and an aftermath. Branches reunite at the observatory.
const districts=[
 {name:'Ворота',prize:'lava',jobs:[
 ['golem','Откройте ворота','Ворота засыпало пеплом. Лодки с жителями ждут у берега. Только Голем поднимет решётку.','Поднять ворота','Голем поднял решётку и остался у входа. За стеной темно. Лодкам нужен свет маяка.']]},
 {name:'Маяк',prize:'golem',jobs:[
 ['crystal','Соберите линзу','Смотрительница нашла осколки старой линзы. Вырастите Кристалл, чтобы собрать свет в один луч.','Вставить линзу','Линза на месте. В ней отражается море, но в фонаре нет огня.'],
 ['wisp','Зажгите маяк','Сырой ветер тушит обычный огонь. В тумане живёт Болотный фонарь. Поселите его в линзе.','Зажечь маяк','Первый парус вошёл в гавань. Жителям нужны еда и тепло. Решите, куда идти сначала.']]},
 {name:'Сад',prize:'phoenix',jobs:[
 ['ivy','Укрепите водовод','Из трещин уходит вода. Плющ оплетёт камни и удержит их вместе.','Оплести арки','Вода дошла до сада. Под слоем пепла ещё целы корни.'],
 ['dryad','Разбудите корни','Старый садовник зовёт Дриаду. Только она слышит спящие под землёй деревья.','Позвать Дриаду','Показались ростки. Чем согреть их в долгую ночь?'],
 ['fireflower','Согрейте ростки','Открытое пламя сожжёт листья. Вырастите Огнецвет, чтобы сад согрелся изнутри.','Посадить Огнецвет','На ветках за одну ночь поспели яблоки. Садовник раздаёт их на пристани.']]},
 {name:'Кузня',prize:'dragon',jobs:[
 ['brick','Сложите очаг','В печи пробоина. Обожгите Кирпич, чтобы огонь не вырвался наружу.','Заложить брешь','Печь цела. Осталось провести тепло от горна к домам.'],
 ['copper','Проведите тепло','Кузнец просит Медь. Из неё он сделает трубы до самых дальних домов.','Протянуть трубы','Трубы дошли до крайних домов. Осталось разжечь горн.'],
 ['dragon','Разожгите горн','Одной искры городу мало. Пробудите Дракона, который будет дышать в печь до рассвета.','Позвать Дракона','От крыш поднимается пар. Впервые со дня извержения в домах тепло.']]},
 {name:'Обсерватория',prize:'moon',jobs:[
 ['magnet','Найдите север','Последняя лодка сбилась с курса. Соберите Магнит, чтобы повернуть трубу к северной бухте.','Настроить компас','На севере виден крошечный огонёк. Это фонарь пропавшей лодки!'],
 ['moon','Осветите бухту','Между лодкой и пристанью рифы. Верните Луну, и на воде проступит безопасный путь.','Поднять Луну','Последняя лодка причалила. Над городом всё ещё висит пепельная туча.'],
 ['sylph','Развейте пепел','Призовите Сильфа. Его ветер откроет небо над крышами.','Отпустить ветер','На востоке забрезжила полоса света. Чего-то не хватает для рассвета.'],
 ['phoenix','Верните рассвет','Из последней искры вырастите Феникса. Он перенесёт огонь города за горизонт.','Выпустить Феникса','Над крышами встало солнце. Все лодки дома. В окнах снова видно людей.']]}
]
const letters=[
 ['leviathan','Старый рыбак','Сеть зацепилась за дно. Кто из морских великанов вытащит её?','Левиафан поднял сеть вместе с затонувшим сундуком.'],
 ['gold','Часовщик','Морская соль разъедает стрелки часов. Нужен благородный металл.','Новые стрелки заблестели на башне. В полдень город услышал бой часов.'],
 ['orchid','Садовник','Хочу подарить смотрительнице цветок, похожий на линзу маяка.','Орхидея преломила свет. По потолку побежали радуги.'],
 ['chimera','Хранитель','Голему нужен спутник для ночного дозора. Создайте Химеру.','У ворот появились две пары следов. Голем больше не один.'],
 ['sea','Картограф','На моей карте остался белый край. Верните туда море.','На карте обозначились острова. С них уже виден маяк.'],
 ['moonflower','Смотрительница','Какой цветок раскроется под лунным светом?','Белые чашечки раскрылись на ступенях маяка.'],
 ['saltplant','Повар','В солёной почве у причала не растут травы. Мне нужен Солерос.','На пристани теперь пекут хлеб с морской травой.'],
 ['mandrake','Знахарка','Хочу вырастить корень, который кричит, когда его выкапывают.','Знахарка заткнула уши. На улице проснулись все коты.'],
 ['drowned','Водолаз','Помогите вернуть со дна Колокол глубин.','Колокол зазвонил в такт волнам. Кто-то ответил из тумана.'],
 ['ice-spirit','Лесничий','В снегу остались следы Инейного оленя. Позовите его домой.','Олень прошёл по воде, оставив за собой ледяной мост.'],
 ['thunder-spirit','Часовщик','Башенные часы встали. Грозовая рысь сможет запустить механизм.','Один прыжок, и маятник ожил.'],
 ['ember-spirit','Кузнец','Пока Дракон спит, Углесаламандра присмотрит за углями.','В золе зажглись два любопытных глаза.'],
 ['dust-spirit','Библиотекарь','В переплётах скопился пепел. Пыльник поможет очистить страницы.','Под пылью обнаружился атлас звёзд.'],
 ['wind-spirit','Звонарь','Для органа нужен Ветроголос. Башне пора запеть.','Музыка перелетела через залив.'],
 ['salt-spirit','Жемчужница','На рифах мне понадобится Соляной панцирь.','Внутри панциря пряталась розовая жемчужина.'],
 ['rust-spirit','Страж','Соберите Пустой доспех для забытых ворот.','Доспех встал на пост и отсалютовал Голему.'],
 ['star-spirit','Астроном','Кто сможет прочитать звёздный атлас? Призовите Звездочёта.','В атласе появилось созвездие маленькой лодки.'],
 ['aurora-spirit','Ткачиха','Я видела северное сияние. Прядильщица знает, как сплести его из света.','Над водой протянулись цветные ленты. Город запомнит эту ночь.']
]
const clues={
 lava:'Пусть земля расплавится в огне.',stone:'Остудите поток лавы водой.',metal:'Сильный огонь вытянет руду из камня.',clay:'Пропитайте землю водой.',golem:'Заключите металлическое сердце в глиняное тело.',
 steam:'Нагрейте воду до кипения.',energy:'Раздуйте пламя порывом воздуха.',dust:'Пусть ветер подхватит сухую землю.',mist:'Рассыпьте воду в воздухе.',lightning:'Дайте металлу электрический заряд.',brick:'Обожгите сырую глину.',cloud:'Поднимите пар в воздух.',moss:'Пусть туман осядет на земле.',life:'Дайте крошечному мху заряд энергии.',
 dragon:'Оживите расплавленную породу.',phoenix:'Вдохните жизнь в обычное пламя.',sylph:'Поселите живое существо в облаке.',leviathan:'Оживите саму воду.',dryad:'Разбудите жизнь в зелёном мху.',chimera:'Вдохните жизнь в удар молнии.',wisp:'Пусть сам туман оживёт.',crystal:'Наполните камень энергией.',coal:'Оставьте мох в огне.',sulfur:'Присыпьте лаву сухой пылью.',copper:'Вплавьте пыль в металл.',magnet:'Удар молнии намагнитит металл.',gold:'Соедините медь с жёлтой серой.',acid:'Растворите серу в воде.',ice:'Дайте воде кристаллическую форму.',salt:'Выпарите море огнём.',sea:'Соберите воду у каменных берегов.',silver:'Закалите металл во льду.',moon:'Поднимите серебро к облакам.',poison:'Пропитайте мох кислотой.',death:'Добавьте яд в источник жизни.',ivy:'Дайте мху взобраться на камень.',moonflower:'Оживите лунный свет.',fireflower:'Вплетите огонь в стебли плюща.',orchid:'Оживите кристалл.',saltplant:'Зародите жизнь в соли.',mandrake:'Замесите глину с ядом.'
}
const tales={lava:'Сердце Голема скрыто в лаве. Охладите её, чтобы добраться до руды.',stone:'В камне проступили жилы металла. Пора вернуть его в огонь.',metal:'Сердце готово. Для тела Голема нужна мягкая глина.',clay:'Вложите сердце в глину. За воротами уже слышны голоса.',golem:'В ваших руках две карты Голема. Соедините их, чтобы страж смог поднять ворота.'}
function migrate(s){
 if(!Array.isArray(s.town)){
  s.town=[s.stage===6?1:0,0,0,0,0]
  s.district=s.stage===6?1:0;s.letters=0
  s.welcome=s.stage===6
  if(s.welcome&&!s.crimson.includes('lava')){
   grant(s,'lava');s.crimson.push('lava');s.foil.lava=true
  }
 }
 if(s.town.length!==districts.length||s.town.some((n,i)=>!Number.isInteger(n)||n<0||n>districts[i].jobs.length)||!Number.isInteger(s.letters)||s.letters<0||s.letters>letters.length||!Number.isInteger(s.district)||s.district<0||s.district>4||s.town[0]!==Number(s.stage===6))throw Error('town')
 const choices=openSites(s)
 if(!choices.includes(s.district))s.district=choices.length===1?choices[0]:0
 return s
}
const complete=(s,i)=>s.town[i]===districts[i].jobs.length
function openSites(s){
 if(!complete(s,0))return []
 if(!complete(s,1))return [1]
 const forks=[2,3].filter(i=>!complete(s,i))
 return forks.length?forks:complete(s,4)?[]:[4]
}
function task(s){
 if(s.stage<6)return districts[0].jobs[0]
 if(complete(s,4)){
 const l=letters[s.letters]
 return l?[l[0],l[1],l[2],'Передать карту',l[3]]:null
 }
 return districts[s.district].jobs[s.town[s.district]]||null
}
function route(s,target){
 const done=new Set(Object.keys(s.ranks)),list=[]
 function visit(id,force=false){
  if(!book[id]||!force&&done.has(id))return
  book[id].pair.forEach(x=>visit(x))
  done.add(id);list.push(id)
 }
 visit(target,true)
 return list
}
// The Golem remembers known recipes. In the city, ingredients are impressions, only deliveries cost copies.
function imprint(s,a,b){
 if(s.stage<6||!s.ranks[a]||!s.ranks[b])return null
 const id=mix[key(a,b)]
 if(!id)return null
 const result=yieldFor(s,id),i=book[id].school,first=!s.ranks[id]
 result.qty+=(s.ranks[id]||1)-1
 Lab.grant(s,id,result.qty);s.made[id]=(s.made[id]||0)+1;s.xp[i]+=result.xp
 if(s.goal===id)s.goal=null
 return {id,first,...result}
}
function useCard(s){
 const job=task(s)
 if(s.stage!==6||!job||!count(s,job[0]))return
 const letter=complete(s,4),i=s.district
 if(!letter&&!openSites(s).includes(i))return
 s.stock[job[0]]--;s.lastJob=job[0]
 if(letter){s.letters++;return {job,letter:true}}
 s.town[i]++
 return finishDistrict(s,i,job)
}
function finishDistrict(s,i,job){
 const won=complete(s,i),prize=won?districts[i].prize:null
 let unlocked=false
 if(prize&&!s.crimson.includes(prize)){
  Lab.grant(s,prize);s.crimson.push(prize);s.foil[prize]=true;unlocked=true
 }
 const options=openSites(s)
 s.district=!won?i:options.length===1?options[0]:0
 return {job,won,prize,unlocked,i}
}
function lift(s){
 if(s.stage!==5||!Lab.upgrade(s,'golem'))return
 s.town[0]=1
 return finishDistrict(s,0,districts[0].jobs[0])
}
Object.assign(Lab,{migrate,districts,letters,openSites,task,route,imprint,useCard,lift,complete,clues,tales})
})()
