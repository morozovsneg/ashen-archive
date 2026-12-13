// Complete the sixth leaf in a late campaign and inspect its longest result.
const E=require('../../next/engine')
const S=require('../../next/storage')
const V=require('../../design/table-lab/veil')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const origin=process.env.ASH_ORIGIN||'http://127.0.0.1:19422'
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 try{
  const s=E.create()
  for(const id of E.content.sets.slice(0,6).flatMap(set=>set.cards)){
    if(id==='thunder-spirit')continue
    s.seen.add(id);s.records[id]=0;s.stock[id]=[1,0,0,0]
  }
  for(const id of ['death','lightning']){
    s.seen.add(id);s.records[id]=2;s.stock[id]=[0,0,3,0]
  }
  s.worldDone=E.content.world.map(p=>p.id);s.world=true;s.thirdUnlocked=true
  s.lifeGuideSeen=s.formulaSizeSeen=s.mixedRanksSeen=true
  s.veil={...V.initial(),cleared:9,sparks:3}
  const p=await b.newPage({viewport:{width:1366,height:768},storageState:{cookies:[],origins:[{origin,localStorage:[{name:S.key,value:S.encode(s,{})}]}]}})
  p.setDefaultTimeout(7500)
  await p.goto(origin+'/game.html')
  for(const id of ['death','lightning'])await p.click('[data-hand="'+id+'"]')
  await p.click('#craft')
  await p.waitForTimeout(1400)
  if(await p.locator('[data-mix=use]').isVisible())await p.click('[data-mix=use]')
  console.log((await p.locator('body').innerText()).slice(-345))
  await p.waitForSelector('.a-seal')
  await p.waitForTimeout(700)
  for(const [width,height] of [[1366,768],[1280,720],[1024,768],[1440,900],[390,844],[360,740],[320,568],[844,390]]){
    await p.setViewportSize({width,height})
    await p.waitForTimeout(320)
    const details=await p.locator('.inspect-details').evaluate(d=>{
      const r=d.getBoundingClientRect(),a=d.querySelector('.panel-actions').getBoundingClientRect()
      return [d.clientHeight,d.scrollHeight,Math.round(a.bottom-r.bottom),Math.round(a.bottom-innerHeight)]
    })
    console.log(width,height,details)
    if(process.env.ASH_SHOTS)await p.screenshot({path:'audit/autumn/leaf-'+width+'.jpg',quality:90})
    if(width>=1024)assert(details[2]<=1&&details[3]<=0,'action bar clipped')
    await p.locator('.panel-actions [data-close]').scrollIntoViewIfNeeded()
    await p.locator('.panel-actions [data-close]').click({trial:true})
    await p.locator('.inspect-details').evaluate(el=>el.scrollTop=0)
  }
  console.log('PASS page completion and visible actions')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
