// Browser checks for old saves and decisions which deliberately sacrifice a run.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const E=require('../../next/engine')
const S=require('../../next/storage')
const V=require('../../design/table-lab/veil')
const origin=process.env.ASH_ORIGIN||'http://127.0.0.1:19422'
const deck=['fire','earth','air','water','lava'].map(id=>({id,q:0}))
const index=(s,id)=>s.veil.run.hand.findIndex(c=>c.id===id)
function start(){
  const s=E.create()
  assert.equal(E.craft(s,[deck[0],deck[1]],1).id,'lava')
  s.veil=V.initial()
  s.sources=[{id:'fire',q:0,bank:0,progress:0},{id:'earth',q:0,bank:0,progress:0}]
  return s
}
async function check(browser,width,height,prepare,run){
  const s=start()
  prepare(s)
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<600,
    storageState:{cookies:[],origins:[{origin,localStorage:[{name:S.key,value:S.encode(s,{})}]}]}})
  page.setDefaultTimeout(11000)
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  const click=q=>page.locator(q).first()[width<600?'tap':'click']()
  const v=key=>click('[data-veil="'+key+'"]')
  const snap=()=>page.evaluate(()=>TableLab.snapshot())
  const select=async id=>v('aim:'+index(await snap(),id))
  const text=()=>page.locator('.panel').innerText()
  const shot=async label=>{
    if(process.env.ASH_SHOTS)await page.screenshot({path:'audit/autumn/battle-'+label+'-'+width+'.jpg',animations:'disabled'})
    const over=await page.locator('.panel').evaluate(el=>el.scrollWidth-el.clientWidth)
    assert(over<=2)
  }
  try{
    await page.goto(origin+'/game.html')
    await page.waitForSelector('body:not(.assets-pending)')
    await click('#nav-table')
    await run({page,click,v,snap,select,text,shot})
    assert.deepEqual(errors,[])
  }finally{await page.close()}
}
async function settlement(browser,w,h){
  await check(browser,w,h,s=>{
    s.worldDone=['hearth','bridge','tower'];s.world=true;s.thirdUnlocked=true
    s.veil.cleared=7;s.veil.sparks=2;s.veil.deck=deck
    s.veil.run={phase:'camp',hand:deck.slice(2),turn:2,wind:0,hp:0,wins:2,light:5,
      played:[deck[4],deck[0],deck[2],deck[0]],rests:0}
  },async({page,v,snap,click,text,shot})=>{
    const balance=()=>page.locator('.va-sparks>span').textContent()
    assert.equal(await balance(),'2 искры')
    assert.equal((await snap()).veil.sparks,2,'Camp winnings are pending')
    await v('prize')
    assert.match(await text(),/останется в запасе/i)
    await v('take:0')
    assert.equal(await balance(),'+2 искры · теперь 4')
    assert.equal((await snap()).veil.sparks,4)
    assert.match(await text(),/за 3 искры/i)
    await shot('balance')
    await click('[data-desk="shelf:known"]')
    await click('[data-desk="look:fire"]')
    await click('.e-print summary')
    const print=await page.locator('.e-print').innerText()
    assert.match(print,/останется в запасе/i)
    assert.doesNotMatch(print,/останется в руке/i)
    await click('.e-print [data-desk^="imprint:fire:"]')
    const done=await snap()
    assert.equal(done.veil.sparks,1)
    assert.deepEqual(done.veil.red,['lava','fire'])
  })
  console.log('PASS',w,'pending sparks, paid balance and Atlas imprint')
}
async function verify(browser,w,h){
  await check(browser,w,h,s=>{
    // Exact shape of a 5.8 run: the previous opening fire received a +2 bonus.
    s.veil.deck=deck
    s.stock.fire[0]--
    s.veil.run={phase:'battle',hand:deck.slice(1),turn:1,wind:0,hp:4,wins:0,light:4,played:[deck[0]],rests:0}
  },async({page,v,snap,select,text,shot})=>{
    const resumed=(await snap()).veil.run
    assert.deepEqual([resumed.turn,resumed.light,resumed.hp],[1,4,4])
    if(w>=600){
      const choice='aim:'+index(await snap(),'air')
      const button=page.locator('[data-veil="'+choice+'"]')
      await button.focus()
      await page.keyboard.press('Enter')
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.veil),choice,'Keyboard focus must remain on the card')
    }else await select('air')
    assert.match(await text(),/попробуй защиту/i)
    await shot('danger')
    await v('guard')
    assert.doesNotMatch(await text(),/Лампа погаснет/)
    await shot('guard')
    assert.deepEqual((await snap()).veil.run,resumed)
    await v('guard')
    await v('play')
    assert.equal((await snap()).veil.run.phase,'lost')
    await v('abandon')
    assert.equal((await snap()).veil.run,null)
    assert.equal((await snap()).veil.sparks,0)
  })
  await check(browser,w,h,s=>{
    assert(V.enter(s,deck))
    for(const id of ['lava','fire'])V.play(s,index(s,id))
    assert.equal(s.veil.run.phase,'camp')
  },async({v,snap,text,shot})=>{
    const before=(await snap()).veil.run
    assert.match(await text(),/трёх боёв/i)
    assert.match(await text(),/не сгорает/i)
    await v('deeper')
    await v('choose:fire:0')
    assert.match(await text(),/забери добычу/i)
    await shot('impossible')
    await v('open')
    assert.deepEqual((await snap()).veil.run,before)
    await v('prize')
    await v('take:0')
    assert.equal((await snap()).veil.sparks,1)
  })
  await check(browser,w,h,s=>{
    s.veil.cleared=9;s.veil.sparks=3;s.veil.tips=false
    s.veil.red=['lava']
  },async({page,v,snap,select,text,shot})=>{
    assert.match(await text(),/отражение/i)
    assert.match(await text(),/опять принёс весну/i)
    await v('start')
    assert(!await page.locator('.va-teaching').count())
    await select('lava')
    assert.match(await text(),/Багровая карта не сгорит/)
    await v('play')
    assert.equal((await snap()).stock.lava[0],1)
    await v('retreat')
    await v('open')
    assert.equal((await snap()).veil.run.turn,1)
    await v('retreat')
    await shot('retreat')
    await v('abandon')
    assert.equal((await snap()).veil.run,null)
    assert.equal((await snap()).veil.sparks,3)
    assert.equal((await snap()).veil.cleared,9)
  })
  // Recreate the sixth guardian from the playtest diary without revealing a solution.
  await check(browser,w,h,s=>{
    const hand=['energy','water','lava','fire','earth'].map((id,i)=>({id,q:[3,1,1,2,1][i]}))
    s.veil.cleared=5;s.veil.red=['energy'];s.veil.deck=hand;s.q={}
    s.worldDone=['hearth','bridge','tower'];s.thirdUnlocked=true;s.world=true
    for(const c of hand){s.seen.add(c.id);s.stock[c.id][c.q]=4;s.records[c.id]=c.q;s.q[c.id]=c.q}
  },async({v,snap,select,text,shot})=>{
    assert.match(await text(),/после Ветра и Пламя после Влаги либо Пламени/)
    await shot('singer')
    await v('start')
    await select('energy')
    assert.match(await text(),/Песня вдвое ослабит удар/)
    await shot('singer-opening')
    await v('play')
    await select('water')
    await v('guard')
    await v('play')
    await select('lava')
    assert.match(await text(),/Комбо обойдёт песню/)
    await shot('singer-flame')
    await v('play')
    await select('fire')
    await v('play')
    assert.equal((await snap()).veil.run.phase,'camp')
  })
  for(const allRed of [false,true])await check(browser,w,h,s=>{
    s.veil.cleared=9;s.veil.sparks=3
    s.veil.red=allRed?['lava','fire','air']:['lava']
    s.veil.deck=deck
    s.veil.run={phase:'camp',hand:deck.slice(2),turn:2,wind:0,hp:0,wins:2,light:5,
      played:[deck[4],deck[0],deck[2],deck[0]],rests:0}
  },async({v,snap,text,shot})=>{
    const before=await snap()
    if(allRed)assert.match(await text(),/уже багровые/i)
    else assert.match(await text(),/выбрать оттиск/i)
    await v('prize')
    if(allRed)assert.match(await text(),/уже багровые/i)
    else assert.match(await text(),/только копии/i)
    await shot(allRed?'duplicates':'marked')
    await v('take:0')
    assert.match(await text(),/добыча получена/i)
    const after=await snap()
    assert.deepEqual(after.veil.red,before.veil.red)
    assert.equal(after.stock.lava[0],before.stock.lava[0]+2)
    assert.equal(after.veil.sparks,before.veil.sparks+2)
  })
  console.log('PASS',w,'5.8 resume, cancelled guard, loss, safe return, repeat, retreat, sixth guardian, duplicate imprints')
}
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
   for(const [w,h] of [[320,640],[390,844],[1280,800]]){
     await settlement(browser,w,h)
     if(!process.argv.includes('--settlement'))await verify(browser,w,h)
   }
 }finally{await browser.close()}
})()
