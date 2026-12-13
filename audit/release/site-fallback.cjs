const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const origin='http://127.0.0.1:19422'
const key='ashen-archive.next.v1'
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 try{
  for (const mode of ['scripts disabled','invalid save','storage blocked']) {
    const context=await b.newContext({
      storageState:{cookies:[],origins:[{origin,localStorage:[{name:key,value:'{broken'}]}]},
      javaScriptEnabled:mode!=='scripts disabled',
      viewport:{width:360,height:740}
    })
    const page=await context.newPage()
    if(mode==='storage blocked')await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get:()=>{throw new Error('test store is blocked')}}))
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    await page.goto(origin)
    assert.equal(await page.locator('#fan .card').count(),3)
    assert.equal(await page.locator('.play strong').innerText(),'Играть')
    assert.equal(await page.locator('.practice small').innerText(),'Без сохранения')
    assert.equal(await page.locator('.journey').isVisible(),false)
    assert.equal(await page.locator('.save').isVisible(),true)
    if(mode!=='scripts disabled')assert.equal(await page.locator('.save').innerText(),'Не удалось прочитать сохранение')
    assert.equal(await page.locator('#music').isVisible(),mode!=='scripts disabled')
    assert.deepEqual(errors,[])
    if(mode==='invalid save')assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),'{broken')
    console.log('PASS',mode)
    await context.close()
  }
 }finally{await b.close()}
})()
