// From the game root: node audit/autumn/world-pin.cjs [width]
const E=require("../../next/engine");
const S=require("../../next/storage");
const V=require("../../design/table-lab/veil");
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:19422";

function bridge(spent=false){
  const s=E.create();
  s.worldDone=["hearth"];s.world=true;
  s.veil={...V.initial(),cleared:1,sparks:1};
  s.sources=["fire","earth"].map(id=>({id,q:0,bank:0,progress:.1}));
  for(const [id,n] of E.content.world[1].cost){
    s.seen.add(id);s.records[id]=0;s.stock[id][0]=n;
  }
  if(spent){
    assert(E.trackWorld(s,"bridge","water"));
    s.stock.lava[0]++;
    assert(E.awakening(s,"lava",0,1,true,true).ok);
    assert.equal(s.veil.sparks,0);
  }else{
    s.stock.water[0]=10;
    s.stock.clay[0]=3;
  }
  return s;
}
{
  const s=bridge();
  assert(E.trackWorld(s,"bridge","water"));
  const source=S.encode(s,{});
  const restored=S.decode(source).state;
  restored.veil=V.restore(JSON.parse(source).core.data.veil,restored);
  assert.equal(E.trackedWorld(restored).cost[0][1],8);
  assert.equal(E.trackedWorld(restored).sparkCard,"water");
  assert.equal(restored.veil.sparks,1);
  assert(!E.trackWorld(restored,"bridge","stone"));
  assert.equal(restored.trackedSpark,"water");
  E.trackWorld(restored);
  assert.equal(E.trackedWorld(restored),null);
  assert.equal(restored.trackedSpark,null);
  const lost=bridge(true);
  assert(E.trackedWorld(lost).missingSpark);
  assert.equal(E.trackedWorld(lost).cost[0][1],16);
  const before=E.serialize(lost);
  assert(!E.startWorld(lost,"bridge","water").ok);
  assert(!E.startWorld(lost,"bridge").ok);
  assert.equal(E.serialize(lost),before);
  assert(E.startWorld(lost,"bridge",undefined,true).ok);
  assert.equal(lost.stock.water[0],0);
  assert.equal(lost.trackedSpark,null);
  console.log("PASS planned cost survives saves and cannot silently turn into a full-price purchase");
}
async function crystal(browser,width,height){
  // Report from the long playthrough: not a single Crystal remains in hand,
  // but the player has all 36 Stone II and 36 Energy I for the last site.
  const s=E.create(),site=E.content.world.at(-1);
  s.seen=new Set(Object.keys(s.stock));s.records=Object.fromEntries([...s.seen].map(k=>[k,0]));
  s.veil={...V.initial(),cleared:9};s.world=true;s.worldDone=E.content.world.slice(0,-1).map(w=>w.id);
  s.thirdUnlocked=true;s.formulaSizeSeen=s.lifeGuideSeen=true;
  s.stock.stone=[64,64,6,0];s.records.stone=2;s.stock.energy=[94,10,0,0];s.records.energy=1;
  for(const [id,n] of site.cost)s.stock[id][0]=id==='crystal'?0:n;
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<600,storageState:{
    cookies:[],origins:[{origin,localStorage:[{name:S.key,value:S.encode(s,{})}]}]}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7500);
  try{
    await p.goto(origin+'/game.html');
    await p.click('#nav-world');
    await p.click('[data-w-resource=crystal]');
    await p.click('[data-desk="repeat:36:crystal"]');
    await p.waitForSelector('#craft:enabled');
    assert.equal(await p.locator('#batch').textContent(),'36');
    assert.match(await p.locator('#ingredients').innerText(),/КАМЕНЬ\s*II/i);
    assert.match(await p.locator('#ingredients').innerText(),/ЭНЕРГИЯ\s*I\b/i);
    await p.click('#craft');
    await p.waitForFunction(()=>!TableLab.snapshot().busy&&TableLab.snapshot().stock.crystal[0]===36);
    const result=await p.evaluate(()=>TableLab.snapshot());
    assert.deepEqual(result.stock.stone,[64,28,6,0]);
    assert.deepEqual(result.stock.energy,[58,10,0,0]);assert.deepEqual(errors,[]);
    console.log("PASS",width,"empty Crystal, choose exact rank II recipe for 36 copies");
  }finally{await p.close()}
}
async function trial(browser,width,height,mode){
  const spent=mode==="lost", batch=mode==="batch";
  const s=bridge(spent);
  if(batch){
    s.stock.clay[0]=0;
    s.stock.water[0]=12;
    s.stock.water[1]=s.stock.earth[1]=30;
    s.records.earth=s.records.water=1;
  }
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<600,storageState:{
    cookies:[],origins:[{origin,localStorage:[{name:S.key,value:S.encode(s,{})}]}]}});
  p.setDefaultTimeout(15000);
  const errors=[];
  p.on("pageerror",e=>errors.push(String(e)));
  const one=q=>p.locator(q).first();
  const click=q=>one(q)[width<600?"tap":"click"]();
  const snap=()=>p.evaluate(()=>TableLab.snapshot());
  const shot=label=>p.screenshot({path:"audit/autumn/world-pin-"+width+"-"+(batch?"batch-":"")+label+".jpg",animations:"disabled"});
  const badge=async count=>assert.equal(await one(".d-cost b").textContent(),count+" / "+count);
  try{
    await p.goto(origin+"/game.html");
    await p.waitForSelector("body:not(.assets-pending) #nav-world");
    if(spent){
      await badge(16);
      await click("#nav-world");
      await shot("lost");
      assert.match(await one(".w-hint").textContent(),/Искра потрачена/);
      await click("[data-world-start]");
      await shot("full");
      assert.match(await one(".w-hint").textContent(),/Полная цена без искры.*Вода ×16/);
      await click("[data-world-return]");
      assert.equal((await snap()).stock.water[0],16);
      await click("[data-world-start]");
      await click("[data-world-confirm][data-full-price=true]");
    }else{
      await click("#nav-world");
      await one("[data-w-spark]").selectOption("water");
      await shot("discount");
      if(!batch){
        await click("[data-world-goal=bridge]");
        await badge(8);
        await shot("pinned");
        await p.reload();
        await p.waitForSelector("body:not(.assets-pending) #nav-world");
        await badge(8);
        await click("#nav-world");
        assert.equal(await one("[data-w-spark]").inputValue(),"water");
        await one("[data-w-spark]").selectOption("");
        assert.equal((await snap()).trackedSpark,null);
        // Without a discount the same mix would consume water needed for the bridge.
        await click("[data-w-resource=clay]");
        assert.equal(await p.locator(".w-work [data-desk^='repeat:']").count(),0);
        await one("[data-w-spark]").selectOption("water");
        assert.equal((await snap()).trackedSpark,"water");
      }else{
        await click(".w-world .panel-header [data-close]");
        assert.equal((await snap()).trackedWorld,null);
        await click("#nav-world");
        assert.equal(await one("[data-w-spark]").inputValue(),"");
        await one("[data-w-spark]").selectOption("water");
      }
      const count=batch?4:1;
      await click(".w-action [data-desk='repeat:"+count+":clay']");
      const prepared=await snap();
      await badge(8);
      assert.equal(prepared.trackedWorld,"bridge");
      assert.equal(prepared.trackedSpark,"water");
      assert.equal(prepared.batch,count);
      assert.deepEqual(prepared.inputs.map(c=>c.id),["earth","water"]);
      assert.deepEqual(prepared.inputs.map(c=>c.q),[0,0]);
      assert.equal(prepared.stock.clay[0],4-count);
      assert.equal(prepared.veil.sparks,1);
      await shot("prepared");
      await click("#craft");
      await p.waitForFunction(()=>!TableLab.snapshot().busy && TableLab.snapshot().stock.clay[0]===4);
      await click("#nav-world");
      await click("[data-world-start]");
      await shot("confirm");
      assert.match(await one(".w-hint").textContent(),/1 искра.*Вода ×8/);
      await click("[data-world-confirm][data-spark-card=water]");
    }
    await p.waitForSelector(".w-running");
    const paid=await snap();
    assert.equal(paid.worldJob.id,"bridge");
    assert.equal(paid.veil.sparks,0);
    assert.equal(paid.trackedWorld,null);
    assert.equal(paid.trackedSpark,null);
    assert.equal(paid.stock.clay[0],0);
    if(!spent)assert.equal(paid.stock.water[0],batch?0:1);
    if(batch){
      assert.equal(paid.stock.earth[1],30);
      assert.equal(paid.stock.water[1],30);
    }
    assert.deepEqual(errors,[]);
    const outcome=spent?"spark spent in forge, manual confirmation":batch?
      "close unpinned, automatic tracking on recipe, four rank I copies":
      "pin, reload, prepare clay, discounted purchase";
    console.log("PASS",width,mode,outcome);
  }catch(e){
    console.error(width,e.message,errors,(await p.locator("body").innerText()).slice(-400));
    await shot("error");
    process.exitCode=1;
  }finally{await p.close()}
}
;(async()=>{
  const b=await chromium.launch({channel:"msedge"});
  try{
    for(const [w,h] of [[320,640],[390,844],[1280,800]]){
      if(process.argv[2]&&Number(process.argv[2])!==w)continue;
      await crystal(b,w,h);
      for(const mode of ["single","lost","batch"])await trial(b,w,h,mode);
    }
  }finally{await b.close()}
})();
