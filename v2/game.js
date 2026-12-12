/* Rules shared by the browser and the deterministic campaign checks. */
(function(root, factory) {
  if(typeof module==='object') module.exports=factory(require('../next/content.js'))
  else root.Archive=factory(root.NextContent)
})(globalThis, function(C) {
  'use strict'
  // A few inherited riddles described ingredients from an earlier recipe draft.
  const hints={...C.hints,
    'ember-spirit':'Разбуди уголь пламенем там, где оборвалась жизнь.',
    'dust-spirit':'Вложи чистую силу в прах, который остался после смерти.',
    'ice-spirit':'Сомкни ледяные грани вокруг последнего вздоха.',
    'thunder-spirit':'Что останется от небесного разряда, если он встретит смерть?',
    'star-spirit':'Притяни ночное светило к порогу смерти.',
    'aurora-spirit':'Пропусти чистую силу через прозрачные грани у порога смерти.',
    ivy:'Дай жизнь холодному камню в объятиях тумана.',
    moonflower:'Отражение луны в воде просит дать ему жизнь.',
    orchid:'Во влажной дымке жизнь прорастает из прозрачного кристалла.',
    mandrake:'Слепи корень из глины, дай ему жизнь и напои ядом.'
  }
  const ids=Object.keys(C.names), base=ids.slice(0,4)
  const forces=['Жар','Опора','Эхо']
  const groups={root:'Начала',matter:'Материя',beast:'Существа',spirit:'Духи',herb:'Растения'}
  function family(id){
    if(base.includes(id)) return 'root'
    if(C.creatures.includes(id)) return 'beast'
    if(C.spirits.includes(id)) return 'spirit'
    if(C.plants.includes(id)) return 'herb'
    return 'matter'
  }
  // Heat, foundation, echo. The letter following the trigger is the bonus axis.
  const specs={
    fire:'200 first H',earth:'020 fire O',water:'011 earth E',air:'002 last E',
    lava:'310 water O',steam:'102 first H',energy:'201 last H',clay:'030 water O',
    dust:'012 air H',mist:'003 earth O',stone:'040 first O',metal:'220 fire H',
    lightning:'302 last E',brick:'130 middle O',cloud:'013 air E',moss:'031 water E',
    life:'122 last O',golem:'150 first O',dragon:'501 life E',phoenix:'402 last H',
    sylph:'015 first E',leviathan:'042 water O',dryad:'141 herb O',chimera:'222 mixed H',
    wisp:'204 middle E',crystal:'022 first E',coal:'310 last H',sulfur:'301 fire E',
    copper:'230 middle O',magnet:'023 metal H',gold:'221 mixed E',acid:'212 first H',
    ice:'032 last O',salt:'121 water O',sea:'024 first E',silver:'123 middle E',
    moon:'105 last E',poison:'312 herb H',death:'213 first E',
    'ember-spirit':'511 last H','dust-spirit':'214 first O','wind-spirit':'106 middle E',
    'ice-spirit':'052 first O','thunder-spirit':'403 last E',drowned:'034 mixed O',
    'salt-spirit':'142 sea E','rust-spirit':'250 middle H','star-spirit':'205 moon E',
    'aurora-spirit':'124 last H',ivy:'041 stone O',moonflower:'014 last E',
    fireflower:'410 first H',orchid:'123 mixed O',saltplant:'132 middle E',mandrake:'321 last O'
  }
  const axes='HOE'
  const cards={}
  for(const id of ids){
    const [digits,when,axis]=specs[id].split(' ')
    const bonus=axes.indexOf(axis)
    const amount=base.includes(id)?1:2
    const clause=({first:'в начале',middle:'в центре тройки',last:'в конце',mixed:'три разных типа',
      herb:'есть растение'})[when]||('рядом · '+C.names[when])
    cards[id]={id,group:family(id),stats:[...digits].map(Number),when,bonus,amount,clause}
  }
  // Relics are equipment, not extra cards. Only one can be carried per trial.
  const relics=[
    ['kiln','Печь странника','brick golem','020'],
    ['sun','Сердце солнца','dragon phoenix fireflower','300'],
    ['tide','Якорь прилива','leviathan drowned saltplant','030'],
    ['flute','Флейта ветров','sylph wind-spirit dust-spirit','003'],
    ['garden','Венок памяти','dryad ivy moonflower','012'],
    ['lantern','Фонарь сумерек','chimera wisp mandrake','201'],
    ['bell','Грозовой колокол','gold thunder-spirit rust-spirit','210'],
    ['prism','Ночная призма','star-spirit aurora-spirit orchid','102'],
    ['shell','Осколок зимы','ice-spirit salt-spirit ember-spirit','021']
  ].map(([id,name,inputs,digits])=>({id,name,inputs:inputs.split(' '),stats:[...digits].map(Number)}))
  const names={...C.names,...Object.fromEntries(relics.map(r=>[r.id,r.name]))}
  const formulas=[...C.recipes.map(r=>({id:r.at(-1),inputs:r.slice(0,-1)})),...relics]
  const recipe=Object.fromEntries(formulas.map(r=>[r.id,r]))
  const siteRules=[
    [['Разжечь очаг','320']],
    [['Укрепить пролёт','151','matter']],
    [['Зажечь звезду','403'],['Направить свет','025','matter']],
    [['Отвести воду','052'],['Пробудить семя','234','life']],
    [['Собрать дождь','036'],['Поднять ведро','341']],
    [['Согреть землю','451'],['Вырастить побег','044','herb']],
    [['Возвести стены','172'],['Позвать зверя','533','beast']],
    [['Раскрыть бутоны','155','herb'],['Найти тропу','353','beast']],
    [['Перейти порог','326','death'],['Встретить стража','542','spirit']],
    [['Усмирить море','065','sea'],['Разбудить колокол','346','spirit']],
    [['Отлить оправу','461','gold'],['Вернуть звёзды','238','spirit']],
    [['Сшить страницы','464','herb'],['Назвать мир','557','spirit']]
  ]
  const sites=C.world.map((site,i)=>({...site,art:['dragon','mist','cloud','moss','water','life','golem','dryad','stone','leviathan','sylph','phoenix'][i],rounds:siteRules[i].map(([label,nums,need])=>({
    label,target:[...nums].map(Number),need,limit:i===0?2:3
  }))}))
  // Restored places lend six memories for one exact, order-sensitive puzzle.
  const echoes=[
    ['water air fire earth steam lava',2,3,3],
    ['energy mist clay air dust cloud',2,1,9],
    ['metal stone lightning cloud brick crystal',4,11,4],
    ['life moss water ivy earth dryad',1,8,6],
    ['water sea salt air leviathan wisp',2,2,15],
    ['orchid saltplant mandrake moonflower fireflower ivy',10,8,5],
    ['golem chimera phoenix dragon sylph life',7,11,5],
    ['coal sulfur poison death gold acid',10,2,6],
    ['dust-spirit ember-spirit wind-spirit ice-spirit thunder-spirit death',10,4,13],
    ['drowned salt-spirit rust-spirit copper ice sea',1,11,12],
    ['silver moon magnet star-spirit aurora-spirit crystal',2,4,16],
    ['dragon phoenix leviathan life death mist',8,5,10]
  ].map(([pool,...target])=>({pool:pool.split(' '),target,label:'Точное совпадение',limit:3}))
  const endings=[
    ['Остаться хранителем','Ты ставишь в зале ещё один стол. Под утро на нём лежат четыре карты. У дверей ждёт ребёнок и спрашивает, можно ли взять Огонь. На этот раз ты говоришь «да».'],
    ['Отпустить мир','Ты выносишь последнюю страницу на ветер. У реки кто-то разводит огонь без твоей помощи. Когда ты оглядываешься, вместо Архива за спиной шумит лес.'],
    ['Вернуть своё имя','Девять реликвий ложатся в углубления на обложке. Твоя ладонь совпадает со знаком на небе. Ты вспоминаешь, кто стёр твоё имя и зачем. Это был ты. Теперь тебе есть что написать на первой странице.']
  ]
  function fresh(){return {version:2,known:[...base],relics:[],equipped:null,done:0,spent:[],perfect:[],endings:[],active:null,echo:false,solved:[]}}
  const owns=(s,id)=>s.known.includes(id)||s.relics.includes(id)
  function match(inputs){
    return formulas.find(r=>r.inputs.length===inputs.length&&r.inputs.every(id=>inputs.includes(id)))
  }
  function craft(s,inputs){
    const r=match(inputs)
    if(!r||owns(s,r.id)||!inputs.every(id=>s.known.includes(id)))return false
    if(cards[r.id])s.known.push(r.id)
    else {s.relics.push(r.id);if(!s.equipped)s.equipped=r.id}
    return r.id
  }
  function nextStep(s,id){
    if(owns(s,id)||!Object.hasOwn(recipe,id))return null
    const missing=recipe[id].inputs.find(x=>!owns(s,x))
    return missing?nextStep(s,missing):recipe[id]
  }
  function triggered(list,id,i){
    const w=cards[id].when
    switch(w){
      case 'first':return i===0
      case 'last':return i>0&&i===list.length-1
      case 'middle':return i===1&&list.length===3
      case 'mixed':return new Set(list.map(family)).size===3
      case 'herb':return list.some(x=>family(x)==='herb')
      default:return list[i-1]===w||list[i+1]===w
    }
  }
  const index=s=>s.active??s.done
  const trial=s=>s.echo?echoes[s.active]:sites[index(s)]?.rounds[s.spent.length?1:0]
  function score(s,list){
    const t=trial(s), value=[0,0,0], fired=[]
    if(!t||list.length>t.limit||new Set(list).size!==list.length||
       list.some(id=>!(t.pool||s.known).includes(id)||s.spent.includes(id)))return null
    list.forEach((id,i)=>{
      const c=cards[id]
      c.stats.forEach((n,j)=>value[j]+=n)
      if(triggered(list,id,i)){value[c.bonus]+=c.amount;fired.push(id)}
    })
    if(!s.echo&&s.equipped) recipe[s.equipped].stats.forEach((n,i)=>value[i]+=n)
    const met=!t.need||list.some(id=>id===t.need||family(id)===t.need)
    const ok=s.echo?list.length===3&&value.every((n,i)=>n===t.target[i]):
      met&&list.length>=2&&value.every((n,i)=>n>=t.target[i])
    return {value,fired,met,ok}
  }
  function play(s,list){
    if(!score(s,list)?.ok)return false
    const i=index(s)
    if(s.echo){
      if(!s.solved.includes(i))s.solved.push(i)
      restart(s)
      return 'echo'
    }
    if(sites[i].rounds.length===2&&!s.spent.length){
      s.spent=[...list];s.assisted=!!s.equipped
      return 'round'
    }
    if(!s.assisted&&!s.equipped&&!s.perfect.includes(i))s.perfect.push(i)
    if(i===s.done)s.done++
    s.spent=[];s.assisted=false;s.active=null
    return 'site'
  }
  function restart(s,idx=null,echo=false){
    if(echo&&idx===null)return false
    if(idx!==null&&(!Number.isInteger(idx)||idx<0||idx>=s.done))return false
    s.spent=[];s.assisted=false;s.active=idx;s.echo=echo
    return true
  }
  function finish(s,n){
    if(s.done!==sites.length||![0,1,2].includes(n)||n===2&&s.relics.length!==relics.length)return false
    if(!s.endings.includes(n))s.endings.push(n)
    return true
  }
  // Find a legal party, preferring fewer cards. Used only on explicit request.
  function solve(s){
    const t=trial(s),pool=(t?.pool||s.known).filter(id=>!s.spent.includes(id))
    if(!t)return null
    for(let n=2;n<=t.limit;n++){
      for(const a of pool)for(const b of pool){
        if(a===b)continue
        if(n===2){if(score(s,[a,b]).ok)return [a,b];continue}
        for(const c of pool)if(c!==a&&c!==b&&score(s,[a,b,c]).ok)return [a,b,c]
      }
    }
    return null
  }
  function restore(raw){
    const s=JSON.parse(raw)
    const subset=(arr,all)=>Array.isArray(arr)&&arr.length<=all.length&&new Set(arr).size===arr.length&&arr.every(x=>all.includes(x))
    const invalid=()=>{throw new Error('Файл не является сохранением «Пепельного архива» v2.')}
    if(!s||s.version!==2||!subset(s.known,ids)||!base.every(x=>s.known.includes(x))||
      !subset(s.relics,relics.map(r=>r.id))||s.equipped!==null&&!s.relics.includes(s.equipped)||
      !Number.isInteger(s.done)||s.done<0||s.done>sites.length||
      s.active!==null&&(!Number.isInteger(s.active)||s.active<0||s.active>=s.done)||
      typeof s.echo!=='boolean'||s.echo&&(s.active===null||s.spent?.length>0)||
      !subset(s.solved,sites.slice(0,s.done).map((_,i)=>i))||
      !subset(s.perfect,sites.slice(0,s.done).map((_,i)=>i))||
      !subset(s.endings,s.done===sites.length?(s.relics.length===relics.length?[0,1,2]:[0,1]):[])||
      !subset(s.spent,s.known)||s.spent.length>3||s.spent.length&&(!trial(s)||s.spent.length<2)||
      s.assisted!==undefined&&typeof s.assisted!=='boolean')invalid()
    for(const id of [...s.known,...s.relics])if(recipe[id]&&!recipe[id].inputs.every(x=>owns(s,x)))invalid()
    return Object.fromEntries([...Object.keys(fresh()),'assisted'].map(k=>[k,s[k]]))
  }
  return {C,echoes,hints,ids,base,cards,forces,groups,family,relics,names,formulas,recipe,sites,endings,
    fresh,owns,match,craft,nextStep,index,trial,score,play,restart,finish,solve,restore}
})