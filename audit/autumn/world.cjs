// From the game root: node audit/autumn/world.cjs [first|away|trophy|mixed|garden|all16|oldLife|helper|legacyHelper|highHelper] [width]
// Run against the local game server, in isolated contexts with disposable saves.
const E = require("../../next/engine");
const S = require("../../next/storage");
const V = require("../../design/table-lab/veil");
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const origin = process.env.TEST_ORIGIN || "http://127.0.0.1:19422";
const helpers=["helper","legacyHelper","highHelper"];
function profile(mode, live) {
  const s=E.create();
  s.veil={...V.initial(),cleared:1,sparks:1};
  s.seen.add("lava"); s.records.lava=0; s.stock.lava[0]=1;
  s.sources=["fire","earth"].map(id=>({id,q:0,progress:.1,bank:live?0:4}));
  s.stock.fire[0]=s.stock.earth[0]=live?7:4;
  if(mode==="trophy"){
    s.veil=V.initial();
    assert(V.enter(s,["earth","lava","fire","water","air"].map(id=>({id,q:0}))));
    for(let i=0;i<3;i++)assert(V.play(s,0));
    assert.equal(s.veil.run.phase,"camp");
  }
  if(mode==="mixed"){
    s.seen.add("phoenix");s.records.phoenix=0;
    s.awake.add("lava");s.records.lava=3;
    s.catalyst={id:"phoenix",q:0};
    s.sources=[{id:"lava",q:3,progress:0,bank:6,origins:true,
      cargo:{"fire:0":2,"earth:0":1,"fire:3":2}}];
    s.stock.fire[0]=s.stock.earth[0]=6;
  }
  if(mode==="away"){
    s.lifeGuideSeen=true;
    for(const id of Object.keys(s.stock)){
      s.stock[id]=[200,30,10,5]; s.records[id]=3;
      s.seen.add(id);
    }
    s.worldDone=E.content.world.slice(0,11).map(x=>x.id);
    s.world=s.thirdUnlocked=true;
    for(const id of s.worldDone)s.worldUpgrades[id]=3;
    s.veil.cleared=9;
    s.catalyst={id:"phoenix",q:3};
    s.sources=[{id:"lava",q:3,progress:.1,bank:2443,cycles:9,origins:true},
      ...["fire","earth"].map(id=>({id,q:0,progress:0,bank:0}))];
    s.awake.add("lava");
  }
  if(["garden","all16","oldLife"].includes(mode)){
    s.worldDone=["hearth","bridge","tower"];
    s.world=s.thirdUnlocked=true;
    const known=mode==="all16"?E.content.elements.slice(0,16):["steam","clay","mist"];
    if(mode==="oldLife")known.push("life","moss","energy");
    for(const id of known){s.seen.add(id);s.records[id]=0;s.stock[id][0]=4}
    if(mode==="oldLife"){
      s.stock.life[0]=0;
      s.stock.water[0]=84;
      s.stock.earth[0]=80;
      s.stock.moss[0]=24;
    }
    assert.equal(E.firstPageComplete(s),mode==="all16");
    assert.equal(E.triplesUnlocked(s),mode!=="garden");
  }
  if(helpers.includes(mode)){
    s.worldDone=E.content.world.slice(0,6).map(x=>x.id);
    s.world=s.thirdUnlocked=true;
    for(const id of [...E.content.elements.slice(0,16),"life","golem"]){
      s.seen.add(id);
      s.records[id]=0;
    }
    for(const [id,n] of E.content.world[6].cost)s.stock[id][0]=n;
    const q=mode==="highHelper"?1:0;
    s.records.golem=q;
    s.stock.golem=[0,0,0,0];
    s.stock.golem[q]=1;
    assert(E.equip(s,"golem",q));
    s.virtualCatalyst=mode==="legacyHelper";
    s.awake.add("life");
    s.sources.push({id:"life",q:0,progress:0,bank:0});
  }
  return S.encode(s,{},Date.now()-(mode==="away"?86400000:0));
}
async function trial(browser,mode,width,height){
  const live=width===390;
  const save=profile(mode,live);
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<600,
    storageState:{cookies:[],origins:[{origin,localStorage:[{name:S.key,value:save}]}]}});
  const errors=[];
  p.setDefaultTimeout(15000);
  p.on("pageerror",e=>errors.push(String(e)));
  p.on("response",r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
  const locate=q=>p.locator(q).first();
  const click=q=>locate(q)[width<600?"tap":"click"]();
  const snap=()=>p.evaluate(()=>TableLab.snapshot());
  const shot=async label=>{
    await p.evaluate(()=>document.fonts.ready);
    await p.screenshot({path:"audit/autumn/world-"+mode+"-"+label+"-"+width+".jpg",animations:"disabled"});
  };
  const check=async label=>{
    await p.waitForFunction(()=>document.querySelector(".w-art")?.naturalWidth>0);
    await shot(label);
    const report=await p.evaluate(()=>{
      const el=document.querySelector(".w-world");
      const box=el.getBoundingClientRect();
      const xs=[el,...el.querySelectorAll("h3,h4,.w-heading,.w-costs,.w-item,.w-action,.w-need,.w-sparks,.w-hint,.w-meta,.w-reward")];
      return {overflow:xs.filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.textContent.trim()),
        centre:Math.abs(box.left+box.right-innerWidth),scroll:el.scrollHeight-el.clientHeight,
        text:el.innerText};
    });
    assert.deepEqual(report.overflow,[]);
    assert(report.centre<2);
    assert.doesNotMatch(report.text,/склад|(?:^|\s)Ива\s|Прислушаться/i);
    if(report.scroll>2)console.log(width,label,"vertical scroll",report.scroll);
  };
  try{
    await p.goto(origin+"/game.html");
    await p.waitForSelector("body:not(.assets-pending) #nav-world");
    if(helpers.includes(mode)){
      await click("#nav-world");
      await click("[data-w-resource=life]");
      assert.match(await locate(".w-hint").innerText(),/замени источник|забрать ещё/);
      await click("[data-w-resource=golem]");
      await check("hint");
      const release=".w-action [data-dismiss-catalyst]";
      if(mode==="helper"){
        assert.match(await locate(".w-hint").innerText(),/перестанет ускорять/);
        await locate("[data-w-spark]").selectOption("clay");
        await click(release);
        await p.waitForSelector("[data-hand=golem]");
        await p.reload();
        await p.waitForSelector("body:not(.assets-pending) #nav-world");
        const returned=await snap();
        assert.equal(returned.catalyst,null);
        assert.equal(returned.stock.golem[0],1);
        assert.equal(returned.trackedSpark,"clay");
        await click("#nav-world");
        await click("[data-world-start]");
        await click("[data-world-confirm]");
        const paid=await snap();
        assert.equal(paid.worldJob.id,"refuge");
        assert.equal(paid.stock.golem[0],0);
        assert.equal(paid.stock.clay[0],20);
        assert.equal(paid.veil.sparks,0);
      }else{
        assert.equal(await p.locator(release).count(),0);
        assert.match(await locate(".w-hint").innerText(),/^Жизнь I/);
        assert.equal((await snap()).stock.golem[0],0);
      }
    }else if(["garden","all16","oldLife"].includes(mode)){
      if(mode==="all16"){
        assert.equal(await p.locator(".life-announcement").count(),0);
        await click("#formula-size");
        assert.equal((await snap()).inputs.length,3);
      }
      await click("#nav-world");
      assert.equal(await locate(".w-copy h3").innerText(),E.content.world[3].name);
      if(mode==="oldLife"){
        await click("[data-w-resource=life]");
      }else{
        await click("[data-hint=life]");
        await click("[data-w-reveal=life]");
      }
      await check("guidance");
      if(mode==="garden"){
        assert.match(await locate(".w-hint").innerText(),/8 \/ 16/);
        await click("[data-desk='shelf:first:energy']");
        await p.waitForSelector(".b-guided [data-desk='hint:energy']");
        await shot("atlas");
        await click(".b-guided [data-desk='hint:energy']");
        await p.waitForSelector(".hint-panel .h-formula");
        await click(".h-formula summary");
        assert.match(await locate(".h-formula").innerText(),/Огонь/);
      }else{
        assert.match(await locate(".w-hint").innerText(),/^Вода I \+ Мох I \+ Энергия I/);
        assert.equal(await p.locator("[data-desk^='shelf:first:']").count(),0);
        if(mode==="oldLife"){
          await click(".w-action [data-desk='repeat:4:life']");
          assert.equal((await snap()).batch,4);
          await click("#craft");
          await p.waitForFunction(()=>!TableLab.snapshot().busy && TableLab.snapshot().stock.life[0]===4);
          const after=await snap();
          assert.equal(after.stock.water[0],80);
          assert.equal(after.stock.moss[0],20);
        }
      }
    }else if(mode==="mixed"){
      await click("#nav-world");
      await p.waitForSelector("[data-w-collect]");
      await check("split");
      const percent=el=>el.style.getPropertyValue("--ready");
      assert.equal(await locate("[data-w-resource=fire] .w-scale").evaluate(percent),"100%");
      assert.equal(await locate("[data-w-resource=earth] .w-scale").evaluate(percent),"87.5%");
      await click("[data-w-collect]");
      const after=await snap();
      assert.deepEqual(after.stock.fire,[8,0,0,2]);
      assert.equal(after.stock.earth[0],7);
      assert.equal(after.stock.lava[3],1);
      assert.equal(await p.locator("[data-world-start]").count(),0);
      assert.match(await locate("[data-w-release]").innerText(),/Кузня/);
    }else if(mode==="trophy"){
      await click("#nav-table");
      await click("[data-veil='prize']");
      await click("[data-veil='take:0']");
      await click("[data-veil='world']");
      await check("hearth");
      assert.equal(await locate("[data-world-start]").textContent().then(t=>t.trim()),"Разжечь очаг");
      assert.equal((await snap()).veil.sparks,1);
    }else if(mode==="away"){
      const s=await snap();
      assert(s.sources[0].bank>2443);
      assert(s.sources.every(x=>x.bank>E.coolingAt));
      await locate("#collect").scrollIntoViewIfNeeded();
      await shot("offline");
      for(const src of await p.locator("[data-source]").all()){
        assert.doesNotMatch(await src.getAttribute("aria-label"),/из [0-9]+ карт|склад/i);
        assert.doesNotMatch(await src.innerText(),/полон/i);
      }
      await click("#collect");
      const collected=await snap();
      assert(collected.stock.lava[3]>=2443+5);
      assert(collected.stock.fire[0]>=s.sources[1].bank+200);
      await click("#nav-world");
      await check("final");
      assert.equal(await p.locator(".w-first,[data-desk='shelf:rank']").count(),0);
      await click("[data-site=bridge]");
      await check("upgrade");
      assert.match(await locate(".w-ranks").textContent(),/скорость Кузни/i);
    }else{
      await click("#nav-world");
      await p.waitForSelector(".w-first");
      if(live)await check("waiting");
      await p.waitForSelector("[data-w-collect]");
      await check("claim");
      await click("[data-w-resource=earth]");
      assert.match(await locate(".w-hint").innerText(),/^Камень · /);
      assert.match(await locate(".w-reward").textContent(),/II ранг карт/);
      await click("[data-w-collect]");
      const gathered=await snap();
      assert(gathered.stock.fire[0]>=8 && gathered.stock.earth[0]>=8);
      await check("ready");
      await click("[data-world-start]");
      await check("confirm");
      await click("[data-world-confirm]");
      await p.waitForSelector(".w-running");
      const paid=await snap();
      assert.equal(paid.stock.fire[0],gathered.stock.fire[0]-8);
      assert.equal(paid.veil.sparks,1);
      await check("burning");
      await p.waitForSelector(".w-story");
      await check("story");
      assert.equal((await snap()).worldDone[0],"hearth");
      await click(".w-action [data-desk='shelf:rank']");
      await p.waitForSelector(".d-shelf");
      await shot("rank");
      await click(".d-shelf [data-close]");
      await click("#nav-world");
      await check("bridge");
      assert.equal(await p.locator(".w-first").count(),0);
      assert.equal(await p.locator(".w-reward [data-desk='shelf:rank']").count(),1);
      await locate("[data-w-spark]").selectOption("water");
      await click(".w-action [data-desk='forge:0:water']");
      await p.waitForSelector(".d-forge");
      assert.equal((await snap()).trackedSpark,"water");
      await shot("choose");
      await click("[data-desk='source:0:water:0']");
      if(await p.locator("[data-collect-replace]").count())await click("[data-collect-replace]");
      await p.waitForFunction(()=>TableLab.snapshot().sources[0]?.id==="water");
      await p.reload();
      await p.waitForSelector("body:not(.assets-pending) #nav-world");
      const after=await snap();
      assert.equal(after.sources[0].id,"water");
      assert.equal(after.worldDone[0],"hearth");
      assert.equal(after.veil.sparks,1);
      assert.equal(after.trackedWorld,"bridge");
      assert.equal(after.trackedSpark,"water");
      await click("#nav-world");
      assert.equal(await locate("[data-w-spark]").inputValue(),"water");
      await click("[data-site=archive-heart]");
      await check("locked");
      assert.equal(await locate(".w-copy p").innerText(),await p.evaluate(()=>AshStory.places[11].locked));
    }
    assert.deepEqual(errors,[]);
    console.log("PASS",mode,width);
  }catch(e){
    console.error(width,mode,e.message,errors,(await p.locator("body").innerText()).slice(-400));
    await shot("error");
    process.exitCode=1;
  }finally{await p.close()}
}
;(async()=>{
  const browser=await chromium.launch({channel:"msedge"});
  try{
    for(const [w,h] of [[320,640],[390,844],[1280,800]]){
      if(process.argv[3] && Number(process.argv[3])!==w)continue;
      for(const mode of ["first","away","trophy","mixed","garden","all16","oldLife",...helpers])if(!process.argv[2]||process.argv[2]===mode)await trial(browser,mode,w,h);
    }
  }finally{await browser.close()}
})();
