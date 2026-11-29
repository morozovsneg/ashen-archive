const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true}),page=await browser.newPage({viewport:{width:1920,height:1150}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:18820/design/atlas-next/index.html');
 const desktop=page.frameLocator('#desktop-frame'),phone=page.frameLocator('#phone-frame');
 await desktop.locator('.page h1').first().waitFor();await phone.locator('.page h1').first().waitFor();
 await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:'design/atlas-next/evidence/review.png',animations:'disabled'});
 for(const id of ['sources','companion','atlas','mastery','world','memories','orders','sale','experiments','settings','components','table']){
  await page.locator(`#screen-links [data-screen="${id}"]`).click();
  for(const frame of [desktop,phone])await frame.locator(`body[data-view="${id}"]`).waitFor();
 }
 await page.locator('#state').selectOption('discovery');for(const frame of [desktop,phone])assert(await frame.locator('.dialog.discovery').isVisible());
 await page.screenshot({path:'design/atlas-next/evidence/review-discovery.png',animations:'disabled'});
 await page.locator('#screen-links [data-screen=table]').click();
 await page.locator('[data-mode=phone]').click();assert(await page.locator('.device.desktop').isHidden());
 await page.locator('[data-mode=desktop]').click();assert(await page.locator('.device.phone').isHidden());
 await page.locator('[data-mode=compare]').click();
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.locator('#notes-toggle').click();assert(await page.locator('#concept-notes').isVisible());
 assert.deepEqual(errors,[]);await browser.close();
 fs.writeFileSync('design/atlas-next/REVIEW_CHECK.json',JSON.stringify({deviceSync:true,all12Screens:true,overlaySync:true,threeViewModes:true,narrowReview:true,notes:true,errors},null,2));console.log('Review controls, both devices, 12 screens and overlays: PASS');
})().catch(e=>{console.error(e);process.exit(1)});
