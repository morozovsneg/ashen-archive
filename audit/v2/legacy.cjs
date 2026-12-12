const {chromium}=require('playwright'), E=require('../../next/engine'), S=require('../../next/storage'), C=E.content
const sim=require('../../tests/next/balance.cjs')
const ids=Object.keys(C.names), seen=new Set(ids.slice(0,4))
for(let i=0;i<ids.length;i++)for(let r of C.recipes)if(r.slice(0,-1).every(x=>seen.has(x))) seen.add(r.at(-1))
const leaves=ids.filter(x=>!C.recipes.some(r=>r.slice(0,-1).includes(x)))
const report={reachable:seen.size,recipes:C.recipes.length,leaves,helpers:leaves.filter(x=>C.helpers[x]).length,
simulations:[1,12345,998877,420,2026].map(seed=>{
 const {seconds,waitSeconds,crafts,promotions}=sim(seed)
 return {seed,seconds,waitSeconds,crafts,promotions}
})}
require('fs').writeFileSync(__dirname+'/legacy.json',JSON.stringify(report,null,2))
async function main(){
 const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
 try{
 for(const width of [1440,390]){
 const p=await b.newPage({viewport:{width,height:width===390?844:900}})
 const shot=async n=>{await p.waitForTimeout(450);await p.screenshot({path:__dirname+'/evidence/'+n+width+'.png'})}
 const base=process.env.BASE||'http://127.0.0.1:19322/'
 await p.goto(base+'legacy.html')
 await shot('site')
 await p.goto(base+'game.html')
 await p.waitForFunction(()=>window.TableLab&&!document.body.classList.contains('assets-pending'))
 await shot('before')
 const s=E.create()
 for(const id of ids){s.seen.add(id);s.awake.add(id);s.stock[id]=[200,30,10,5];s.records[id]=3}
 s.worldDone=C.world.slice(0,4).map(x=>x.id)
 s.thirdUnlocked=true;s.tutorial=null;s.lifeGuideSeen=true;s.gold=1000
 await p.addInitScript(([k,r])=>localStorage.setItem(k,r),[S.key,S.encode(s,{})])
 await p.reload()
 await p.waitForFunction(()=>window.TableLab&&!document.body.classList.contains('assets-pending'))
 for(const n of ['table','atlas','world','business']){
 const btn=p.locator('#nav-'+n)
 if(await btn.isVisible()){await btn.click();await shot(n);await p.keyboard.press("Escape")}
 }
 await p.close()
 }
 }finally{await b.close()}
}
main()
