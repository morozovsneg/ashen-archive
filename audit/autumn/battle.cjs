// From game/: NODE_PATH=... node audit/autumn/battle.cjs
// Test isolated save slots through the public UI. No player saves or wall-clock skips.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const E=require('../../next/engine')
const S=require('../../next/storage')
const V=require('../../design/table-lab/veil')
const origin=process.env.ASH_ORIGIN||'http://127.0.0.1:19422'
const widths=[[320,640],[360,740],[375,667],[390,844],[667,375],[844,390],[768,1024],[1024,640],[1280,800],[1440,900]]
function finalProfile(){
  const s=E.create()
  assert.equal(E.craft(s,[{id:'fire',q:0},{id:'earth',q:0}],1).id,'lava')
  s.veil=V.initial()
  for(const id of Object.keys(s.stock)){
    s.seen.add(id);s.stock[id]=[1000,300,42,1];s.records[id]=3
  }
  s.gold=141;s.worldDone=['hearth','bridge','tower'];s.thirdUnlocked=true;s.world=true
  s.sources=[{id:'fire',q:3,progress:.4,bank:1},{id:'earth',q:1,progress:0,bank:2}]
  s.veil.cleared=8
  s.veil.red=['clay']
  s.veil.deck=['clay','earth','air','water','lava'].map(id=>({id,q:2}))
  s.q=Object.fromEntries(s.veil.deck.map(c=>[c.id,c.q]))
  s.veil.deck.find(c=>c.id==='air').q=0 // old expedition, rank was changed at the table
  return s
}
async function check(browser,width,height,late){
  const s=late?finalProfile():null
  const p=await browser.newPage({
    storageState:late?{cookies:[],origins:[{origin,localStorage:[{name:S.key,value:S.encode(s,{})}]}]}:undefined,
    viewport:{width,height},hasTouch:width<600
  })
  const errors=[]
  p.setDefaultTimeout(11000)
  p.on('pageerror',err=>errors.push(String(err)))
  p.on('requestfailed',q=>console.log(width,q.url(),q.failure()))
  const snap=()=>p.evaluate(()=>TableLab.snapshot())
  const click=selector=>p.locator(selector).first()[width<600?'tap':'click']()
  const v=key=>click('[data-veil="'+key+'"]')
  const screen=async tag=>{
    await p.evaluate(()=>document.fonts.ready)
    const metrics=await p.locator('.panel').evaluate(el=>{
      const all=[el,...el.querySelectorAll('.va-roster,.va-fight,.va-badges,.va-row,.va-name,.va-meters,.va-timeline,.va-bottom,.va-meter')]
      const overflow=all.filter(e=>e.scrollWidth-e.clientWidth>2).map(e=>[e.className,e.scrollWidth-e.clientWidth])
      const count=[...el.querySelectorAll('.card .va-quantity')].map(e=>{
        const a=e.getBoundingClientRect(),b=e.closest('.card').getBoundingClientRect()
        return [e.textContent,Math.abs(a.bottom-b.bottom),Math.abs(a.right-b.right)]
      })
      return {overflow,count,scroll:el.scrollHeight-el.clientHeight}
    })
    if(process.env.ASH_SHOTS)await p.screenshot({path:'audit/autumn/battle-'+tag+'-'+width+'.jpg',animations:'disabled'})
    assert.deepEqual(metrics.overflow,[],tag+' '+JSON.stringify(metrics.overflow))
    assert(metrics.count.every(([n,b,r])=>/^\d+$/.test(n)&&b<=5&&r<=5),tag+' '+JSON.stringify(metrics.count))
    if(metrics.scroll>2)console.log(width,tag,'panel vertical scroll',metrics.scroll)
  }
  const aim=async(id,defend=false,tag='')=>{
    const before=await snap(),run=before.veil.run
    const index=run.hand.findIndex(c=>c.id===id)
    assert(index>=0,id+' missing')
    const predicted=V.preview(before,index,defend)
    await v('aim:'+index)
    if(defend)await v('guard')
    const meter=async key=>(await p.locator('.va-'+key).getAttribute('aria-label'))
    for(const [which,now,after] of [['heart',run.hp,predicted.hp],['lamp',run.light,predicted.light]]){
      const label=await meter(which)
      assert(label.includes(' '+now+' из'),label)
      if(now!==after)assert(label.endsWith('после хода '+after),label)
    }
    const choice=p.locator('.va-fight .is-chosen')
    assert.equal(await choice.locator('.va-badges b').textContent(),String(predicted.damage))
    assert.equal(await choice.locator('.card .va-quantity').textContent(),String(before.stock[id][run.hand[index].q]))
    assert.deepEqual((await snap()).veil.run,run,'Preview must not spend a turn')
    if(tag)await screen(tag)
    return predicted
  }
  const play=async(id,defend=false,tag='')=>{
    const before=await snap()
    const c=before.veil.run.hand.find(x=>x.id===id)
    const expected=await aim(id,defend,tag)
    await v('play')
    const after=await snap()
    assert.equal(after.veil.run.hp,expected.hp)
    assert.equal(after.veil.run.light,expected.light)
    assert.equal(after.stock[id][c.q],before.stock[id][c.q]-Number(!expected.red))
    return after
  }
  const reload=async()=>{
    await p.reload()
    await p.waitForSelector('body:not(.assets-pending)')
    await click('#nav-table')
  }
  try{
    await p.goto(origin+'/game.html')
    await p.waitForSelector('body:not(.assets-pending)')
    if(late)await click('#nav-table')
    else{
      await click('[data-hand=fire]')
      await click('[data-hand=earth]')
      await click('#craft')
      await p.waitForSelector('.inspector')
      for(let step=0;step<3;step++)await click('.a-teach .primary')
      await v('open')
    }
    const story=await p.evaluate(index=>AshStory.guardians[index],late?8:0)
    assert.equal(await p.locator('.va-verse').textContent(),story.before)
    await screen(late?'late':'deck')
    if(late){
      assert.equal(await p.locator('[data-veil="rank:air:2"]').getAttribute('aria-pressed'),'true')
      await v('filter:1')
      await v('rank:clay:0')
      await screen('ranks')
      await v('rank:clay:2')
      await v('start')
      await play('clay',false,'crimson')
      await play('earth')
      await play('air',true,'shield')
      await reload()
      assert(await p.locator('[data-veil=guard]').isDisabled())
      await play('water')
      await play('lava',false,'finish')
      assert.equal((await snap()).veil.run.phase,'camp')
      assert.equal(await p.locator('.va-verse').textContent(),story.after)
      assert.match(await p.locator('.panel').innerText(),/девять стражей побеждены.*сохранить победу/i)
      assert.match(await p.locator('.va-crossroad').innerText(),/повтор.*привратник/i)
      await screen('last-camp')
      await v('prize');await v('take:0');await screen('ending')
      assert.equal((await snap()).veil.cleared,9)
      assert.equal(await p.locator('.va-sparks>span').textContent(),'+1 искра · теперь 1')
      assert.match(await p.locator('.panel').innerText(),/воспоминания/)
    }else{
      const badges=p.locator('.va-piece:has([data-veil="choose:lava:0"]) .va-badges')
      assert.deepEqual(await badges.locator('svg').evaluateAll(s=>s.map(x=>x.classList[1])),['va-g0','va-ghit'])
      assert.equal(await badges.locator('b').textContent(),'4')
      assert.match(await p.locator('.va-piece:has([data-veil="choose:water:0"]) .va-badges').getAttribute('title'),/Влага.*здоровья/)
      const order=await p.locator('.va-grid .card').evaluateAll(cards=>cards.map(c=>c.dataset.veil.split(':')[1]))
      await v('choose:lava:0')
      await v('choose:lava:0')
      await v('start')
      assert.deepEqual((await snap()).veil.run.hand.map(c=>c.id),order,'The first selected card cannot move when the duel starts')
      await screen('opening')
      await click('.va-rules summary')
      await screen('rules')
      await click('.va-rules summary')
      await aim('water',false,'full')
      assert.match(await p.locator('.va-bottom').textContent(),/Лечение.*не сработает/)
      await aim('earth',true,'compare')
      await v('guard')
      await play('lava',false,'strike')
      await reload()
      await play('fire',false,'combo')
      assert.equal((await snap()).veil.sparks,0)
      assert.equal(await p.locator('.va-verse').textContent(),story.after)
      await screen('camp')
      await v('rest')
      await screen('second')
      await v('start')
      await play('air')
      await play('water',true,'healing')
      await play('fire')
      await v('prize')
      await screen('choose')
      assert.match(await p.locator('.va-reclaim').first().textContent(),/\+2 копии/)
      await v('take:0')
      await screen('loot')
      const after=await snap()
      assert.equal(after.veil.sparks,2)
      assert.match(await p.locator('.va-return').innerText(),/\+2 копии/)
      assert.deepEqual(after.veil.red,['lava'])
      assert.equal(after.veil.run,null)
      await click('.va-return [data-awake-open="lava"][data-q="0"]')
      await p.waitForSelector('.e-awaken')
    }
    assert.deepEqual(errors,[])
    console.log('PASS',width,late?'final duel':'tutorial, defence forecast, combo, healing, reward')
  }catch(e){
    if(process.env.ASH_SHOTS)await p.screenshot({path:'audit/autumn/battle-error-'+width+'.jpg'})
    throw e
  }finally{await p.close()}
}
;(async()=>{
  const browser=await chromium.launch({channel:'msedge'})
  try{
    for(const [w,h] of widths){
      if(process.argv[2]&&!process.argv.slice(2).includes(String(w)))continue
      const y=Number(process.env.ASH_HEIGHT)||h
      await check(browser,w,y,false)
      await check(browser,w,y,true)
    }
  }finally{await browser.close()}
})()
