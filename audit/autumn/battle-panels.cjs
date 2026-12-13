// Resumed camps need to show the cost of rest before a player can choose it.
// The synthetic save is for layout only. Combat itself is exercised in battle.cjs.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const E=require('../../next/engine')
const S=require('../../next/storage')
const V=require('../../design/table-lab/veil')
const origin=process.env.ASH_ORIGIN||'http://127.0.0.1:19422'
function camp(i,wins){
 const s=E.create(),deck=['fire','earth','air','water','lava'].map(id=>({id,q:1}))
 for(const {id} of [...deck,{id:'clay'},{id:'gold'}]){s.seen.add(id);s.stock[id]=[10,5,0,0];s.records[id]=1}
 s.q=Object.fromEntries(deck.map(({id,q})=>[id,q]))
 s.veil={...V.initial(),cleared:i+1-wins,deck,
   run:{phase:'camp',hp:0,turn:2,wins,light:5,rests:0,hand:deck.slice(2),played:deck.slice(0,2*wins),wind:0}}
 return s
}
const sizes=[[1366,768],[1180,740],[1152,648],[1280,720],[1280,800],[1024,648],[390,844],[320,640],[667,375],[844,390]]
async function panel(page,width,height,what){
 await page.setViewportSize({width,height})
 await page.evaluate(async()=>{
   await document.fonts.ready
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
 })
 return page.locator('.panel').evaluate((p,what)=>{
   const target=p.querySelector(what==='camp'?'.va-crossroad small':'[data-veil="start"]')
   const rect=p.getBoundingClientRect()
   return {
     opponent:p.querySelector('.va-opponent')?.scrollHeight-p.querySelector('.va-opponent')?.clientHeight||0,
     overflowX:p.scrollWidth-p.clientWidth,
     overflowY:p.scrollHeight-p.clientHeight,
     floor:Math.floor(rect.bottom-target.getBoundingClientRect().bottom)
   }
 },what)
}
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 const bad=[]
 let checked=0
 try{
  for(let i=0;i<9;i++)for(const wins of i===8?[1,2]:i?[2]:[1]){
   const p=await b.newPage({storageState:{cookies:[],origins:[{origin,localStorage:[{name:S.key,value:S.encode(camp(i,wins),{})}]}]}})
   p.setDefaultTimeout(11000)
   await p.goto(origin+'/game.html')
   await p.waitForSelector('body:not(.assets-pending)')
   await p.click('#nav-table')
   for(const what of ['camp','next']){
     if(what==='next')await p.click('[data-veil=deeper]')
     for(const [w,h] of sizes){
       const data=await panel(p,w,h,what)
       checked++
       if(data.overflowX>2||data.floor<0||data.opponent>2)bad.push({i:i+1,wins,w,h,what,...data})
       if(process.env.ASH_SHOTS){
         if(what==='next'&&w===1366)await p.locator('.va-banner').screenshot({path:'audit/autumn/battle-face-'+((i+1)%9+1)+'.jpg',animations:'disabled'})
         if(what==='camp'&&i===1&&(w===1180||w===320||w===667))await p.screenshot({path:'audit/autumn/battle-cost-'+w+'.jpg',animations:'disabled'})
       }
     }
   }
   await p.close()
  }
 }finally{await b.close()}
 if(bad.length)console.table(bad)
 assert.equal(bad.length,0)
 console.log('PASS',checked,'camp and following deck layouts')
})()
