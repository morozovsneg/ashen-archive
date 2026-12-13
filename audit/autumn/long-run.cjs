// Long-session stability and resource use. This is not a measurement of player interest.
// Run against the served game with a new Edge profile. No inventory or clock overrides.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const origin=process.env.ASH_ORIGIN||'http://127.0.0.1:19422'
const minutes=Math.max(1,Number(process.env.ASH_MINUTES||80))
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 const p=await b.newPage({viewport:{width:1280,height:800},locale:'ru-RU'})
 const start=Date.now(),issues=[],pauses=[],finish=start+minutes*60000
 const time=()=>Math.round((Date.now()-start)/1000)
 const cdp=await p.context().newCDPSession(p)
 await cdp.send('Performance.enable')
 const stats=async(label)=>{
   const m=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(row=>[row.name,row.value]))
   const data=await p.evaluate(()=>({
      ready:document.querySelector('#ready-total')?.textContent,
      hand:[...document.querySelectorAll('.hand .stack [data-hand]')].map(n=>n.dataset.hand+' '+n.querySelector('.va-quantity')?.textContent).join(','),
      images:performance.getEntriesByType('resource').filter(r=>r.name.includes('webp')).length,
      active:document.querySelector('.panel')?.className||'table',
      nodes:document.querySelectorAll('*').length,
      invalid:document.querySelectorAll('img[src=""]').length,
      overflow:document.documentElement.scrollWidth-innerWidth,
      cold:document.querySelectorAll('.source.a-cold').length
   }))
   console.log(time(),label,JSON.stringify({...data,heap:Math.round(m.JSHeapUsedSize/1048576),scripts:+m.ScriptDuration.toFixed(2),listeners:m.JSEventListeners,layouts:m.LayoutCount}))
   assert.equal(data.invalid,0)
   assert(data.overflow<3)
   assert(Number.isFinite(+data.ready))
   return data
 }
 p.on('response',r=>{if(r.status()>=400)issues.push([time(),r.status(),r.url()])})
 p.on('pageerror',e=>issues.push([time(),e.message]))
 const rest=ms=>p.waitForTimeout(ms)
 const see=async sel=>p.locator(sel).first().waitFor({state:'visible'})
 const click=async(sel,duration=700)=>{await p.locator(sel).first().click();await rest(duration)}
 const read=async(selector,min=3500)=>{
   const words=(await p.locator(selector).first().innerText()).split(/\s+/).length
   await rest(Math.max(min,words*375))
 }
 p.setDefaultTimeout(9500)
 try{
   await p.goto(origin+'/game.html')
   await see('body:not(.assets-pending) .d-advice')
   await stats('start')
   await read('.d-opening')
   for(const id of ['fire','earth']){await click('.d-advice [data-hand='+id+']');await read('.d-opening')}
   await click('#craft')
   await see('.a-teach')
   for(let i=0;i<3;i++){await read('.a-teach');await click('.a-teach .primary')}
   await read('.inspect-details')
   await click('[data-veil=open]')
   await read('.va-prepare')
   await click('[data-veil=start]')
   for(const i of [0,3]){
     await read('.panel',8000)
     await click('[data-veil="aim:'+i+'"]')
     await read('.panel',7100)
     await click('[data-veil=play]')
   }
   await read('.panel')
   await click('[data-veil=prize]')
   await read('.panel')
   await click('[data-veil="take:0"]')
   await read('.panel')
   await click('.panel .close')
   await stats('after-first-victory')
   let last=-1,cooled=0,n=0,stale=0,peak=0
   while(Date.now()<finish){
     const x=await stats('table')
     if(+x.ready>peak)peak=+x.ready
     if(x.cold)cooled++
     if(last===+x.ready)stale++
     else stale=0
     assert(stale<4,'production stalled')
     last=+x.ready
     if(n%7===5){
       await click('#collect')
       const y=await stats('collected')
       assert(+y.ready<last)
       assert.equal(y.cold,0)
     }
     if(n%7===4||n%7===6){
       await p.reload()
       await see('body:not(.assets-pending) #collect')
       const y=await stats('restored')
       assert(+y.ready>=last,'ready cards lost on reload')
       assert.equal(y.hand,x.hand)
     }
     const next=Date.now()+60000
     const sizes=[[1280,800],[390,844],[844,390],[320,640],[768,1024],[1366,768]]
     const [width,height]=sizes[n%sizes.length]
     await p.setViewportSize({width,height})
     const open=Date.now()
     await click('#nav-atlas',0)
     await see('.b-page.b-right')
     pauses.push(Date.now()-open)
     await read('.d-shelf',5200)
     await stats('atlas'+width)
     await click('.b-next')
     await read('.b-page.b-right',4100)
     await p.keyboard.press('Escape')
     await click(n%2?'#nav-world':'#help')
     await read('.panel',4000)
     await stats(n%2?'place':'help')
     await click('.panel .close')
     const until=Math.min(next,finish)
     while(Date.now()+250<until){
       await rest(Math.min(until-Date.now(),6000))
       const r=await p.locator('#ready-total').innerText()
       assert(+r>=0)
     }
     n++
   }
   console.log('summary',time(),n,peak,cooled,issues,'atlasMedianMs',pauses.sort((a,b)=>a-b)[Math.floor(n/2)])
   assert.deepEqual(issues,[])
   if(minutes>=16)assert(cooled,'cooling not reached')
 }catch(e){console.error(time(),issues,e.message.slice(0,440));console.log((await p.locator('body').innerText()).slice(-660));process.exitCode=1}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
