// Run from game/ with Node + Playwright and a local game server.
// Play through the UI in new Edge contexts. Optional reading / tracing runs are separate.
// ASH_ROUNDS=3 ASH_READ=1 ASH_TRACE=1 node audit/autumn/perf.cjs
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const origin=(process.env.ASH_ORIGIN||'http://127.0.0.1:19422').replace(/\/$/,'')
const rounds=Number(process.env.ASH_ROUNDS||3)
const touch=process.env.ASH_TOUCH==='1'
const site=origin+'/',game=site+'game.html'
const saveKey='ashen-archive.next.v1'
const report=(tag,row)=>console.log(tag+' '+JSON.stringify(row))
const timeout=24000

// rAF timestamps approximate when a rendered button can be used.
// Record decode calls, not native decoder invocations (cached URLs can share pixels).
function observe() {
  const d=window.perfArchive={decode:[],clicks:{},times:{},long:[],errors:[]}
  const tick=()=>Math.round(performance.now())
  const name=u=>u?.split('/').pop()?.split('?')[0]||''
  const original=HTMLImageElement.prototype.decode
  HTMLImageElement.prototype.decode=function(...args){
    const t=tick(),url=name(this.currentSrc||this.src),p=original.apply(this,args)
    p.then(()=>d.decode.push([url,t,tick()-t]),()=>d.errors.push([url,t]))
    return p
  }
  new PerformanceObserver(e=>{for(const r of e.getEntries())d.long.push([Math.round(r.startTime),Math.round(r.duration)])}).observe({type:'longtask',buffered:true})
  const stamp=k=>{d.times[k]??=tick()}
  addEventListener('archive-assets-ready',()=>stamp('images'))
  addEventListener('DOMContentLoaded',()=>stamp('dom'))
  addEventListener('pointerdown',e=>{
    const button=e.target.closest('button,a')
    if(!button)return
    const id=button.id||button.dataset.hand||button.dataset.desk||'button'
    if(!d.clicks[id])d.clicks[id]=[]
    d.clicks[id].push(tick())
  },true)
  const watch=(id,select,ok=()=>true)=>{
    const frame=()=>{
      const el=document.querySelector(select)
      if(!el||!ok(el)||!el.getBoundingClientRect().width)return requestAnimationFrame(frame)
      requestAnimationFrame(()=>stamp(id))
    }
    requestAnimationFrame(frame)
  }
  if(location.pathname.endsWith('game.html')){
    watch('hand','.hand [data-hand="fire"]')
    watch('desk','body:not(.assets-pending) .d-advice [data-hand],body:not(.assets-pending) .hand [data-hand]')
    watch('first','.d-selected')
    watch('craft','#craft:not([disabled])')
    watch('discovery','.a-teach')
    watch('full','.inspector .face.front .art img',e=>e.complete&&e.naturalWidth>0)
    watch('book','.b-page.b-right .b-grid .b-entry')
    watch('leaf','.b-page.b-right [data-plate="lava"]')
    watch('settled','.b-page.b-right [data-plate="lava"]',e=>
      !document.querySelector('.b-turn')&&[...e.querySelectorAll('img')].every(i=>i.complete&&i.naturalWidth>0))
  }else{
    watch('landing','.play')
  }
}
async function env(b,net='local'){
  const screen=touch?{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}:{viewport:{width:1366,height:768}}
  const c=await b.newContext({...screen,locale:'ru-RU'})
  await c.addInitScript(observe)
  const p=await c.newPage()
  const cdp=await c.newCDPSession(p)
  await cdp.send('Network.enable')
  if(net==='4g')await cdp.send('Network.emulateNetworkConditions',{
    offline:false,latency:80,downloadThroughput:1000000,uploadThroughput:375000,connectionType:'cellular4g'
  })
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.setDefaultTimeout(timeout)
  return {c,p,cdp,errors}
}
const seen=(p,name)=>p.waitForFunction(k=>window.perfArchive?.times?.[k],name)
const detail=async(p)=>p.evaluate(()=>{
  const perf=window.perfArchive,d=perf.times,clicks=perf.clicks
  const files=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')]
    .filter(r=>r.name.startsWith(location.origin))
    .map(r=>[r.name.split('/').pop().split('?')[0],r.transferSize,Math.round(r.startTime),Math.round(r.responseEnd),r.decodedBodySize])
  const size=files.reduce((s,f)=>s+f[1],0)
  const bodies=files.reduce((s,f)=>s+f[4],0)
  const fcp=performance.getEntriesByName('first-contentful-paint')[0]
  const results={...d,size,bodies,fcp:Math.round(fcp?.startTime||0),files:files.length,decode:perf.decode.length,long:perf.long.length}
  if(d.book){
    results.firstSelect=d.first-clicks.fire[0]
    results.reveal=d.discovery-clicks.craft[0]
    results.artLag=d.full===undefined?null:Math.max(d.full-d.discovery,0)
    results.bookClick=d.book-clicks['nav-atlas'][0]
    results.turn=d.leaf-clicks.nextPage[0]
    results.turnDone=d.settled===undefined?null:d.settled-clicks.nextPage[0]
  }
  return {results,files,perf}
})
const hit=async(p,sel)=>{
  const button=p.locator(sel).first()
  return touch?button.tap():button.click()
}
async function trial(b,net,via,i,reading=false){
  const {p,c,cdp,errors}=await env(b,net)
  try{
    const stop=i==='trace'?await traceImages(cdp):null
    if(via){
      await p.goto(site,{waitUntil:'domcontentloaded'})
      await seen(p,'landing')
      await p.waitForLoadState('load')
      await p.waitForTimeout(1000)
      report('site',{net,i,...await detail(p)})
      await hit(p,'.play')
      await p.waitForURL(/game\.html/)
    } else await p.goto(game,{waitUntil:'domcontentloaded'})
    await seen(p,'desk')
    const opening=await detail(p)
    report('open',{net,i,via,...opening})
    await p.waitForTimeout(reading?14000:1200)
    await hit(p,'[data-hand="fire"]')
    await seen(p,'first')
    await p.waitForTimeout(reading?3800:620)
    await hit(p,'[data-hand="earth"]')
    await seen(p,'craft')
    await p.waitForTimeout(reading?4300:380)
    await hit(p,'#craft')
    await seen(p,'discovery')
    await p.waitForTimeout(reading?10300:1200)
    await seen(p,'full')
    for(let n=0;n<3;n++){
      await hit(p,'.a-teach .primary')
      await p.waitForTimeout(reading?5900:710)
    }
    if(reading)await p.waitForTimeout(6000)
    await hit(p,'.inspector .close')
    await hit(p,'#nav-atlas')
    await seen(p,'book')
    await p.waitForTimeout(reading?6900:930)
    await hit(p,'.b-next')
    await seen(p,'leaf')
    await seen(p,'settled')
    await p.waitForTimeout(450)
    const result=await detail(p)
    if(stop)report('decode',{...await stop(),requests:result.perf.decode.length,frame:result.perf.decode.filter(([file])=>file==='rim.webp').length})
    report('hand',{net,i,via,...result})
    assert.deepEqual(result.perf.errors,[])
    assert.equal(result.files.filter(([file,bytes])=>file==='rim.webp'&&bytes>300).length,1)
    assert.equal(result.files.filter(([file,bytes])=>file==='lava.webp'&&bytes>300).length,1)
    assert.equal(result.files.filter(([file])=>file==='neutral.webp'||file==='scales-shared.webp').length,0)
    await p.reload({waitUntil:'domcontentloaded'})
    await seen(p,'desk')
    await p.waitForTimeout(250)
    const reloaded=await detail(p)
    report('reload',{net,i,via,...reloaded})
    assert.equal(await p.locator('[data-hand="lava"]').count(),1)
    assert.deepEqual(errors,[])
    console.log('PASS',net,i,via,opening.results.desk,result.results.bookClick,result.results.turn,reloaded.results.desk)
  }finally{await c.close()}
}
async function run(){
 const b=await chromium.launch({channel:'msedge'})
 try{
   report('info',{version:b.version(),rounds,touch})
   if(!process.env.ASH_ONLY_FAILURES)
     for(let i=0;i<rounds;i++)for(const net of ['local','4g'])for(const via of [false,true])await trial(b,net,via,i+1)
   if(process.env.ASH_READ)await trial(b,'4g',false,'read',true)
   if(process.env.ASH_TRACE)await trial(b,'local',false,'trace')
   if(!process.env.ASH_SKIP_FAILURES){
     await failures(b)
     await lostConnection(b)
   }
 }finally{await b.close()}
}

// Simulate a missing local resource in a fresh profile. Retry through the visible UI.
async function failures(b){
  for(const [kind,path] of [['script','/veil.js'],['boot','/art/fire.webp'],['art','/lava.webp'],['paper','/vellum.webp']]){
    const {p,c,cdp,errors}=await env(b)
    const blocked=[]
    const block=urls=>cdp.send('Network.setBlockedURLs',{urls})
    p.on('requestfailed',r=>{if(r.url().includes(path))blocked.push(r.failure()?.errorText)})
    const summary={kind,path}
    try{
      await block(['*'+path+'*'])
      await p.goto(game,{waitUntil:'domcontentloaded'})
      if(kind==='script'||kind==='boot'){
        const panel=kind==='script'?'dialog[open]':'#asset-loader'
        const button=panel+' button'
        await p.locator(button).waitFor()
        summary.message=await p.locator(panel).innerText()
        if(kind==='script')assert.equal(await p.evaluate(k=>localStorage.getItem(k),saveKey),null)
        await block([])
        await hit(p,button)
        await seen(p,'desk')
        await p.locator(panel).waitFor({state:'hidden'})
      }else{
        await seen(p,'desk')
        await hit(p,'[data-hand="fire"]')
        await hit(p,'[data-hand="earth"]')
        await hit(p,'#craft')
        await seen(p,'discovery')
        if(kind==='art'){
          const warning=p.locator('#asset-warning')
          await warning.waitFor()
          summary.message=await warning.innerText()
          await block([])
          await hit(p,'#asset-warning button')
          await seen(p,'full')
          await warning.waitFor({state:'hidden'})
        }
        for(let i=0;i<3;i++)await hit(p,'.a-teach .primary')
        await hit(p,'.inspector .close')
        await hit(p,'#nav-atlas')
        await seen(p,'book')
        await hit(p,'.b-next')
        await seen(p,'leaf')
        await seen(p,'settled')
        summary.page=await p.locator('.b-folio').first().innerText()
        summary.card=await p.locator('.b-page.b-right [data-plate="lava"] button').first().getAttribute('aria-label')
        assert.match(summary.card,/Лава/i)
        await block([])
      }
      assert.equal(await p.locator('.hand [data-hand="fire"] .art img').first().evaluate(e=>e.complete&&e.naturalWidth>0),true)
      assert.ok(blocked.length>0,kind+' failure was not exercised')
      report('failure',{...summary,blocked,errors})
      assert.deepEqual(errors,[])
      console.log('PASS',kind)
    }catch(error){
      report('failure',{...summary,blocked,errors,error:error.message.slice(0,512)})
      throw error
    }finally{await c.close()}
  }
}

// Separate sample. Trace overhead must not distort ordinary elapsed times.
async function traceImages(cdp){
  const ids=new Set()
  let tasks=0
  cdp.on('Tracing.dataCollected',({value})=>{
    for(const ev of value){
      if(ev.name==='ImageDecodeTask')tasks++
      if(ev.name==='GpuImageDecodeCache::DecodeImage'&&ev.args?.paint_image_id!==undefined)ids.add(ev.args.paint_image_id)
    }
  })
  await cdp.send('Tracing.start',{
    categories:'devtools.timeline,disabled-by-default-devtools.timeline,cc',transferMode:'ReportEvents'
  })
  return async()=>{
    const done=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve))
    await cdp.send('Tracing.end')
    await done
    return {tasks,paintIds:ids.size}
  }
}

// Lose the network after boot. Verify the music starts, not just the second HTTP request.
async function lostConnection(b){
  const {p,c,errors}=await env(b)
  const failed=new Set()
  p.on('requestfailed',r=>failed.add(new URL(r.url()).pathname.split('/').pop()))
  await p.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(...args){
      if(this.src.endsWith('/forest.mp3'))window.perfMusic=this
      return play.apply(this,args)
    }
  })
  try{
    await p.goto(game,{waitUntil:'domcontentloaded'})
    await seen(p,'desk')
    await c.setOffline(true)
    await hit(p,'[data-hand="fire"]')
    await hit(p,'[data-hand="earth"]')
    await hit(p,'#craft')
    await seen(p,'discovery')
    await p.waitForFunction(()=>{
      const back=document.querySelector('.face.back img')
      return back?.src&&back.complete&&!back.naturalWidth
    })
    await hit(p,'#asset-warning button')
    await p.waitForTimeout(300)
    await p.locator('#asset-warning').waitFor()
    for(const file of ['forest.mp3','lava.webp','verso.webp','golem.webp'])assert.ok(failed.has(file),file)
    await c.setOffline(false)
    await hit(p,'#asset-warning button')
    await p.locator('#asset-warning').waitFor({state:'hidden'})
    await seen(p,'full')
    await p.waitForFunction(()=>window.perfMusic?.currentTime>0.25&&!window.perfMusic.paused)
    for(let i=0;i<3;i++)await hit(p,'.a-teach .primary')
    await hit(p,'[data-desk="flip"]')
    await p.waitForTimeout(1500)
    const back=await p.locator('.face.back img').first().evaluate(img=>img.naturalWidth)
    assert.ok(back>0)
    await hit(p,'.inspector .close')
    await p.waitForFunction(()=>document.querySelector('.d-scene img')?.naturalWidth>0)
    assert.equal(await p.locator('.hand [data-hand="lava"]').count(),1)
    const musicSeconds=await p.evaluate(()=>window.perfMusic.currentTime)
    await p.reload({waitUntil:'domcontentloaded'})
    await seen(p,'desk')
    assert.equal(await p.locator('.hand [data-hand="lava"]').count(),1)
    assert.deepEqual(errors,[])
    report('failure',{kind:'offline',back,musicSeconds,failed:[...failed]})
    console.log('PASS offline')
  }finally{await c.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
