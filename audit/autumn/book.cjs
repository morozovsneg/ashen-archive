// UI regression checks only. These isolated saves deliberately exercise late chapters.
// Reading and playthrough notes are separate from DOM and rendering checks.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const E=require('../../next/engine')
const S=require('../../next/storage')
const V=require('../../design/table-lab/veil')
const origin=process.env.ASH_ORIGIN||'http://127.0.0.1:19422'
const key=action=>'[data-desk="'+action+'"]'
const sizes=[[320,568],[390,844],[568,320],[844,390],[768,1024],[1024,768],[1280,800],[1920,1080]]
const ids=E.content.sets.flatMap(s=>s.cards)

function profile(full,amount=1){
  const s=E.create()
  assert.equal(E.craft(s,[{id:'fire',q:0},{id:'earth',q:0}],1).id,'lava')
  s.veil=V.initial()
  s.worldDone=['hearth']
  s.world=true
  s.stock.fire[0]=6
  if(full){
    for(const id of ids){s.stock[id]=[37,11,3,amount];s.records[id]=3;s.seen.add(id)}
    s.worldDone.push('bridge','tower')
    s.thirdUnlocked=true
    s.gold=58
    Object.assign(s.veil,{cleared:27,sparks:6,red:ids.slice(4,11)})
  }
  return {cookies:[],origins:[{origin,localStorage:[{name:S.key,value:S.encode(s,{})}]}]}
}
async function inspectLayout(p){
  return p.locator('.d-shelf').evaluate(panel=>{
    const issues=[],book=panel.querySelector('.b-spread'),frame=book.getBoundingClientRect()
    const bounds=s=>panel.querySelector(s)?.getBoundingClientRect()
    const overlaps=(a,b)=>a&&b&&a.height&&b.height&&a.bottom>b.top+1&&a.top<b.bottom-1&&a.right>b.left+1&&a.left<b.right-1
    if(overlaps(bounds('.panel-header h2'),bounds('#d-find')))issues.push('header')
    if(overlaps(bounds('.b-contents'),bounds('.b-crimson')))issues.push('ribbons')
    if(overlaps(bounds('.b-left p'),bounds('.b-folio')))issues.push('quote')
    if(overlaps(bounds('.b-right h3'),bounds('.b-crimson')))issues.push('heading')
    for(const n of book.querySelectorAll('.b-entry .va-quantity')){
      const r=n.getBoundingClientRect(),card=n.closest('.card').getBoundingClientRect()
      if(r.left<card.left-1||r.right>card.right+1||n.scrollWidth>n.clientWidth+1)issues.push('quantity')
    }
    if(overlaps(bounds('.b-info'),bounds('.b-folio')))issues.push('reward')
    if(frame.bottom>innerHeight+1||frame.top<0||frame.width<240)issues.push('book outside viewport')
    if(panel.scrollWidth>panel.clientWidth+2||panel.scrollHeight>panel.clientHeight+2)issues.push('scroll '+[panel.scrollWidth-panel.clientWidth,panel.scrollHeight-panel.clientHeight].join('/'))
    for(const el of book.querySelectorAll('button,.b-front,.b-left p,.b-line small,.b-entry,.b-info small,.b-left h3,.b-right h3')){
      const r=el.getBoundingClientRect()
      if(!r.height)continue
      const tag=(el.dataset.desk||el.className||el.tagName)+':'+el.innerText.slice(0,20)
      if(r.left<frame.left-1||r.right>frame.right+1||r.bottom>frame.bottom+1||r.top<frame.top-1)issues.push('bounds '+tag)
      if(el.matches('button')){
        const hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2)
        if(!el.contains(hit))issues.push('hit '+tag+' by '+hit?.className)
      }
      if(el.matches('.b-entry')&&(overlaps(r,bounds('.b-info'))||overlaps(r,bounds('.b-right h3'))))issues.push('card '+tag)
    }
    return issues
  })
}

async function garden(browser,width,height,known){
  // The missing entry can be on either of the two incomplete leaves.
  const source=E.create()
  const leaves=E.content.elements.slice(0,16)
  assert.deepEqual(leaves,ids.slice(0,16))
  const next=leaves[known]
  for(const id of leaves.slice(0,known)){
    source.seen.add(id)
    source.stock[id][0]=10
    source.records[id]=0
  }
  if(next==='moss'){
    source.records.earth=2
    source.stock.earth[2]=1
  }
  source.veil=V.initial()
  source.worldDone=['hearth','bridge','tower']
  source.world=true
  source.thirdUnlocked=true
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<600,
    storageState:{cookies:[],origins:[{origin,localStorage:[{name:S.key,value:S.encode(source,{})}]}]}})
  p.setDefaultTimeout(10000)
  const click=selector=>p.locator(selector).first()[width<600?'tap':'click']()
  const trace=[]
  p.on('pageerror',err=>trace.push(err.message))
  const verify=async id=>{
    await p.waitForSelector('.b-guided '+key('hint:'+id))
    assert.deepEqual(await inspectLayout(p),[])
    if(process.env.ASH_SHOTS)await p.screenshot({path:'audit/autumn/book-garden-'+id+'-'+width+'.jpg',animations:'disabled'})
  }
  try{
    await p.goto(origin+'/game.html')
    await p.waitForSelector('body:not(.assets-pending)')
    await click('#nav-world')
    await click('[data-hint=life]')
    await click('[data-w-reveal=life]')
    await click('.w-world '+key('shelf:first:'+next))
    await verify(next)
    assert.ok((await p.locator('.b-caption').textContent()).includes('ещё '+(16-known)+' карт'))
    assert.equal(await p.locator('.b-garden [role=progressbar]').getAttribute('aria-valuenow'),String(known))
    await click('.b-guided '+key('hint:'+next))
    await click('[data-hint-table]')
    if(next==='moss')await click('[data-rank=earth][data-q="2"]')
    for(const id of E.content.recipes.find(row=>row.at(-1)===next).slice(0,-1))await click('[data-hand="'+id+'"]')
    await click('#craft')
    if(next==='moss'){
      await click('[data-mix=use]')
      await p.waitForSelector('.inspector .a-why')
      const advice=await p.locator('.inspector .a-why').allTextContents()
      assert.ok(advice.some(line=>line.includes('2 карты')),advice.join(' '))
    }
    await click('.inspector .close')
    if(next==='moss'){
      await p.waitForSelector('#formula-size.a-focus:enabled')
      assert.equal(await p.locator('.life-announcement').count(),0)
    }
    await click('#nav-atlas')
    await verify(leaves[known+1]||'life')
    if(next==='moss'){
      await click('.b-guided '+key('hint:life'))
      await click('.h-formula summary')
      await click('[data-hint-table]')
      await click('#formula-size')
      for(const id of ['water','moss','energy'])await click('[data-hand="'+id+'"]')
      await click('#craft')
      await click('.inspector .close')
      await click('#nav-atlas')
      await p.waitForSelector('.b-spread [data-plate=life]')
      assert.equal(await p.locator('.b-garden').count(),0)
      assert.deepEqual(await inspectLayout(p),[])
      if(process.env.ASH_SHOTS)await p.screenshot({path:'audit/autumn/book-life-created-'+width+'.jpg',animations:'disabled'})
      await click('.b-caption [data-site=garden]')
      await p.waitForSelector('.w-world [data-site=garden][aria-pressed=true]')
      await click('.w-world .close')
      await click('#nav-atlas')
      assert.equal(await p.locator('.b-to-garden').count(),0)
    }
    await click(key('book:index'))
    await click(key('book:chapter:0'))
    assert.equal(await p.locator('.b-spread .b-garden').count(),0)
    assert.equal(await p.locator('.b-spread .b-rewards button').count(),4)
    assert.deepEqual(trace,[])
    console.log('PASS',width+'×'+height,'garden',next,'→',leaves[known+1]||'life')
  }finally{await p.close()}
}

async function boundaries(browser){
  const state=profile(true,15555)
  const p=await browser.newPage({storageState:state,reducedMotion:'reduce'})
  const dimensions=[[320,480],[320,520],[360,640],[375,667],[480,320],[540,720],[600,600],[640,480],[667,375],[720,640],[741,1024],[740,740],[830,450],[980,540],[568,320],[844,390],[390,844],[1280,800]]
  try{
    await p.goto(origin+'/game.html')
    await p.waitForSelector('body:not(.assets-pending)')
    await p.locator('#nav-atlas').click()
    for(const [width,height] of dimensions){
      await p.setViewportSize({width,height})
      for(const action of ['book:index','book:chapter:6','book:index','book:chapter:9']){
        await p.locator(key(action)).click()
        const issues=await inspectLayout(p)
        assert.deepEqual(issues,[],width+'×'+height+' '+action+' '+JSON.stringify(issues))
      }
    }
    console.log('PASS',dimensions.length,'resizes with five-digit stock')
  }finally{await p.close()}
}
async function swipe(p,forward){
  // Use Chromium's own touch input path, including the browser's default pan handling.
  const cdp=await p.context().newCDPSession(p)
  try{
    const box=await p.locator('.b-spread').boundingBox()
    for(let i=0;i<6;i++){
      const x=box.x+box.width*(forward ? .77-i*.1 : .27+i*.1)
      const y=box.y+box.height*.52
      await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x,y}]})
    }
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }finally{await cdp.detach()}
}
async function check(browser,width,height,full){
  const touch=width<1000
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,storageState:profile(full),
    reducedMotion:width===1280||width===390?'no-preference':'reduce'})
  const issues=[]
  p.setDefaultTimeout(10000)
  p.on('pageerror',err=>issues.push('JS: '+err.message))
  const click=selector=>p.locator(selector).first()[touch?'tap':'click']()
  const act=k=>click(key(k))
  const settled=()=>p.waitForSelector('.b-turn',{state:'detached'})
  const frame=async (label,save=true)=>{
    await settled()
    const notes=await inspectLayout(p)
    if(notes.length)issues.push([label,...notes])
    if(process.env.ASH_SHOTS&&(save||notes.length))await p.screenshot({path:'audit/autumn/book-'+label+'-'+width+'.jpg',animations:'disabled'})
  }
  let unblock,texture
  try{
    if(!full){
      texture=new Promise(done=>{unblock=done})
      await p.route('**/vellum.webp*',async route=>{await texture;await route.continue()})
    }
    await p.goto(origin+'/game.html',{waitUntil:'domcontentloaded'})
    await p.waitForSelector('body:not(.assets-pending)')
    await p.evaluate(()=>document.fonts.ready)
    await click('#nav-atlas')
    await p.waitForSelector('.b-spread .b-entry')
    assert.equal(await p.locator('.d-shelf select,.d-shelf .d-tabs').count(),0)
    if(!full){
      await frame('pending')
      assert.equal(await p.locator('.b-spread .b-left p').textContent(),await p.evaluate(()=>AshStory.lore.fire))
      assert.equal(await p.locator('.b-spread .card').last().isVisible(),true)
      unblock()
      await p.waitForLoadState('load')
      await frame('ready')
      await act('nextPage')
      await frame('mysteries')
      if(width===390){
        await swipe(p,true)
        await settled()
        assert.equal(await p.locator('.b-spread .b-right h3').textContent(),E.content.sets[2].name)
        await swipe(p,false)
        await settled()
        assert.equal(await p.locator('.b-spread .b-right h3').textContent(),E.content.sets[1].name)
      }
      const hint=p.locator('.b-spread .b-locked').first()
      const name=await hint.getAttribute('aria-label')
      await hint[touch?'tap':'click']()
      await p.waitForSelector('.hint-panel')
      await click('.close')
      assert.equal(await p.locator('.b-spread .b-locked').first().getAttribute('aria-label'),name)
      assert.equal(await p.locator('.b-spread [data-plate]').count(),1)
      await act('book:red')
      await frame('empty-appendix')
      assert.equal(await p.locator('.b-spread .b-seal').count(),1)
      await act('book:red')
      await frame('restored',false)
      assert.equal(await p.locator('.b-spread [data-plate=lava]').count(),1)
      await p.getByRole('searchbox',{name:'Поиск карт в Атласе'}).fill('драко')
      await frame('empty-search')
      assert.equal(await p.locator('.b-locked,.b-entry').count(),0)
      await p.getByRole('searchbox',{name:'Поиск карт в Атласе'}).fill('Дракон')
      await frame('locked-match')
      await act('hint:dragon')
      await click('.close')
      assert.equal(await p.getByRole('searchbox',{name:'Поиск карт в Атласе'}).inputValue(),'Дракон')
      await p.getByRole('searchbox',{name:'Поиск карт в Атласе'}).press('Escape')
      await p.waitForSelector('.b-spread [data-plate=lava]')
      await act('book:index')
      await frame('contents')
      await act('book:chapter:9')
      await frame('locked')
      if(width===1280){
        await act('book:index')
        await act('book:chapter:0')
        await settled()
        await p.locator(key('book:index')).press('Enter')
        await settled()
        assert.equal(await p.locator('.b-here:focus').count(),1)
        await p.keyboard.press('Enter')
        await settled()
        assert.equal(await p.locator(key('look:fire')+':focus').count(),1)
        const air=await p.locator(key('look:air')).boundingBox()
        await p.mouse.move(air.x+air.width/2,air.y+air.height/2)
        await p.waitForSelector('.b-front '+key('hero:air'))
        await p.keyboard.press('ArrowRight')
        await settled()
        await p.keyboard.press('ArrowLeft')
        await settled()
        assert.equal(await p.locator('.b-front '+key('hero:fire')).count(),1)
        await click('.close')
        await click('#nav-world')
        await click('[data-site=hearth]')
        await click('[data-site-story=hearth]')
        await p.mouse.move(air.x+air.width/2,air.y+air.height/2)
        await p.getByRole('button',{name:'К повышению'}).press('Enter')
        await frame('guided')
        assert.equal(await p.locator('.b-guided [data-desk="look:fire"]').count(),1)
        assert.equal(await p.locator('.b-front [data-desk="hero:fire"]').count(),1)
        await act('look:fire')
        await click('[data-promote=fire]')
        await click('[data-promotion-submit="0"]')
        await p.waitForSelector('.a-promoted')
        await click('.close')
        await frame('promoted')
        assert.equal(await p.locator('.b-spread [data-plate=fire] .rank-mark').textContent(),'II')
        assert.equal(await p.locator('.b-spread [data-plate=fire] .va-quantity').textContent(),'1')
      }
    }else{
      await frame('complete')
      await act('book:index')
      await frame('complete-index')
      await act('book:chapter:0')
      for(const [index,set] of E.content.sets.entries()){
        if(index)await act('nextPage')
        const main=p.locator('.b-spread')
        assert.equal(await main.locator('.b-right h3').textContent(),set.name)
        assert.deepEqual(await main.locator('.b-grid .va-quantity').allTextContents(),set.cards.map(()=>'1'))
        assert.equal(await main.locator('.b-up').count(),0)
        await act('reward:3')
        await frame('chapter-'+(index+1),[3,6,9].includes(index))
        assert.ok((await main.locator('.b-info small').textContent()).includes(E.bonusText(set,3)))
      }
      await act('nextPage')
      await frame('imprints')
      assert.equal(await p.locator('.b-spread .b-entry').count(),6)
      const voice=await p.evaluate(()=>AshStory.whispers.lava)
      assert.equal(await p.locator('.b-spread .b-memory').textContent(),voice)
      await act('look:lava')
      assert.equal(await p.locator('.inspector .a-voice').textContent(),voice)
      await click('.close')
      assert.equal(await p.locator('.b-crimson').getAttribute('aria-pressed'),'true')
      await act('nextPage')
      await frame('last-imprint')
      assert.equal(await p.locator('.b-spread .b-entry').count(),1)
      assert.equal(await p.locator('.b-next').isDisabled(),true)
      const search=p.getByRole('searchbox',{name:'Поиск карт в Атласе'})
      await search.fill('леД')
      assert.equal(await p.locator('.b-spread [data-plate=ice]').count(),1)
      await search.fill('Лава')
      await act('look:lava')
      await click('.close')
      assert.equal(await search.inputValue(),'Лава')
      await act('book:return')
      await settled()
      assert.equal(await p.locator('.b-next').isDisabled(),true)
      await search.fill('а')
      await act('nextPage')
      await frame('search')
      await act('book:index')
      assert.equal(await search.inputValue(),'')
      await act('book:chapter:6')
      await frame('chapter-jump',false)
      await act('book:red')
      await act('shelf:known')
      await frame('choose-imprint')
      assert.equal(await p.locator('.b-guided').count(),0)
      await act('look:fire')
      await p.waitForSelector('.e-print summary')
      assert.equal(await p.evaluate(()=>TableLab.snapshot().veil.sparks),6)
    }
  }finally{unblock?.();await p.close()}
  if(issues.length)console.error(width,full,JSON.stringify(issues))
  else console.log('PASS',width+'×'+height,full?'late chapters':'opening chapters')
  return issues
}
;(async()=>{
  const browser=await chromium.launch({channel:process.env.ASH_CHANNEL||'msedge'})
  try{
    const failures=[]
    for(const [w,h] of sizes){
      if(process.env.ASH_SIZE&&!process.env.ASH_SIZE.split(',').includes(String(w)))continue
      for(const full of [false,true])failures.push(...await check(browser,w,h,full))
      if(w===1280||w===320)await garden(browser,w,h,6)
      if(w===390||w===568)await garden(browser,w,h,15)
    }
    assert.equal(failures.length,0,'layout or script errors')
    if(process.env.ASH_BOUNDARIES)await boundaries(browser)
  }finally{await browser.close()}
})()
