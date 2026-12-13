// Verify every available (not yet restored) location at narrow, short and wide sizes.
const E = require("../../next/engine");
const S = require("../../next/storage");
const V = require("../../design/table-lab/veil");
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:19422";
const widths=[[320,568],[320,640],[390,844],[568,320],[731,540],[844,390],[1024,768],[1280,800]];
function save(i){
  const s=E.create();
  s.veil={...V.initial(),cleared:8,sparks:8};
  s.worldDone=E.content.world.slice(0,i).map(p=>p.id);
  s.world=i>0;
  s.thirdUnlocked=i>1;
  s.lifeGuideSeen=true;
  for(const id of Object.keys(s.stock)){
    s.seen.add(id);s.records[id]=i>1?2:0;
    s.stock[id][0]=20000;
  }
  s.sources=[{id:"earth",q:0,bank:1,progress:0},{id:"fire",q:0,bank:1,progress:0}];
  return S.encode(s,{});
}
(async()=>{
  const browser=await chromium.launch({channel:"msedge"});
  const errors=[];
  let cases=0;
  try{
    for(const [i,p] of E.content.world.entries()){
      if(process.argv[2] && p.id!==process.argv[2])continue;
      const page=await browser.newPage({storageState:{cookies:[],origins:[
        {origin,localStorage:[{name:S.key,value:save(i)}]}]}});
      page.setDefaultTimeout(14000);
      page.on("pageerror",e=>errors.push(String(e)));
      try{
        await page.goto(origin+"/game.html");
        await page.click("body:not(.assets-pending) #nav-world");
        await page.waitForFunction(()=>document.querySelector(".w-art")?.naturalWidth>0);
        await page.evaluate(()=>document.fonts.ready);
        assert.equal(await page.locator(".w-copy h3").innerText(),p.name);
        assert.equal(await page.locator(".w-copy p").innerText(),await page.evaluate(i=>AshStory.places[i].before,i));
        for(const [width,height] of widths){
          await page.setViewportSize({width,height});
          const layout=await page.evaluate(()=>{
            const panel=document.querySelector(".w-world");
            panel.scrollTop=0;
            const command=panel.querySelector(".w-action .primary");
            const content=Array.from(panel.querySelectorAll("h3,h4,.w-item,.w-action,.w-heading,.w-sparks,.w-need,.w-reward,.w-quantity,.w-work,.panel-header"));
            const wide=[panel,...content].filter(x=>x.scrollWidth>x.clientWidth+1);
            const blocked=Array.from(panel.querySelectorAll(".w-path button")).filter(b=>{
              const {left,top,width,height}=b.getBoundingClientRect();
              return document.elementFromPoint(left+width/2,top+height/2)?.closest("button")!==b;
            });
            return {overflow:wide.map(x=>x.className),blocked:blocked.map(x=>x.dataset.site),
              bottom:command.getBoundingClientRect().bottom-panel.getBoundingClientRect().bottom};
          });
          cases++;
          if(layout.overflow.length || layout.blocked.length || layout.bottom>1){
            errors.push({id:p.id,width,height,layout});
            await page.screenshot({path:"audit/autumn/world-layout-"+p.id+"-"+width+"-"+height+".jpg",animations:"disabled"});
          }
          if(process.env.ASH_SHOTS && i===1)
            await page.screenshot({path:"audit/autumn/world-short-"+width+"-"+height+".jpg",animations:"disabled"});
        }
      }finally{await page.close()}
    }
    assert.deepEqual(errors,[]);
    console.log("PASS",cases,"responsive construction panels");
  }finally{await browser.close()}
})();
