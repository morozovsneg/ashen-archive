const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const url='http://127.0.0.1:18820/design/atlas-next/screen.html';
const dir=path.join(__dirname,'evidence');fs.mkdirSync(dir,{recursive:true});
const screens=['table','sources','companion','atlas','mastery','world','memories','orders','sale','experiments','settings','components'];
const windows=['intro','discovery','card','awaken','level','offline','replace','confirm'];
const results=[],errors=[];
async function test(name,fn){try{await fn();results.push({name,status:'pass'});}catch(e){results.push({name,status:'fail',error:e.message});}console.log(results.at(-1));}
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 for(const [width,height]of [[1440,1000],[390,844],[320,568],[1271,674],[768,1024]]){
  const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.evaluate(()=>document.fonts.ready);
  for(const screen of screens)await test(`${width} ${screen}`,async()=>{
   await page.evaluate(screen=>window.postMessage({prototype:true,screen},location.origin),screen);
   await page.waitForTimeout(330);
   const size=await page.evaluate(()=>({w:innerWidth,scroll:document.documentElement.scrollWidth}));
   assert(size.scroll<=size.w,JSON.stringify(size));assert(await page.locator('.page-title h1').isVisible());if(screen==='table'){for(const selector of ['[data-action=craft]','.inventory-rail .card']){const r=await page.locator(selector).first().evaluate(e=>{const b=e.getBoundingClientRect();return {bottom:b.bottom,hit:e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}});assert(r.hit&&r.bottom<height-(width<=700?70:0),JSON.stringify({selector,...r}));}}
   if(width<=700){const nav=await page.locator('.bottom-nav').boundingBox();assert(nav.y>=0&&nav.y+nav.height<=height);assert.equal(await page.locator('.bottom-nav button').count(),5);}
   if(width===1440||width===390)await page.screenshot({path:path.join(dir,`${width}-${screen}.png`),fullPage:true,animations:"disabled"});
  });
  for(const overlay of windows)await test(`${width} window ${overlay}`,async()=>{
   await page.evaluate(overlay=>window.postMessage({prototype:true,overlay},location.origin),overlay);await page.waitForTimeout(330);
   assert(await page.locator('[role=dialog]').isVisible());
   const close=page.locator('.close-dialog');await close.click();assert.equal(await page.locator('[role=dialog]').count(),0);
   await page.evaluate(overlay=>window.postMessage({prototype:true,overlay},location.origin),overlay);await page.waitForTimeout(330);
   const m=await page.locator('.dialog').evaluate(e=>({scroll:e.scrollWidth,width:e.clientWidth,r:e.getBoundingClientRect().toJSON()}));assert(m.scroll<=m.width+1,JSON.stringify(m));assert(m.r.x>=0&&m.r.right<=width+1);
   if(width===1440||width===390)await page.screenshot({path:path.join(dir,`${width}-window-${overlay}.png`),animations:"disabled"});
   await page.keyboard.press('Escape');assert.equal(await page.locator('[role=dialog]').count(),0);
  });
  await test(`${width} life formula fits`,async()=>{await page.evaluate(()=>window.postMessage({prototype:true,screen:'table'},location.origin));await page.locator('[data-action=formula-life]').click();for(const card of await page.locator('.altar-slots .card').all()){const r=await card.evaluate(e=>{let b=e.getBoundingClientRect();return {right:b.right,bottom:b.bottom,hit:e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}});assert(r.hit&&r.right<=width&&r.bottom<height,JSON.stringify(r));}await page.locator('[data-action=craft]').click();assert.match(await page.locator('.dialog h1').innerText(),/Жизнь/);await page.keyboard.press('Escape');});
await test(`${width} no game storage`,async()=>assert.equal(await page.evaluate(()=>localStorage.length),0));
  await context.close();
 }
 const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(url);
 await test('craft and dismiss discovery',async()=>{await page.locator('[data-action=craft]').click();assert.match(await page.locator('.dialog h1').innerText(),/Лава/);await page.locator('.dialog .primary').click();assert.equal(await page.locator('.dialog').count(),0);});
 await test('collection search empty state and reset',async()=>{await page.locator('.bottom-nav [data-screen=atlas]').click();await page.locator('#card-search').fill('абракадабра');assert(await page.locator('.empty-state').isVisible());await page.locator('[data-action=clear-search]').click();assert.equal(await page.locator('.collection-grid .card-tile').count(),16);});
 await test('upgrade quantity and back',async()=>{await page.locator('.collection-grid [data-details=fire]').click();await page.locator('[data-tab=upgrade]').click();await page.locator('[data-action=upgrade-plus]').click();assert.equal(await page.locator('.upgrade-quantity output').innerText(),'2');await page.locator('.inspect-visual>.btn[data-action=flip]').click();assert(await page.locator('.inspect-visual .card-back').isVisible());await page.keyboard.press('Escape');});
 await test('settings all three sections',async()=>{await page.locator('.header-tools [data-screen=settings]').click();for(const tab of ['audio','data','appearance']){await page.locator(`[data-action=settings-tab][data-tab=${tab}]`).click();assert(await page.locator('.settings-grid').isVisible());}});
 await test('all artwork loads',async()=>{const bad=await page.evaluate(()=>[...document.images].filter(i=>!i.complete||!i.naturalWidth).map(i=>i.src));assert.deepEqual(bad,[]);});
 await context.close();await browser.close();assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(__dirname,'CHECKS.json'),JSON.stringify({date:'2026-11-29',results,errors,passed:results.filter(r=>r.status==='pass').length,total:results.length},null,2));
 if(results.some(r=>r.status==='fail'))process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
