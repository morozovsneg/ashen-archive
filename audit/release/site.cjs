const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url=process.env.SITE_URL || 'http://127.0.0.1:19422/'
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 try{
  const errors=[]
  for(const [width,height] of [[1366,768],[390,844],[320,640],[768,1024],[844,390],[1920,1080],[1024,768]]){
   const page=await b.newPage({viewport:{width,height},hasTouch:width<900,reducedMotion:width<375?'reduce':'no-preference'})
   page.on('pageerror',err=>errors.push(err.message))
   page.on('requestfailed',q=>{console.error(q.url(),q.failure());errors.push(q.failure())})
   page.on('response',res=>{if(res.status()>=400)errors.push([res.status(),res.url()])})
   const screenshot=async suffix=>{await page.waitForTimeout(620);await page.screenshot({path:'audit/release/site'+width+suffix+'.jpg',quality:90,fullPage:true})}
   page.setDefaultTimeout(7500)
   await page.goto(url)
   await page.evaluate(()=>document.fonts.ready)
   await page.waitForSelector('button[data-slot="center"]')
   await screenshot('')
   const {w,h,bytes,audio}=await page.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,bytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0),audio:performance.getEntriesByType('resource').filter(r=>r.name.endsWith('mp3')).length}))
   console.log(width,height,w,h,bytes,audio)
   assert(w<=width,'horizontal overflow')
   assert(!audio,'audio fetched without click')
   assert.equal(await page.locator('.play').getAttribute('href'),'game.html?build=5.9.0')
   assert.equal(await page.locator('.practice').getAttribute('href'),'game.html?learn=1&build=5.9.0')
   if(width===390||width===1366||width===320){
    const hit=async selector=>{const el=page.locator(selector);await el[width<900?'tap':'click']()}
    await hit('[data-slot=center]'); await screenshot('flip')
    await hit('[data-chapter="1"]'); await screenshot('fire')
    await hit('[data-chapter="2"]'); await screenshot('book')
    await hit('[data-slot=left]');await page.waitForTimeout(650)
    assert.equal(await page.locator('.card.flipped[data-slot=center]').count(),1)
    await hit('[data-slot=center]');await page.waitForTimeout(650)
    assert.equal(await page.locator('.card.flipped').count(),0)
    await hit('[data-chapter="0"]')
   }
   await page.close()
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
