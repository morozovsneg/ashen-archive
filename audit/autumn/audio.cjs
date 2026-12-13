// From the game root, use Playwright and a server on port 19422.
// Override ASH_ORIGIN and ASH_BROWSER (e.g. chrome) for other profiles.
// Tap the browser's final effects mix. OS volume, music and microphone are untouched.
const assert=require("node:assert/strict")
const {chromium}=require("playwright")
const origin=process.env.ASH_ORIGIN||"http://127.0.0.1:19422"
const launch=()=>chromium.launch({channel:process.env.ASH_BROWSER||(process.platform==="win32"?"msedge":undefined)})

function monitor(){
  const connect=AudioNode.prototype.connect
  let ctx,readers,buffers,start,stats,cursor,level
  const frames=()=>ctx?Math.round(ctx.sampleRate*ctx.currentTime):0
  window.resetMeter=()=>{
    cursor=frames()
    level=0
    start=performance.now()
    stats={first:null,last:null,peak:0,energy:0,count:0,transitions:0,blocks:[],rate:0}
  }
  window.resetMeter()
  // Keep the real destination connection intact. Poll the browser's rolling
  // analyser buffers so a busy main thread cannot introduce audio dropouts.
  function sample(){
    if(!readers)return
    const end=frames(),size=buffers[0].length,n=Math.min(size,end-cursor)
    if(n<=0)return
    cursor=end
    readers.forEach((reader,i)=>reader.getFloatTimeDomainData(buffers[i]))
    const [x,y]=buffers,elapsed=performance.now()-start
    stats.rate=ctx.sampleRate
    for(let i=size-n;i<size;i++){
      const peak=Math.max(Math.abs(x[i]),Math.abs(y[i]))
      level=Math.max(level,peak)
      stats.peak=Math.max(stats.peak,peak)
      stats.energy+=(x[i]*x[i]+y[i]*y[i])/2
      if(i&&x[i]*x[i-1]<0&&Math.abs(x[i])>0.0001)stats.transitions++
      if(++stats.count%512===0){stats.blocks.push(level);level=0}
      if(peak>.002){
        const time=Math.max(0,Math.round(elapsed-(size-i)*1000/stats.rate))
        stats.first??=time
        stats.last=time
      }
    }
  }
  AudioNode.prototype.connect=function(destination,...args){
    const value=connect.call(this,destination,...args)
    if(destination!==this.context.destination||ctx===this.context)return value
    ctx=this.context
    cursor=frames()
    const split=ctx.createChannelSplitter(2)
    connect.call(this,split)
    readers=[0,1].map(i=>{
      const analyser=ctx.createAnalyser()
      analyser.fftSize=32768
      connect.call(split,analyser,i)
      return analyser
    })
    buffers=readers.map(a=>new Float32Array(a.fftSize))
    setInterval(sample,90)
    return value
  }
  window.meter=()=>{
    sample()
    return {
      peak:+stats.peak.toFixed(4),
      rms:+Math.sqrt(stats.energy/Math.max(1,stats.count)).toFixed(5),
      first:stats.first,last:stats.last,transitions:stats.transitions,
      blocks:stats.blocks,rate:stats.rate
    }
  }
}
async function prepare(browser,mode='normal',mobile=false,save){
  const storageState=save?{cookies:[],origins:[{origin,localStorage:[save]}]}:undefined
  const page=await browser.newPage({storageState,viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile})
  const errors=[]
  page.on("pageerror",e=>errors.push(String(e)))
  page.setDefaultTimeout(12000)
  await page.addInitScript(monitor)
  if(mode==='blocked')await page.addInitScript(()=>{window.AudioContext=window.webkitAudioContext=undefined})
  if(mode==='slow')await page.route('**/assets/audio/card-*.wav',async route=>{
    await new Promise(resolve=>setTimeout(resolve,1500))
    await route.continue()
  })
  if(mode==='missing')await page.route('**/assets/audio/card-*.wav',r=>r.abort())
  if(mode==='corrupt')await page.route('**/assets/audio/card-*.wav',r=>r.fulfill({contentType:'audio/wav',body:'invalid sample'}))
  const home=mode==='website'
  await page.goto(origin+(home?'/index.html':'/game.html'))
  await page.waitForSelector(home?'#fan [data-slot=center]':'body:not(.assets-pending) [data-hand=fire]')
  const reset=()=>page.evaluate(()=>resetMeter())
  const measure=async(label,ms)=>{
    await page.waitForTimeout(ms)
    const result=await page.evaluate(()=>meter())
    const {peak,rms,first,last}=result
    console.log(mode,label,peak,rms,first,last)
    assert(peak<1,'digital clipping in '+label)
    return result
  }
  const action=s=>page.locator(s).first()[mobile?'tap':'click']()
  const effect=(q,v,k,id)=>page.evaluate(async a=>await ArchiveAudio.play(...a),[q,v,k,id])
  assert.equal((await page.evaluate(()=>meter())).peak,0)
  const finish=async()=>{assert.deepEqual(errors,[]);await page.close()}
  return {page,errors,measure,reset,action,effect,finish}
}
function peakBetween(m,from,to){
  return Math.max(...m.blocks.slice(Math.floor(from*m.rate/512),Math.ceil(to*m.rate/512)))
}
function expectKnocks(m){
  assert(peakBetween(m,0,.24)>.09&&peakBetween(m,.43,.72)>.09,'two knocks')
  assert(peakBetween(m,.32,.4)<.045,'gap between knocks')
}
module.exports={launch,prepare,peakBetween,expectKnocks}
async function run(browser,mode){
  const {page,measure,reset,action,effect,finish}=await prepare(browser,mode,mode==='missing')
  await page.evaluate(()=>document.addEventListener("pointerup",window.resetMeter,{capture:true,once:true}))
  await action('[data-hand=fire]')
  const first=await measure('first touch',470)
  if(mode==='blocked'){
    assert.equal(first.peak,0)
    assert.equal(await effect(1,.5,'pick','fire'),false)
    await action('[data-hand=earth]');await action('#craft')
    await page.waitForSelector('.inspector')
    await finish();return
  }
  assert(first.peak>.06&&first.first<300)
  if(mode==='slow'){
    assert.equal(await page.evaluate(()=>ArchiveAudio.status().decoded),0)
    await page.waitForFunction(()=>ArchiveAudio.status().decoded===4)
    await reset()
    assert(await effect(3,.5,'pick','air'))
    assert((await measure('after decode',475)).peak>.07)
    await finish();return
  }
  if(mode==='normal')await page.waitForFunction(()=>ArchiveAudio.status().decoded===4)
  assert.equal(await page.evaluate(()=>ArchiveAudio.status().decoded),mode==='normal'?4:0)
  if(mode!=='normal'){
    for(const k of ['drop','aim','hit','new']){
      await reset()
      assert(await effect(2,.5,k,'water'))
      assert((await measure('synthetic '+k,540)).peak>.06)
    }
    await finish();return
  }
  for(const kind of ['lift','drop','return','aim','hit','page','flip','fuse','success','new']){
    await reset()
    assert(await effect(1,.5,kind,'water'))
    const short=['lift','drop','return','aim','page','flip'].includes(kind)
    const played=await measure(kind,kind==='new'?1600:short?480:745)
    assert(played.peak>.045&&played.rms>.006&&played.first<165,kind+' too quiet or delayed')
    if(kind==='new')assert(played.last>870)
    if(kind==='page'||kind==='flip')assert(played.last<500)
  }
  const repeated=[]
  for(let i=0;i<5;i++){
    await reset();assert(await effect(0,.5,'pick','fire'))
    const sample=await measure('variation '+i,480)
    assert(sample.peak>.11&&sample.rms>.014&&sample.last>130)
    repeated.push(sample.peak)
  }
  assert(new Set(repeated).size>=4,'identical samples')
  for(const q of [0,1,2,3]){
    await page.evaluate(async q=>{
      resetMeter()
      for(let i=0;i<20;i++){
        await ArchiveAudio.play(q,1,['pick','return','aim','hit'][i%4],'lava')
        await new Promise(resolve=>setTimeout(resolve,29))
      }
      await ArchiveAudio.play(q,1,'new','lava')
    },q)
    const burst=await measure('burst '+q,1600)
    assert(burst.last>1230)
    assert.equal(await page.evaluate(()=>ArchiveAudio.status().active),0)
  }
  // Cancellation during the asynchronous unlock must prevent a delayed cue.
  // Let the reverb of the preceding burst finish before measuring silence.
  await page.waitForTimeout(730)
  await reset()
  assert.equal(await page.evaluate(()=>{
    const request=ArchiveAudio.play(3,1,'hit','air')
    ArchiveAudio.stop()
    return request
  }),false)
  assert.equal((await measure('cancel pending play',460)).peak,0)
  await reset();assert(await effect(3,.5,'spring'))
  const end=await measure('spring',5450)
  assert(peakBetween(end,.03,1.3)>.02,'rain')
  assert(peakBetween(end,1.46,3.8)>.025,'bird')
  assert(peakBetween(end,4,5.1)<.01,'knocks must wait for the player')
  await reset()
  assert(await effect(3,.5,'knock'))
  expectKnocks(await measure('knock',955))
  await reset()
  assert(await effect(3,.5,'spring'))
  await page.waitForTimeout(245)
  await page.evaluate(()=>ArchiveAudio.stop())
  await page.waitForTimeout(200);await reset()
  assert.equal((await measure('cancel scheduled notes',4880)).peak,0)
  await reset()
  assert.equal(await effect(2,0,'hit','water'),false)
  assert.equal((await measure('zero',300)).peak,0)
  await finish()
}
if(require.main===module)(async()=>{
  const browser=await launch()
  try{
    for(const mode of ['normal','slow','missing','corrupt','blocked'])await run(browser,mode)
    console.log('PASS gestures, variation, clipping, polyphony, spring, mute, cancellation and WAV/Web Audio errors')
  }finally{await browser.close()}
})()
