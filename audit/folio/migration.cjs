const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const E=require('../../next/engine')
const S=require('../../next/storage')
const V=require('../../design/table-lab/veil')
async function run(b,rich){
 const s=E.create()
 if(rich){
  for(const id of Object.keys(s.stock)){s.seen.add(id);s.stock[id]=[4,3,2,1];s.records[id]=3}
  s.gold=141;s.worldDone=['hearth','bridge','tower'];s.thirdUnlocked=true;s.world=true
  s.sources=[{id:'fire',q:3,progress:.4,bank:1},{id:'earth',q:1,progress:0,bank:2}]
  s.veil=V.initial();s.veil.cleared=7
 }else{
  s.tutorial={step:2,tierHint:false,inputs:[{id:'fire',q:0},null],batch:1}
 }
 const p=await b.newPage({storageState:{cookies:[],origins:[{origin:'http://127.0.0.1:19422',localStorage:[{name:S.key,value:S.encode(s,{})}]}]},viewport:rich?{width:390,height:844}:{width:360,height:720}})
 p.setDefaultTimeout(7000)
 p.on('pageerror',e=>{console.error(e);process.exitCode=1})
 const hit=async k=>p.locator('[data-veil="'+k+'"]').first().click()
 const snap=()=>p.evaluate(()=>TableLab.snapshot())
 await p.goto('http://127.0.0.1:19422/game.html')
 await p.waitForFunction(()=>window.TableLab)
 await p.waitForLoadState('load')
 await p.waitForSelector('body:not(.assets-pending)')
 assert.equal((await snap()).tutorial,null)
 assert.equal((await snap()).sources.length,2)
 if(rich){
  assert.equal((await snap()).gold,141)
  await p.screenshot({path:'audit/folio/rich.jpg'})
  await p.fill('#d-search','Камень')
  assert.equal(await p.locator('.stack:visible').count(),1)
  await p.click('[data-desk="switch:stone"]')
  await p.click('[data-mobile-rank][data-rank="stone"][data-q="2"]')
  await p.waitForSelector('[data-hand="stone"][data-q="2"]')
  await p.fill('#d-search','')
  await p.click('#nav-table')
  await p.screenshot({path:'audit/folio/large.jpg'})
  await hit('filter:1')
  for(const id of ['earth','clay','stone']){await hit('rank:'+id+':3');await hit('choose:'+id+':3')}
  await hit('start')
  // The hand keeps the visual order of preparation, independent of click order.
  const earthIV=(await snap()).veil.run.hand.findIndex(c=>c.id==='earth'&&c.q===3)
  assert(earthIV>=0,'Earth IV must be in the hand')
  await hit('aim:'+earthIV);await hit('play')
  await p.reload()
  await p.waitForSelector('body:not(.assets-pending)')
  const restored=await snap()
  assert.equal(restored.veil.run.turn,1)
  assert.deepEqual(restored.veil.run.played,[{id:'earth',q:3}])
  assert.deepEqual([restored.stock.earth[3],restored.stock.clay[3],restored.stock.stone[3]],[0,1,1])
  await p.click('#nav-table')
  await hit('retreat');await hit('abandon')
  assert.equal((await snap()).stock.earth[3],0)
  assert.equal((await snap()).stock.stone[3],1)
 }else{
  assert.equal((await snap()).stock.fire[0],3)
  await p.locator('[data-hand=fire]').dragTo(p.locator('[data-hand=water]'))

  await p.click('#craft');await p.waitForSelector('.inspector')
  assert((await snap()).seen.includes('steam'))
 }
 await p.close();console.log('PASS',rich?'large ranked album, save, retreat':'old tutorial, drag, discovery')
}
;(async()=>{const b=await chromium.launch({channel:'msedge'});try{await run(b,true);await run(b,false)}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
