// Run from the game root with a local game server. Each browser context gets its own save.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const E=require('../../next/engine')
const S=require('../../next/storage')
const V=require('../../design/table-lab/veil')
const origin=process.env.ASH_ORIGIN||'http://127.0.0.1:19422'
async function check(browser,width,height){
  const s=E.create()
  assert.equal(E.craft(s,[{id:'fire',q:0},{id:'earth',q:0}],1).id,'lava')
  s.veil={...V.initial(),cleared:9,sparks:4,red:['lava']}
  const p=await browser.newPage({
    storageState:{cookies:[],origins:[{origin,localStorage:[{name:S.key,value:S.encode(s,{})}]}]},
    viewport:{width,height},hasTouch:width<600
  })
  const errors=[]
  p.setDefaultTimeout(7500)
  p.on('pageerror',err=>errors.push(String(err)))
  const snap=()=>p.evaluate(()=>TableLab.snapshot())
  const click=selector=>p.locator(selector).first()[width<600?'tap':'click']()
  const d=key=>click('[data-desk="'+key+'"]')
  const screen=async tag=>{
    await p.evaluate(()=>document.fonts.ready)
    const overflow=await p.locator('.panel').evaluate(el=>[el,...el.querySelectorAll('.va-roster,.va-fight,.va-badges,.va-row')].filter(e=>e.scrollWidth-e.clientWidth>2).map(e=>[e.className,e.scrollWidth-e.clientWidth]))
    assert.deepEqual(overflow,[],tag+' '+JSON.stringify(overflow))
    if(process.env.ASH_SHOTS)await p.screenshot({path:'audit/echoes/veil-'+tag+'-'+width+'.jpg',animations:'disabled'})
  }
  try{
    await p.goto(origin+'/game.html')
    await p.waitForSelector('body:not(.assets-pending)')

    await p.evaluate(()=>document.fonts.ready)
    const clipped=await p.locator('#hand-rail').evaluate(el=>{
      const r=el.getBoundingClientRect()
      return [...el.querySelectorAll('.e-peek .va-badges')].filter(k=>{
        const b=k.getBoundingClientRect()
        return !b.height||b.top<r.top||b.bottom>r.bottom
      }).map(k=>k.title)
    })
    assert.deepEqual(clipped,[])
    const all=await p.evaluate(()=>Object.keys(NextEngine.content.names).filter(id=>!AshStory.whispers[id]))
    assert.deepEqual(all,[])
    await click('#nav-atlas')
    await d('look:water')
    await click('.e-print summary')
    await screen('print')
    assert.equal((await snap()).veil.sparks,4)
    await click('.inspector .close')
    await d('look:water')
    assert.equal((await snap()).veil.sparks,4)
    await click('.e-print summary')
    await d('imprint:water:0')
    assert.equal((await snap()).veil.sparks,1)
    assert.equal(await p.locator('.e-print').count(),0)
    await screen('result')
    await p.reload()
    await p.waitForSelector('body:not(.assets-pending)')
    assert.deepEqual((await snap()).veil.red,['lava','water'])
    await click('#nav-atlas')
    await d('book:red')
    await screen('crimson')
    assert.equal(await p.locator('[data-plate=water]').count(),1)
    assert.deepEqual(errors,[])
    console.log('PASS',width,'badges and permanent imprints')
  }finally{await p.close()}
}
;(async()=>{const b=await chromium.launch({channel:'msedge'});try{
  for(const z of [[320,640],[390,844],[1280,800],[844,390]])await check(b,...z)
}finally{await b.close()}})()
