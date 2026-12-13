// A full expedition can produce fifteen choices, including long names and previous imprints.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const E=require('../../next/engine')
const S=require('../../next/storage')
const V=require('../../design/table-lab/veil')
const origin=process.env.ASH_ORIGIN||'http://127.0.0.1:19422'
const names=E.content.names
const played=Object.keys(names).sort((a,b)=>names[b].length-names[a].length).slice(0,15).map(id=>({id,q:2}))
const profile=()=>{
  const s=E.create()
  for(const {id} of played){s.seen.add(id);s.stock[id]=[10,5,1,0];s.records[id]=2}
  s.worldDone=['hearth','bridge','tower'];s.thirdUnlocked=true;s.world=true
  s.veil={...V.initial(),cleared:5,red:played.slice(0,3).map(c=>c.id),deck:played.slice(-5),
    run:{phase:'camp',hp:0,turn:5,wins:3,light:1,rests:0,hand:[],played,wind:0}}
  return s
}
const sizes=[[320,568],[320,640],[360,740],[390,844],[667,375],[844,390],[900,648],[1280,720],[1366,768],[1440,900]]
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 const rows=[]
 try{
   const p=await b.newPage({storageState:{cookies:[],origins:[{origin,localStorage:[{name:S.key,value:S.encode(profile(),{})}]}]}})
   p.setDefaultTimeout(11000)
   await p.goto(origin+'/game.html')
   await p.waitForSelector('body:not(.assets-pending)')
   await p.click('#nav-table')
   await p.click('[data-veil=prize]')
   for(const [width,height] of sizes){
     await p.setViewportSize({width,height})
     const measure=await p.evaluate(async()=>{
       await document.fonts.ready
       const list=document.querySelector('.va-roster'),panel=document.querySelector('.v-panel')
       list.scrollTop=0
       await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
       const rect=list.getBoundingClientRect()
       const pieces=[...list.querySelectorAll('.va-piece')]
       const initial=pieces[0].getBoundingClientRect().top
       const first=pieces.filter(c=>Math.abs(c.getBoundingClientRect().top-initial)<1)
       const rail=document.querySelector('.va-scrollbar')
       return {
         clip:Math.ceil(Math.max(...first.map(c=>c.getBoundingClientRect().bottom-rect.bottom))),
         width:Math.max(...pieces.map(c=>c.querySelector('.va-reclaim').scrollWidth-c.clientWidth)),
         panel:panel.scrollWidth-panel.clientWidth,panelY:panel.scrollHeight-panel.clientHeight,
         list:list.scrollWidth-list.clientWidth,
         hidden:list.scrollHeight-list.clientHeight,rail:rail?.offsetWidth||0,
         choices:pieces.length
       }
     })
     rows.push({w:width,h:height,...measure})
     if(process.env.ASH_SHOTS)await p.screenshot({path:'audit/autumn/battle-prizes-'+width+'-'+height+'.jpg',animations:'disabled'})
   }
   if(await p.locator('.va-scrollbar').isVisible())await p.locator('.va-scrollbar').press('End')
   await p.click('[data-veil="take:14"]')
   const s=await p.evaluate(()=>TableLab.snapshot())
   assert.equal(s.stock[played[14].id][2],4)
   assert(s.veil.red.includes(played[14].id))
   assert.equal(s.veil.sparks,3)
   assert.equal(await p.locator('.va-sparks>span').textContent(),'+3 искры · теперь 3')
   assert.equal(s.veil.cleared,8)
 }finally{await b.close()}
 const bad=rows.filter(r=>r.clip>2||r.width>2||r.panel>2||r.panelY>2||r.list>2||r.choices!==15||(r.hidden>2&&!r.rail))
 if(bad.length)console.table(bad)
 assert.equal(bad.length,0)
 console.log('PASS',rows.length,'trophy layouts, all fifteen choices and settlement')
})()
