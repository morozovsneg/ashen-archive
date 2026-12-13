// Complete save in a disposable browser context. Reading pace must not start
// the two knocks. The final button explicitly triggers them.
const assert=require("node:assert/strict")
const E=require("../../next/engine")
const S=require("../../next/storage")
const V=require("../../design/table-lab/veil")
const {launch,prepare,peakBetween,expectKnocks}=require("./audio.cjs")

function completed(sound){
  const game=E.create()
  game.veil={...V.initial(),cleared:V.guardians.length}
  game.worldDone=E.content.world.map(p=>p.id)
  game.world=game.thirdUnlocked=game.lifeGuideSeen=true
  for(const id of Object.keys(game.stock)){
    game.stock[id]=[1,0,0,0]
    game.seen.add(id)
    game.records[id]=0
  }
  return {name:S.key,value:S.encode(game,{sound,audioVersion:1,volume:.5})}
}
async function story(browser,mobile,sound){
  const mode=(mobile?'touch ':'mouse ')+(sound?'audible':'mute')
  const {page,measure,reset,action,finish}=await prepare(browser,mode,mobile,completed(sound))
  const turn=async(selector,step)=>{
    await page.evaluate(()=>document.addEventListener("pointerup",resetMeter,{once:true,capture:true}))
    await action(selector)
    await page.waitForSelector('.d-ending[data-passage="'+step+'"]')
    if(!sound)assert.equal((await measure('passage '+step,355)).peak,0)
  }
  await action('[data-desk=ending]')
  await turn(mobile?'.a-leaf':'.a-finale [data-desk="thaw:1"]',1)
  if(sound&&!mobile){
    const spring=await measure('last thaw',5460)
    assert(peakBetween(spring,.025,1.3)>.02)
    assert(peakBetween(spring,1.46,3.8)>.025)
    assert(peakBetween(spring,4.1,5.1)<.01)
  }
  await turn('[data-desk="thaw:2"]',2)
  if(sound&&!mobile){
    const turnPage=await measure('letter',610)
    assert(turnPage.peak>.02&&turnPage.last<470)
  }
  await turn('[data-desk="thaw:3"]',3)
  const door=await measure('door',1120)
  if(sound)expectKnocks(door)
  else assert.equal(door.peak,0)
  await action('.d-ending .close')
  assert.match(await page.locator('.d-mission').innerText(),/Перечитать финал/i)
  assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).ui.springSeen,S.key),true)
  if(sound){
    // Leaving early must cancel future birdsong and any pending second knock.
    await action('[data-desk=ending]')
    await turn('.a-leaf',1)
    await action('.d-ending .close')
    await page.waitForTimeout(170)
    await reset()
    assert.equal((await measure('exit',2540)).peak,0)
  }
  await finish()
}
;(async()=>{
  const browser=await launch()
  try{
    await story(browser,false,true)
    await story(browser,true,false)
    await story(browser,true,true)
    console.log("PASS final card, letter, user-triggered knocks, mute and cancellation")
  }finally{await browser.close()}
})()
