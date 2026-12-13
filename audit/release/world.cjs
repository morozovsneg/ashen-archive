// Run from the game root against the static game server. Throwaway Chromium contexts only.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const S=require('../../next/storage'), E=require('../../next/engine'), V=require('../../design/table-lab/veil');
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:19422';
function profile(done, mature=false){
 const s=E.create();
 s.worldDone=E.content.world.slice(0,done).map(x=>x.id);
 s.thirdUnlocked=done>=2;s.world=done>=1;
 s.veil=V.initial();s.veil.cleared=1;
 for(const id of mature?Object.keys(s.stock):['fire','earth','air','water','lava']){
    s.seen.add(id);s.stock[id]=[mature?88:12,0,0,0];s.records[id]=0;
 }
 s.sources=[{id:'fire',q:0,progress:.4,bank:1},{id:'earth',q:0,progress:0,bank:2}];
 return s;
}
async function run(b,mode, w, h){
 const s=mode==='matrix'?profile(12,true):mode==='middle'?profile(5,true):mode==='late'?profile(11,true):mode==='bridge'?profile(1):profile(0);
 if(mode==='matrix'){
    for(const id of Object.keys(s.stock))s.stock[id][0]=20000;
    for(const q of E.content.world)s.worldUpgrades[q.id]=2;
 }
 if(mode==='late'){
    s.stock['aurora-spirit'][0]=1;
    s.stock.fire[0]=555;s.stock.earth[0]=555;
 }
 if(mode==='middle')s.stock.life[0]=2;
 if(mode==='clock'){
   assert(E.startWorld(s,'hearth').ok);
   s.worldJob.remaining=6;
 }
 const p=await b.newPage({viewport:{width:w,height:h},hasTouch:w<=500,storageState:{cookies:[],origins:[{origin,localStorage:[{name:S.key,value:S.encode(s,{})}]}]}});
 p.setDefaultTimeout(7500);
 const errors=[];
 p.on('response',q=>{if(q.status()>=400)errors.push(q.url())})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('requestfailed',q=>{if(['script','stylesheet'].includes(q.resourceType()))errors.push(q.url()+' '+q.failure()?.errorText)})
 const snap=()=>p.evaluate(()=>TableLab.snapshot());
 const click=async selector=>p.locator(selector).first()[w<=500?'tap':'click']();
 const shot=async label=>{
  await p.waitForTimeout(620);
  await p.screenshot({path:'audit/release/world-'+mode+'-'+label+w+'.jpg'});
  const data=await p.evaluate(()=>{
   const el=document.querySelector('.w-world');
   if(!el)return null;
   const box=el.getBoundingClientRect(), head=el.querySelector('.panel-header');
   if(head.getBoundingClientRect().top<box.top-1)throw Error('Clipped map header');
   return [el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight,box.top,box.height,el.querySelector('img')?.naturalWidth];
  });
  assert(data,mode+' missing panel');assert(data[0]<=1,mode+' horizontal overflow '+data);assert(data[4]>0,mode+' missing art');
  if(data[1]>2)console.log(mode,w,label,'vertical scroll',data[1]);
 };
 try{
  await p.goto(origin+'/game.html');
  await p.waitForSelector('body:not(.assets-pending)');
  await click('#nav-world');
  await p.waitForSelector('.w-world');
  assert.equal(await p.locator('.w-path button').count(),12);
  await shot('open');
  if(mode==='matrix'){
   for(const [width,height] of [[320,640],[390,844],[730,768],[731,540],[1024,768],[1440,810]]){
    await p.setViewportSize({width,height});
    for(const place of E.content.world){
     await click('.w-path [data-site="'+place.id+'"]');
     assert.equal(await p.locator('.w-scene h3').textContent(),place.name);
     const data=await p.evaluate(()=>{
      const panel=document.querySelector('.w-world');
      const el=panel.querySelector('.w-art');
      const header=panel.querySelector('.panel-header');
      const text=panel.querySelectorAll('h3,h4,.w-need,.w-total,.w-item');
      const over=[...text].filter(x=>x.scrollWidth-x.clientWidth>2);
      return [panel.scrollWidth-panel.clientWidth,header.getBoundingClientRect().top-panel.getBoundingClientRect().top,over.map(x=>x.textContent)];
     });
     assert(data[0]<=1&&data[1]>=0&&data[2].length===0,width+' '+place.name+' layout '+JSON.stringify(data));
     await p.waitForFunction(()=>document.querySelector('.w-art')?.naturalWidth>0);
    }
    await p.screenshot({animations:'disabled',path:'audit/release/world-matrix-'+width+'.jpg'});
   }
   await click('[data-site-story="archive-heart"]');
   await p.waitForSelector('.w-story');
   await p.screenshot({animations:'disabled',path:'audit/release/world-finale.jpg'});
   await click('.w-story .primary');
   assert.equal(await p.locator('#overlay:visible').count(),0);
   console.log('PASS 72 combinations including chapter boundaries and max-level funds');
  }
  if(mode==='middle'){
   await click('[data-w-resource=brick]');assert.match(await p.locator('.w-hint').textContent(),/III/);
   await click('[data-w-resource=life]');assert.match(await p.locator('.w-hint').textContent(),/Вода I/);
  }
  if(mode==='clock'){
   await p.waitForSelector('.w-story',{timeout:9500});
   await shot('completed');
   assert.equal((await snap()).worldDone[0],'hearth');
   await click('.w-story .primary');
   await p.waitForSelector('.d-shelf');
  }
  if(mode==='start'){
   await click('[data-site="archive-heart"]');await shot('locked');
   assert.equal((await p.locator('.w-path [aria-pressed=true]').getAttribute('data-site')),'archive-heart');
   await click('.w-work .w-forward');
   await click('[data-w-resource=fire]');assert.match(await p.locator('.w-hint').textContent(),/Кузн/);
   await click('[data-world-start=hearth]');await shot('confirm');
   await click('[data-world-return]');assert.equal((await snap()).stock.fire[0],12);
   await click('[data-world-start=hearth]');await click('[data-world-confirm=hearth]');await shot('building');
   const started=await snap();assert.equal(started.worldJob.id,'hearth');assert.equal(started.stock.fire[0],4);
   const elapsed=async()=>+(await p.locator('.w-scale').getAttribute('aria-valuenow'));
   const first=await elapsed();
   await p.waitForTimeout(1300);assert((await elapsed())>first);
   await p.reload();await p.waitForSelector('body:not(.assets-pending)');await click('#nav-world');await p.waitForSelector('.w-running');
   assert.equal((await snap()).stock.fire[0],4);
  }
  if(mode==='bridge'){
   await click('[data-hint=clay]');await p.waitForSelector('[data-w-reveal=clay]');
   await click('[data-w-reveal=clay]');assert.match(await p.locator('.w-hint').textContent(),/Земля I \+ Вода I/);
   await click('[data-world-goal=bridge]');assert.equal((await snap()).trackedWorld,'bridge');
  }
  if(mode==='late'){
   await click('[data-w-resource=aurora-spirit]');assert.match(await p.locator('.w-hint').textContent(),/III/);
   await click('[data-site=hearth]');await shot('upgrade');
   for(let i=0;i<3;i++){
    await click('[data-upgrade-site=hearth]');
    await click('[data-upgrade-confirm=hearth]');
    assert.equal((await snap()).worldUpgrades.hearth,i+1);
   }
   assert.equal((await snap()).stock.earth[0],135);
   assert.equal(await p.locator('[data-upgrade-site=hearth]').count(),0);
   await click('[data-site-story=hearth]');await click('[data-world-return]');
   await click('.w-post .w-forward');await p.waitForSelector('.w-need');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',mode,w);
 }catch(e){console.error(errors,e.message,(await p.locator('body').innerText()).slice(-300));await p.screenshot({path:'audit/release/world-error-'+mode+w+'.jpg'});process.exitCode=1}
 finally{await p.close()}
}
;(async()=>{const b=await chromium.launch({channel:'msedge'});try{
 const trials=[['matrix',1280,800],['middle',1366,800],['start',390,844],['bridge',320,640],['late',390,844],['clock',1280,720],['start',1280,800]];
 for(const t of trials)if(!process.argv[2]||process.argv[2]===t[0])await run(b,...t);
}finally{await b.close()}})();
