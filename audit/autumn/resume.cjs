// Browser journeys from a clean profile. Use the real UI for every mutation,
// including import, reset and recovery. No injected saves or simulated clocks.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const origin=process.env.ASH_ORIGIN||'http://127.0.0.1:19422'
const key=require('../../next/storage.js').key
const report=async page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
async function fileData(download){
  const stream=await download.createReadStream()
  const pieces=[]
  for await (const chunk of stream)pieces.push(chunk)
  return Buffer.concat(pieces)
}
async function journey(browser, width, height){
  const context=await browser.newContext({viewport:{width,height},locale:'ru-RU',hasTouch:width<500,acceptDownloads:true})
  const errors=[],dialogs=[]
  const page=await context.newPage()
  const open=async p=>{
    p.setDefaultTimeout(9200)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('dialog',async d=>{dialogs.push(d.message());await d.accept()})
    await p.goto(origin+'/game.html')
    await p.waitForSelector('body:not(.assets-pending)')
  }
  const action=async selector=>{
    const loc=page.locator(selector).first()
    await (width<500?loc.tap():loc.click())
  }
  const download=async selector=>{
    const [item]=await Promise.all([page.waitForEvent('download'),action(selector)])
    return fileData(item)
  }
  const reload=async()=>{
    await page.reload()
    await page.waitForSelector('body:not(.assets-pending)')
  }
  const assertFirst=async step=>{
    await page.waitForSelector('.a-teach')
    assert((await page.locator('.a-teach').innerText()).includes((step+1)+' / 3'),'lesson step '+step)
    const s=await report(page)
    assert.equal(s.ui.lesson.step,step)
    assert.equal(s.ui.lesson.id,'dust')
    assert.equal(s.ui.experiments.length,1)
    assert.equal(s.ui.experiments[0].id,'dust')
    assert.equal(s.core.data.stock.dust[0],1)
    assert.equal(s.core.data.seen.length,5)
  }
  const checkProfile=async(count,id)=>{
    const state=await report(page)
    assert.equal(state.core.data.seen.length,count)
    if(id)assert.equal(state.core.data.stock[id][0],1)
    assert.equal(state.preferences.still,true)
    assert.equal(state.preferences.font,'Golos')
    assert.equal(state.ui.lesson,null)
    assert(!(await page.locator('#save-notice').isVisible()))
  }
  const afterAutosave=async()=>{
    const now=(await report(page)).savedAt
    await page.waitForFunction(([k,t])=>JSON.parse(localStorage.getItem(k)).savedAt>t+2400,[key,now])
  }
  try{
    await open(page)
    // An unexpected pair must get the same lesson as the suggested Fire + Earth.
    await action('[data-hand=earth]')
    await action('[data-hand=air]')
    await action('#craft')
    await reload() // Closing during the reveal must still commit exactly one discovery.
    await assertFirst(0)
    for(let i=1;i<=2;i++){
      await action('.a-teach .primary')
      await reload()
      await assertFirst(i)
    }
    await action('.a-teach .primary')
    await page.waitForSelector('.a-teach',{state:'detached'})
    await reload()
    assert.equal((await report(page)).ui.lesson,null)
    assert(!(await page.locator('.a-teach').isVisible()))
    assert.equal((await report(page)).ui.experiments.length,1)
    console.log('PASS',width,'reload during discovery and on each lesson step')
    await action('#settings-open')
    await action('[data-font="Golos"]')
    await action('[data-table-motion]')
    const bytes=await download('[data-save-download]')
    const snapshot=JSON.parse(bytes.toString())
    assert.equal(snapshot.preferences.still,true)
    assert.equal(snapshot.preferences.font,'Golos')
    assert.equal(snapshot.core.data.stock.dust[0],1)
    await action('[data-game-reset]')
    const archived=await download('[data-game-reset-confirm]')
    assert.equal(JSON.parse(archived.toString()).core.data.stock.dust[0],1)
    await afterAutosave()
    await checkProfile(4)
    await action('[data-hand=fire]')
    await action('[data-hand=earth]')
    await action('#craft')
    await page.waitForSelector('.a-teach')
    await action('.inspector .close')
    await reload()
    await checkProfile(5,'lava')
    await action('#settings-open')
    // Restore the profile before the reset, not the most recent periodic save.
    await download('[data-save-restore]')
    await page.waitForSelector('[data-hand=dust]')
    await checkProfile(5,'dust')
    assert.equal((await report(page)).core.data.stock.lava[0],0)
    // The last restoration is itself reversible.
    await action('#settings-open')
    await download('[data-save-restore]')
    await page.waitForSelector('[data-hand=lava]')
    await checkProfile(5,'lava')
    assert.equal((await report(page)).core.data.stock.dust[0],0)
    console.log('PASS',width,'display preferences, export and reset recovery after autosaves')
    await action('#settings-open')
    const [previous]=await Promise.all([page.waitForEvent('download'),page.locator('[data-save-import]').setInputFiles({
      name:'keeper.json',mimeType:'application/json',buffer:bytes
    })])
    assert.equal(JSON.parse((await fileData(previous)).toString()).core.data.stock.lava[0],1)
    await page.waitForSelector('[data-hand=dust]')
    await afterAutosave()
    await checkProfile(5,'dust')
    await action('#settings-open')
    await download('[data-save-restore]')
    await page.waitForSelector('[data-hand=lava]')
    await checkProfile(5,'lava')
    assert.equal(dialogs.length,4)
    console.log('PASS',width,'file import and recovery of previous game')
    // Let another tab move on, then return after a few automatic saves.
    // A paused tab may export its own snapshot or reload. Import, reset or
    // backup replacement would mutate its in-memory state before failing.
    const second=await context.newPage()
    await open(second)
    const notice=page.locator('#save-notice')
    await notice.waitFor()
    assert((await notice.innerText()).includes('вкладк'))
    assert(await page.locator('.workbench').evaluate(n=>n.inert))
    assert(await page.locator('#overlay').evaluate(n=>n.inert))
    const controls=notice.locator('button')
    assert.equal(await notice.locator('input').count(),0,'paused tab cannot import')
    assert.deepEqual(await controls.allTextContents(),['Скачать прогресс','Перезагрузить'])
    const exportButton=await controls.first().elementHandle()
    for(const selector of ['[data-hand=earth]','[data-hand=air]','#craft']){
      const card=second.locator(selector).first()
      await (width<500?card.tap():card.click())
    }
    await second.waitForSelector('[data-hand=dust]')
    await afterAutosave()
    await page.bringToFront()
    assert(await exportButton.evaluate(n=>n.isConnected),'notification should keep keyboard focus across saves')
    const paused=JSON.parse((await download('#save-notice button')).toString())
    assert.equal(paused.core.data.stock.lava[0],1)
    assert.equal(paused.core.data.stock.dust[0],0)
    assert.equal(paused.core.data.seen.length,5,'previous tab preserves its exportable progress')
    assert.equal((await report(second)).core.data.stock.dust[0],1)
    await second.close()
    await action('#save-notice button:last-of-type')
    await page.waitForSelector('[data-hand=dust]')
    await checkProfile(6,'lava')
    assert.equal((await report(page)).core.data.stock.dust[0],1)
    assert.deepEqual(errors,[])
    console.log('PASS',width,'two tabs, read-only snapshot export and reload of newer progress')
  }catch(e){console.error(width,errors,e.message.slice(0,320),dialogs);process.exitCode=1}
  finally{await context.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 try{
   for(const [w,h] of [[1366,768],[390,844]])await journey(b,w,h)
 }finally{await b.close()}
})().catch(err=>{console.error(err.message);process.exitCode=1})
