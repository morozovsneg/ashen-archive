const {chromium}=require('playwright'),assert=require('node:assert/strict')
const origin=process.env.ASH_ORIGIN||'http://127.0.0.1:19422'
async function check(browser,width,height){
 const page=await browser.newPage({viewport:{width,height},hasTouch:width<500})
 const errors=[]
 const shot=async n=>{
   await page.waitForTimeout(380)
   if(process.env.ASH_SHOTS)await page.screenshot({path:'audit/autumn/'+n+width+'.jpg',quality:90})
   const sizes=await page.evaluate(()=>{
     const panel=document.querySelector('.panel')||document.querySelector('.workbench')
     const r=panel.getBoundingClientRect()
     const clipped=[...panel.querySelectorAll('.a-focus')].filter(el=>{const b=el.getBoundingClientRect();return b.width<2||b.y<0||b.bottom>innerHeight+1||b.left<0||b.right>innerWidth+1}).map(n=>n.className)
     return [panel.scrollWidth-panel.clientWidth,Math.round(r.bottom)-innerHeight,clipped]
   })
   if(sizes[0]>2||sizes[1]>2||sizes[2].length)console.log(width,n,sizes)
   assert(sizes[0]<=2,n+' overflow')
 }
 page.setDefaultTimeout(7500)
 page.on('pageerror',err=>errors.push(err.message))
 try{
   const hit=async key=>page.locator(key).first()[width<500?'tap':'click']()
   await page.goto(origin+'/game.html?learn=1')
   await page.waitForSelector('body:not(.assets-pending) .d-advice')
   await shot('opening')
   for(let id of ['fire','earth'])await hit('.d-advice [data-hand='+id+']')
   await hit('#craft')
   await page.waitForSelector('.a-teach')
   await page.waitForTimeout(500)
   for(let i=0;i<3;i++){await shot('guide'+i);await hit('.a-teach .primary')}
   await shot('finish')
   await hit('[data-veil=open]');await page.waitForSelector('.va-prepare')
   await hit('[data-veil=start]');await shot('play')
   for(let i of [0,3]){await hit('[data-veil="aim:'+i+'"]');await hit('[data-veil="play"]')}
   await hit('[data-veil=prize]');await hit('[data-veil="take:0"]')
   await hit('[data-veil=world]');await page.waitForSelector('.w-view')
   assert.deepEqual(errors,[])
   console.log('PASS',width,'first lesson to hearth')
 }catch(e){console.error(width,errors,e.message.slice(0,320));await shot('err');process.exitCode=1}
 finally{await page.close()}
}
;(async()=>{const b=await chromium.launch({channel:'msedge'});try{
  for(const z of [[390,844],[1280,800],[320,640],[844,390],[1024,768]])await check(b,...z)
}finally{await b.close()}})()
