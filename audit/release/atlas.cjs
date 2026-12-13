const assert=require("node:assert/strict"),{chromium}=require('playwright')
const E=require('../../next/engine'),S=require('../../next/storage'),V=require('../../design/table-lab/veil')
const url='http://127.0.0.1:19422/game.html'
async function check(browser,width,height){
 const s=E.create()
 for(const id of Object.keys(s.stock)){s.seen.add(id);s.stock[id]=[35,6,2,1];s.records[id]=3}
 s.worldDone=['hearth','bridge','tower'];s.thirdUnlocked=true;s.world=true;s.gold=112
 s.sources=[{id:'fire',q:3,progress:.4,bank:1},{id:'earth',q:1,progress:0,bank:2}]
 s.veil=V.initial();s.veil.cleared=7;s.veil.red=['lava']
 const p=await browser.newPage({storageState:{cookies:[],origins:[{origin:new URL(url).origin,localStorage:[{name:S.key,value:S.encode(s,{})}]}]},viewport:{width,height},hasTouch:width<600})
 p.setDefaultTimeout(5000)
 p.on('pageerror',e=>{console.error(e);process.exitCode=1})
 const hit=async k=>p.locator(k).first().click(),d=k=>hit('[data-desk="'+k+'"]')
 const shot=async label=>{await p.waitForTimeout(500);await p.screenshot({path:'audit/release/'+label+width+'.jpg'})}
 await p.goto(url);await p.waitForSelector('body:not(.assets-pending)');await shot('rich')
 await hit('#nav-atlas');await shot('book');await d('nextPage');await shot('book2')
 await d('book:index');await d('book:chapter:9');await shot('beings')
 await d('book:red');await d('look:lava');await shot('inspect')
 await hit('[data-promote]');await shot('upgrade');await hit('.close')
 await p.waitForSelector('.d-shelf')
 await p.fill('#d-find','Лава');await d('look:lava');await hit('.close')
 assert.equal(await p.locator('#d-find').inputValue(),'Лава')
 await hit('.close');await hit('#settings-open');await shot('settings');await hit('.close')
 await hit('#nav-business');await shot('market');await hit('[data-sale-open]');await shot('sale')
 await p.close();console.log('PASS',width)
}
;(async()=>{const b=await chromium.launch({channel:'msedge'});try{for(const dims of [[1280,800],[390,844],[320,640]])await check(b,...dims)}finally{await b.close()}})()
