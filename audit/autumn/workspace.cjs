// Responsive late game. Verify the buttons players actually need, not just page width.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const E=require('../../next/engine')
const S=require('../../next/storage')
const V=require('../../design/table-lab/veil')
const origin=process.env.ASH_ORIGIN||'http://127.0.0.1:19422'
async function check(browser){
 const s=E.create(),errors=[]
 for(const id of Object.keys(s.stock)){s.seen.add(id);s.stock[id]=[35432,432,27,6];s.records[id]=3}
 s.worldDone=E.content.world.slice(0,7).map(p=>p.id)
 s.world=true;s.thirdUnlocked=true;s.formulaSizeSeen=s.lifeGuideSeen=true
 s.gold=99;s.catalyst={id:'golem',q:1}
 s.sources=['fire','earth','stone'].map(id=>({id,q:2,progress:.4,bank:20}))
 s.veil=V.initial();s.veil.cleared=7;s.veil.sparks=5;s.veil.red=['fire','earth','dryad']
 const p=await browser.newPage({storageState:{cookies:[],origins:[{origin,localStorage:[{name:S.key,value:S.encode(s,{})}]}]},viewport:{width:1366,height:768}})
 p.on('pageerror',err=>errors.push(err.message))
 p.setDefaultTimeout(7500)
 const dims=[[1366,768],[1280,720],[1280,800],[1024,648],[1440,900],[1920,1080],[390,844],[360,740],[320,568],[844,390],[568,320],[768,1024],[1180,740]]
 const measure=async(label,width,height)=>{
   await p.setViewportSize({width,height})
   await p.waitForTimeout(300)
   const result=await p.evaluate(()=>{
     const get=s=>document.querySelector(s)
     const stats=sel=>{
       const n=get(sel)
       if(!n)return '-'
       const r=n.getBoundingClientRect()
       return [r.x,r.y,r.width,r.height,r.bottom,n.scrollHeight-n.clientHeight].map(Math.round).join('/')
     }
     return {width:get('html').scrollWidth-innerWidth,extra:get('html').scrollHeight-innerHeight,
      slots:stats('#sources'),carrier:stats('.production'),pet:stats('#catalyst-mount'),rank:stats('.stack .rank-switch'),
      icons:stats('.stack .e-peek'),pick:stats('.stack .card'),nav:stats('.navigation'),top:stats('#table'),details:stats('.inspect-details'),
      face:stats('.inspector .face.front .card'),cta:stats('.inspector [data-promote]')}
   })
   console.log(label,width,height,...Object.values(result))
   assert(result.width<3,'page overflow '+width)
   if(process.env.ASH_SHOTS)await p.screenshot({path:'audit/autumn/late-'+label+'-'+width+'x'+height+'.jpg',quality:90})
 }
 try{
   await p.goto(origin+'/game.html');await p.waitForSelector('body:not(.assets-pending) #collect')
   assert(await p.locator('.catalyst-seat.occupied').count(),'Golem not equipped')
   for(const size of dims)await measure('full',...size)
   await p.click('.stack[data-id=fire] .e-peek')
   await p.waitForSelector('.a-voice')
   await p.waitForTimeout(550)
   for(const size of dims)await measure('red',...size)
   await p.keyboard.press('Escape')
   await p.click('[data-dismiss-catalyst]')
   for(const size of dims.slice(0,8))await measure('empty',...size)
   assert.deepEqual(errors,[])
 }finally{await p.close()}
}
;(async()=>{const b=await chromium.launch({channel:'msedge'});try{await check(b)}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
