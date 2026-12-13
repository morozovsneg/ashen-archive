// Verify first and last complete rows at desktop and mobile heights, including rank controls.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const E=require('../../next/engine')
const S=require('../../next/storage')
const V=require('../../design/table-lab/veil')
const origin=process.env.ASH_ORIGIN||'http://127.0.0.1:19422'
const sizes=[[1366,768],[1180,740],[1152,648],[1280,720],[1280,700],[1280,701],[1280,800],[1024,648],[1024,768],[900,648],[1440,900],
 [320,568],[320,640],[360,740],[375,667],[390,844],[430,932],[667,375],[844,390],[768,1024],[820,1180]]
const profile=count=>{
  const s=E.create()
  const ids=[...new Set(['fire','earth','air','water','lava','clay','aurora-spirit','orchid','thunder-spirit','wisp',...Object.keys(E.content.names)])].slice(0,count)
  s.q={}
  for(const id of ids){
    s.seen.add(id);s.stock[id]=count===6?[35,5,0,0]:[1040,25,10,2];s.q[id]=1;s.records[id]=count===6?1:3
  }
  s.worldDone=['hearth'];s.world=true
  s.sources=[{id:'fire',q:1,progress:0,bank:1},{id:'earth',q:1,progress:0,bank:1}]
  s.veil={...V.initial(),cleared:count===55?6:3,deck:ids.slice(0,5).map(id=>({id,q:1}))}
  return s
}
async function scan(page,width,height,count){
  await page.setViewportSize({width,height})
  await page.evaluate(async()=>{
    await document.fonts.ready
    document.querySelector('.va-roster').scrollTop=0
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  })
  const measure=last=>page.evaluate(last=>{
    const roster=document.querySelector('.va-roster'),rect=roster.getBoundingClientRect()
    const pieces=[...roster.querySelectorAll('.va-piece')]
    const edge=(last?pieces.at(-1):pieces[0]).getBoundingClientRect().top
    const row=pieces.filter(c=>Math.abs(c.getBoundingClientRect().top-edge)<1)
    const frames=row.flatMap(c=>[c,...c.querySelectorAll('.va-check,.va-grades button')]).map(c=>c.getBoundingClientRect())
    const panel=document.querySelector('.v-panel')
    const slider=document.querySelector('.va-scrollbar'),scene=document.querySelector('.va-opponent')
    return {
      touch:Math.floor(Math.min(...row.flatMap(c=>Array.from(c.querySelectorAll('.va-grades button'),b=>Math.min(b.clientHeight+2,b.clientWidth+2))))),
      cells:row.length, size:Math.round(row[0].clientWidth),
      opponent:Math.max(0,scene.scrollHeight-scene.clientHeight),room:Math.round(rect.height),overflow:roster.scrollHeight-roster.clientHeight,
      head:Math.floor(Math.min(...frames.map(x=>x.top))-rect.top),
      foot:Math.floor(rect.bottom-Math.max(...frames.map(x=>x.bottom))),
      extra:panel.scrollHeight-panel.clientHeight,
      rail:slider.offsetWidth,position:slider.valueAsNumber,
      drift:slider.hidden?0:Math.round(Math.abs(slider.getBoundingClientRect().top-rect.top-9)),
      across:roster.scrollWidth-roster.clientWidth
    }
  },last)
  const first=await measure(false)
  const shot=async label=>{
    if(process.env.ASH_SHOTS&&(width===1366||width===1180||width===900||width===320||width===667||width===390))
      await page.screenshot({path:'audit/autumn/battle-grid-'+count+'-'+width+(height===568?'-short':'')+label+'.jpg',animations:'disabled'})
  }
  await shot('')
  let end=first
  if(first.overflow>2){
    if(width>850)await page.locator('.va-scrollbar').press('End')
    else await page.locator('.va-roster').evaluate(r=>{r.scrollTop=r.scrollHeight})
    await page.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    })
    end=await measure(true)
    await shot('-bottom')
  }
  return {width,height,count,...first,endHead:end.head,endFoot:end.foot,endPosition:end.position}
}
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 const rows=[]
 try{
  for(const count of [6,7,14,55]){
   if(process.argv[2]&&!process.argv.slice(2).includes(String(count)))continue
   const page=await b.newPage({storageState:{cookies:[],origins:[{origin,localStorage:[{name:S.key,value:S.encode(profile(count),{})}]}]}})
   page.setDefaultTimeout(11000)
   await page.goto(origin+'/game.html')
   await page.waitForSelector('body:not(.assets-pending)')
   await page.click('#nav-table')
   await page.waitForSelector('.va-roster .va-grades')
   for(const [w,h] of sizes)rows.push(await scan(page,w,h,count))
   await page.close()
  }
 }finally{await b.close()}
 const bad=rows.filter(r=>r.head<0||r.foot<0||r.endFoot<0||r.endHead<0||r.extra>2||r.across>2||r.opponent>2||
   (r.overflow>2&&(r.rail<4||r.endPosition!==r.overflow||r.drift>3))||
   (r.width>850?r.cells<Math.min(7,r.count):r.touch<24))
 if(process.env.ASH_METRICS)console.table(rows)
 if(bad.length)console.table(bad)
 assert.equal(bad.length,0)
 console.log('PASS',rows.length,'roster layouts, including first/last rows, ticks, stock and ranks')
})()
