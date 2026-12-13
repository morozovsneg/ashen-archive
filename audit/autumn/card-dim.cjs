const {chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 try{
   const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true})
   await p.goto((process.env.ASH_ORIGIN||'http://127.0.0.1:19422')+'/game.html?learn=1')
   await p.waitForSelector('body:not(.assets-pending) .d-advice')
   const hit=async key=>p.locator(key).first().tap()
   for(let id of ['fire','earth'])await hit('.d-advice [data-hand='+id+']')
   await hit('#craft')
   await p.waitForSelector('.a-teach')
   await p.waitForTimeout(720)
   for(let step=0;step<2;step++){
    for(let [width,height] of [[320,568],[320,640],[360,740],[390,844],[430,926],[568,320],[667,375],[844,390],[744,1133],[768,1024],[1180,740]]){
      await p.setViewportSize({width,height})
      await p.waitForTimeout(240)
      const dims=await p.evaluate(()=>[
        '.inspector','.inspect-visual','.inspect-stage','.face.front .card','.inspect-details','.a-teach','.inspector .primary.a-focus'
      ].map(s=>{
        const el=document.querySelector(s)
        if(!el)return '-'
        const r=el.getBoundingClientRect()
        return [r.width,r.height,r.y,r.bottom,el.scrollHeight>el.clientHeight?el.scrollHeight:0].map(Math.round).join('/')
      }))
      console.log(step,width,height,...dims)
      if(process.env.ASH_SHOTS)await p.screenshot({path:'audit/autumn/card'+step+'-'+width+'x'+height+'.jpg',quality:90})
    }
    await p.setViewportSize({width:320,height:640})
    if(!step)await hit('[data-desk^="signs:3"]')
   }
 }finally{await b.close()}
})().catch(err=>{console.error(err.message);process.exitCode=1})
