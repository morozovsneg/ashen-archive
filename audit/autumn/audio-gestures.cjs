// End-to-end controls against the same effect meter as audio.cjs.
const assert=require("node:assert/strict")
const {launch,prepare}=require("./audio.cjs")

async function exercise(browser,mobile){
  const {page,measure,action,finish}=await prepare(browser,mobile?'touch':'mouse',mobile)
  const instrument=()=>page.evaluate(()=>{
    const play=ArchiveAudio.play
    window.logSound=[]
    ArchiveAudio.play=(q,v,kind='pick',id)=>{
      window.logSound.push({q,v,kind,id})
      return play(q,v,kind,id)
    }
  })
  const reload=async()=>{
    await page.reload()
    await page.waitForSelector('body:not(.assets-pending) [data-hand=water]')
    await instrument()
  }
  await instrument()
  async function hear(control,cues,duration=545){
    await page.evaluate(release=>{
      window.logSound=[]
      if(release)document.addEventListener("pointerup",resetMeter,{once:true,capture:true})
      else resetMeter()
    },typeof control==='string')
    if(typeof control==='string')await action(control)
    else await control()
    const signal=await measure(cues||'mute',duration)
    const calls=await page.evaluate(()=>window.logSound)
    assert.equal(calls.map(x=>x.kind).join(','),cues,String(control))
    if(cues)assert(signal.peak>.015,cues+' inaudible')
    else assert.equal(signal.peak,0,'mute failed')
    return {...signal,calls}
  }
  const fire='[data-hand=fire]',earth='[data-hand=earth]',water='[data-hand=water]',toggle='[data-desk=sound]'
  assert.equal((await hear(fire,'pick')).calls[0].id,'fire')
  await hear(fire,'return')
  await hear(fire,'pick')
  await hear(earth,'pick')
  const discovery=await hear('#craft','fuse,new',2100)
  assert(discovery.last>905)
  assert(discovery.calls.every(x=>x.id==='lava'))
  await action('.inspector .close')

  if(!mobile){
    const drag=async target=>{
      const hand=page.locator(water)
      await hand.scrollIntoViewIfNeeded()
      const a=await hand.boundingBox(),b=await page.locator(target).boundingBox()
      await page.mouse.move(a.x+a.width/2,a.y+a.height/2)
      await page.mouse.down()
      await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:10})
      await page.mouse.up()
    }
    await hear(async()=>{
      await page.locator(water).hover()
      await page.mouse.down()
      await page.waitForSelector('.inspector')
      await page.mouse.up()
    },'lift')
    await action('.inspector .close')
    await hear(()=>drag('[data-slot="0"]'),'lift,drop')
    await hear('[data-slot="0"] [data-inspect]','lift')
    await action('.inspector .close')
    await hear('[data-remove="0"]','return')
    await hear(()=>drag('#settings-open'),'lift,return')
    await hear(fire,'pick')
    await hear(earth,'pick')
    await hear('#craft','fuse,success',1400)
  }

  await hear('#nav-atlas','page')
  await hear('[data-desk="nextPage"]','page')
  await hear('[data-desk="prevPage"]','page')
  await hear('[data-desk="look:fire"]','page')
  await hear('[data-desk="flip"]','flip')
  await action('.inspector .close')
  await action('.d-shelf .close')

  await action('#nav-table')
  await hear('[data-veil^="choose:lava"]','aim')
  await hear('[data-veil^="choose:lava"]','aim')
  await action('[data-veil=start]')
  await hear('[data-veil^="aim:"]','aim')
  await hear('[data-veil=guard]','aim')
  await hear('[data-veil=play]','hit',900)
  for(let turn=1;turn<5&&await page.locator('[data-veil^="aim:"]').count();turn++){
    await hear('[data-veil^="aim:"]','aim',180)
    await hear('[data-veil=play]','hit',320)
  }
  await action('[data-veil=prize]')
  await hear('[data-veil="take:0"]','new',1560)
  await hear('[data-veil^="look:"]','lift')
  await action('.inspector .close')

  const music=page.locator('input[data-music-volume]')
  const percent=async(attr,value)=>{
    assert.equal(+await page.locator('input['+attr+']').inputValue(),value)
    assert.equal(await page.locator('['+attr+']+output').innerText(),Math.round(value*100)+'%')
  }
  await action('#settings-open')
  await percent('data-music-volume',.14)
  await music.press('Home')
  await percent('data-music-volume',0)
  assert.match(await page.locator('[data-music]').innerText(),/^Включить/)
  await action('[data-music]')
  await percent('data-music-volume',.14)
  await music.press('ArrowRight')
  await percent('data-music-volume',.15)
  await reload()
  await action('#settings-open')
  await percent('data-music-volume',.15)
  await action('.settings-panel .close')

  // Preferences survive a real reload. Both the mute button and zero slider
  // must cut the signal, including any previews or scheduled tails.
  await action(toggle)
  await reload()
  await hear(water,'')
  await hear(water,'')
  await hear(toggle,'pick')
  async function volume(value){
    await action('#settings-open')
    const slider=page.locator('input[data-volume]')
    await slider.press(value===1?'End':'Home')
    const steps=Math.round(value/Number(await slider.getAttribute('step')))
    if(value!==1)for(let i=0;i<steps;i++)await slider.press('ArrowRight')
    await percent('data-volume',value)
    await action('.settings-panel .close')
    await reload()
    await action('#settings-open')
    await percent('data-volume',value)
    await action('.settings-panel .close')
  }
  await volume(.2)
  const low=await hear(water,'pick')
  assert.equal(low.calls[0].v,.2)
  await volume(1)
  const high=await hear(water,'pick')
  assert.equal(high.calls[0].v,1)
  assert(high.rms>low.rms*2,'ineffective slider')
  await volume(0)
  await hear(water,'')
  if(mobile)await hear(toggle,'pick')
  else {
    await action('#settings-open')
    assert.match(await page.locator('[data-sound]').innerText(),/^Включить/)
    await hear('[data-sound]','pick')
    await percent('data-volume',.5)
  }
  await finish()
}
async function website(browser){
  const {page,measure,reset,action,finish}=await prepare(browser,'website')
  const files=[]
  page.on('request',req=>{if(req.url().includes('assets/audio/card-'))files.push(req.url())})
  await action('#fan [data-slot=center]')
  assert.equal(await page.evaluate(()=>typeof window.ArchiveAudio),'undefined')
  await action('#music')
  await page.waitForFunction(()=>window.ArchiveAudio)
  await reset();await action('#fan [data-slot=center]')
  assert((await measure('flip',445)).peak>.02)
  await reset();await action('nav button[aria-pressed=false]')
  assert((await measure('page',550)).peak>.02)
  await action('#music')
  await page.waitForSelector('#music[aria-pressed=false]')
  await reset();await action('#fan [data-slot=center]')
  assert.equal((await measure('disabled',440)).peak,0)
  assert.deepEqual(files,[])
  await finish()
}
;(async()=>{
  const browser=await launch()
  try{
    await website(browser)
    await exercise(browser,false)
    await exercise(browser,true)
    console.log("PASS site, table, long press, drag, fusion, atlas, battle, loot, mute, persisted gain and touch")
  }finally{await browser.close()}
})()
