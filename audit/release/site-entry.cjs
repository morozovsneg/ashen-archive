// Run from the project root against an isolated preview served on port 19422.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const E=require('../../next/engine')
const S=require('../../next/storage')
const V=require('../../design/table-lab/veil')
const url='http://127.0.0.1:19422/'
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 try{
  const fresh=E.create()
  for (const id of Object.keys(fresh.stock).slice(0,20)) {
    fresh.seen.add(id); fresh.stock[id][0]=3; fresh.records[id]=0
  }
  fresh.veil=V.initial();fresh.veil.cleared=4
  const fixture=S.encode(fresh,{})
  const page=await b.newPage({
   storageState:{cookies:[],origins:[{origin:new URL(url).origin,localStorage:[{name:S.key,value:fixture}]}]},
   viewport:{width:1280,height:800},reducedMotion:'reduce'
  })
  const errors=[]
  page.setDefaultTimeout(7500)
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
  page.on('requestfailed',q=>{if(q.failure()?.errorText!=='net::ERR_ABORTED')errors.push([q.url(),q.failure()])})
  page.on('response',res=>{if(res.status()>=400)errors.push([res.status(),res.url()])})
  await page.goto(url)
  await page.waitForSelector('.continue')
  assert.equal(await page.locator('#known').getAttribute('value'),'20')
  assert.equal(await page.locator('#fallen').getAttribute('value'),'4')
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),S.key),fixture)
  await page.click('#music')
  await page.waitForSelector('#music[aria-pressed=true]')
  await page.click('#music')
  await page.waitForSelector('#music[aria-pressed=false]')
  console.log('PASS isolated save is read-only, progress bars, audio control')
  for(const [width,height] of [[1280,800],[390,844],[320,640],[844,390],[650,380],[360,740],[915,412],[1440,900],[1024,1366],[800,600]]){
    await page.setViewportSize({width,height})
    if([1280,320,844,915].includes(width))await page.screenshot({path:'audit/release/siteBack'+width+'.jpg',quality:90,fullPage:true})
    for(const n of [0,1,2]){
      await page.click('[data-chapter="'+n+'"]')
      const dim=await page.evaluate(()=>({
        w:document.documentElement.scrollWidth,
        h:document.documentElement.scrollHeight,
        overlap:document.querySelector('.play').getBoundingClientRect().right>document.querySelector('.practice').getBoundingClientRect().left,
        cropped:[...document.querySelectorAll('.reverse,.actions a')].filter(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1).map(e=>[e.textContent,e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight])
      }))
      if(dim.w>width||dim.h>height+1||dim.overlap||dim.cropped.length)console.log(width,height,n,dim)
      assert(dim.w<=width&&!dim.overlap)
      assert(!dim.cropped.length)
    }
  }
  await page.setViewportSize({width:390,height:844})
  await page.click('.practice')
  await page.waitForURL('**/game.html?learn=1&build=5.9.0')
  await page.waitForSelector('body:not(.assets-pending)')
  assert.deepEqual(errors,[])
  assert.equal(await page.locator('dialog[open]').count(),0)
  await page.waitForFunction(()=>window.TableLab!=null)
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),S.key),fixture)
  await page.goBack()
  await page.click('.play')
  await page.waitForURL('**/game.html?build=5.9.0')
  await page.waitForSelector('body:not(.assets-pending)')
  assert.deepEqual(errors,[])
  assert.equal(await page.locator('dialog[open]').count(),0)
  await page.waitForFunction(()=>window.TableLab!=null)
  assert.equal(await page.evaluate(()=>TableLab.snapshot().veil.cleared),4)
  assert.deepEqual(errors,[])
  console.log('PASS no clipping or button overlap, training save isolation, continue opens the current game')
 }finally{await b.close()}
})()
