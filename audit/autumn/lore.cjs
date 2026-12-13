// Run from game/ with an isolated preview on ASH_ORIGIN (default port 19422).
// Default checks local story cross-references, viewport edges and read-only resume data.
// --story limits the run to story and ingredient consistency checks.
// --riddles reads all 51 clues and reveals the corresponding recipes in the live Atlas.
// --recall inspects all 55 crimson cards, then recalls all known recipes.
// --walk follows visible controls from a clean home page with time for reading.
// --return checks exits from practice with an existing save, backup and pinned checkpoint.
// --legacy repeats this with the 5.8.0 engine from Git history.
// --sound covers keyboard/touch controls, mute, an unavailable track and retry.
// --shots saves review images. Synthetic reading times are never counted as player data.
'use strict';
const assert=require('node:assert/strict');
const { chromium }=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const E=require('../../next/engine');
const V=require('../../design/table-lab/veil');
const S=require('../../next/storage');
const root=path.resolve(__dirname,'../..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const site=new URL(process.env.ASH_ORIGIN||'http://127.0.0.1:19422/');
const riddles=process.argv.includes('--riddles');
const recall=process.argv.includes('--recall');
const shot=process.argv.includes('--shots');
const visit=process.argv.includes('--walk');
const legacy=process.argv.includes('--legacy');
const resume=legacy||process.argv.includes('--return');
const audio=process.argv.includes('--sound');
const errors=[];
const shotPage=async(page,key)=>{
  if(shot)await page.screenshot({path:path.join(__dirname,'lore-'+key+'.jpg'),fullPage:true,quality:92,animations:'disabled'});
};
function checkClues(story,realm){
  // The recurring images point to specific ingredients. A change to a recipe must
  // be reviewed against its clue, including strong cues for absent ingredients.
  const key={
    fire:/плам|огн|огонь/iu, earth:/пашн|земл/iu,
    water:/вод(?:а|ы|е|у|ой|ную)/iu, air:/ветр|воздух|ветер/iu,
    lava:/расплавлен/iu, steam:/(?:^| )пар(?:[ ,.])/iu, energy:/энерги/iu,
    clay:/гончар|глин/iu, dust:/пыл/iu, mist:/туман/iu,
    stone:/камень|камн/iu, metal:/металл|то, что куют/iu,
    lightning:/молни|удар грозы/iu, cloud:/облак|туч/iu,
    moss:/зелёны[йм] ков|мох|мхом/iu, life:/жизн|оживи/iu,
    crystal:/кристалл|прозрачн(?:ые|ыми) гран/iu, coal:/угл|чёрное сердце леса/iu,
    sulfur:/сер[ау][ ,.]/iu, copper:/медн/iu, magnet:/притягивает игл/iu,
    salt:/сол[ьи]|белых крупиц/iu, sea:/море|морск/iu, silver:/серебр/iu,
    moon:/луна|ночного светила/iu, death:/смерт/iu, ice:/льдом|сковало реку зимой/iu,
    poison:/отрав|яд(?:ом|а)/iu, acid:/кислот/iu
  };
  const expected=E.content.recipes.map(recipe=>recipe.at(-1)).sort();
  assert.deepEqual(Object.keys(story.hints).sort(),expected);
  assert.equal(new Set(Object.values(story.hints)).size,expected.length);
  for(const recipe of E.content.recipes){
    const id=recipe.at(-1);
    const line=story.hints[id];
    assert.equal(realm.NextContent.hints[id],line);
    assert(line.length<=95,line);
    const suggested=Object.entries(key).filter(([id,re])=>re.test(line)).map(([id])=>id);
    for(const input of recipe.slice(0,-1)){
      assert(suggested.includes(input),id+' missing '+input+' in '+line);
    }
    for(const cue of suggested){
      assert(recipe.includes(cue),id+' may suggest '+cue+' in '+line);
    }
  }
  console.log('PASS',expected.length,'riddles verified against active recipe ingredients');
}
function checkStory(){
  const env={window:{NextContent:{hints:{...E.content.hints}}}};
  vm.runInNewContext(read('design/table-lab/story.js'),env);
  const story=env.window.AshStory;
  checkClues(story,env.window);
  const ids=Object.keys(E.content.names).sort();
  assert.equal(ids.length,55);
  assert.equal(story.chapters.length,3);
  const all=[];
  for(const key of ['lore','whispers']){
    assert.deepEqual(Object.keys(story[key]).sort(),ids);
    for(const text of Object.values(story[key])){
      assert(text.length>20&&text.length<=110,text);
      if(key==='whispers')assert.match(text,/^«.*(?:[?!…]»|[^.]»\.)$/);
      all.push(text);
    }
  }
  assert.equal(story.guardians.length,V.guardians.length);
  assert.equal(story.places.length,E.content.world.length);
  const siteSource=read('website.js');
  assert(E.content.world.find(place=>place.id==='bridge').cost.some(([id])=>id==='lava'));
  for(const reference of [story.lore.golem,story.lore.sylph,story.whispers.dryad]) {
    assert(siteSource.includes(reference),reference);
  }
  for(const image of ['dragon','phoenix','leviathan']) {
    const index=V.guardians.findIndex(g=>g[0]===image);
    assert(siteSource.includes(story.guardians[index].before),image);
    assert(siteSource.includes(V.guardians[index][1]),image);
  }
  for(const chapter of [...story.guardians,...story.places]){
    assert(chapter.before&&chapter.after);
    if(story.places.includes(chapter))assert(chapter.locked);
    for (const part of Object.values(chapter)){
      assert(part.length<=100,part);
      all.push(part);
    }
  }
  assert.equal(new Set(all).size,all.length);
  assert.doesNotMatch([read('index.html'),read('website.js'),...all].join(' '),/(?<![а-яё])Ив[аеуы](?![а-яё])|слабост|верни своё имя|5\.8\.0/i);
  assert.match(story.guardians[0].before,/опять принёс весну/);
  console.log('PASS',all.length,'unique memories and scenes across all cards, guardians and places');
}
async function start(browser,options){
  const page=await browser.newPage(options);
  page.setDefaultTimeout(15000);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',res=>{if(res.status()>=400)errors.push([res.url(),res.status()])});
  await page.goto(site.href);
  await page.waitForSelector('button[data-slot="center"]');
  await page.evaluate(()=>document.fonts.ready);
  return page;
}
const dimensions=[
 [320,568],[320,640],[360,740],[375,667],[390,844],[412,915],[490,700],[520,780],
 [568,320],[640,360],[720,375],[844,390],[915,412],[980,484],
 [745,920],[768,1024],[820,1180],[860,720],[861,720],[900,650],[1024,768],
 [1280,720],[1366,768],[1440,900],[1600,900],[1920,1080]
];
async function geometry(browser,resume){
  const s=E.create();
  s.veil={...V.initial(),cleared:10};
  s.worldDone=E.content.world.map(p=>p.id);
  for(const id of Object.keys(s.stock)){s.seen.add(id);s.stock[id][0]=1;s.records[id]=0}
  const fixture=S.encode(s,{});
  const profile={cookies:[],origins:[{origin:site.origin,localStorage:[{name:S.key,value:fixture}]}]};
  const page=await start(browser,{reducedMotion:'reduce',storageState:resume?profile:undefined});
  const check=async()=>{
    assert.equal(await page.locator('.play strong').innerText(),resume?'Продолжить':'Играть');
    assert.equal(await page.locator('.journey').isVisible(),resume);
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),S.key),resume?fixture:null);
    if(resume){
      assert.match(await page.locator('#premise').innerText(),/последняя карта/);
      for(const [id,n] of [['known',55],['restored',12],['fallen',9]]){
        assert.equal(await page.locator('#'+id).getAttribute('value'),String(n));
      }
    }
  };
  await check();
  assert.equal(await page.locator('.play').getAttribute('href'),'game.html?build=5.9.0');
  assert.equal(await page.locator('.practice').getAttribute('href'),'game.html?learn=1&build=5.9.0');
  assert.deepEqual(await soundResources(page),[]);
  for(const [width,height] of dimensions){
    await page.setViewportSize({width,height});
    const saveImages=shot&&(resume?[320,568,390,1440,861,720]:[320,390,844,1366,490,1024,640,520,768,861]).includes(width);
    for(const n of [0,1,2]){
      await page.locator('[data-chapter="'+n+'"]').click();
      const bounds=()=>page.evaluate(()=>{
        const doc=document.documentElement;
        const el=s=>document.querySelector(s);
        const box=s=>el(s).getBoundingClientRect();
        const crosses=(a,b)=>a.top+1<b.bottom&&b.top+1<a.bottom&&a.left+1<b.right&&b.left+1<a.right;
        const clipped=[...document.querySelectorAll('.actions a,nav button,.reverse,.reverse strong,.reverse b,.reverse>span')].filter(k=>k.scrollHeight>k.clientHeight+1||k.scrollWidth>k.clientWidth+1).map(k=>[k.textContent.slice(0,20),k.clientWidth,k.scrollWidth,k.clientHeight,k.scrollHeight]);
        const overlap=crosses(box('.play'),box('.practice'))||crosses(box('.journey'),box('nav'));
        const collisions=['h1','#premise','.actions'].filter(key=>crosses(box(key),box('[data-slot=center] .reverse')));
        return {overflow:doc.scrollWidth>innerWidth, clipped, overlap, collisions, height:doc.scrollHeight-innerHeight};
      });
      const state=await bounds();
      if(state.clipped.length||state.overlap||state.collisions.length||state.overflow||state.height>2){
        errors.push({resume,width,height,n,state});
      }
      if(saveImages&&n===0)await shotPage(page,'home'+width+'x'+height+(resume?'resume':''));
      if(saveImages&&!resume){
        await page.locator('.card[data-slot=center]').click();
        await shotPage(page,'reverse'+width+'-'+n);
      }
    }
  }
  await page.locator('[data-chapter="0"]').click();
  await check();
  assert.deepEqual(await soundResources(page),[]);
  await page.close();
  console.log('Scanned',dimensions.length,'viewports with',resume?'returning':'new','profile');
}
function soundResources(page){
  return page.evaluate(()=>performance.getEntriesByType('resource')
    .map(r=>new URL(r.name).pathname).filter(url=>url.includes('/audio/') || url.endsWith('/audio.js')));
}
async function controls(browser){
  const page=await start(browser,{viewport:{width:320,height:568},hasTouch:true,reducedMotion:'reduce'});
  const nav=page.locator('nav');
  await nav.getByRole('button',{name:'Стражи'}).focus();
  for(const [key,expected] of [['ArrowLeft','Атлас'],['Home','Стражи'],['ArrowRight','Алхимия'],['End','Атлас']]){
    await page.keyboard.press(key);
    assert.equal(await nav.locator('button:focus[aria-pressed=true]').innerText(),expected);
  }
  const fan=page.locator('#fan');
  for(const tab of ['Стражи','Алхимия','Атлас']){
    await nav.getByRole('button',{name:tab}).tap();
    for (const card of await fan.getByRole('button').all()){
      await card.tap();
      assert.equal(await card.getAttribute('data-slot'),'center');
      assert.equal(await card.getAttribute('aria-pressed'),'true');
      const box=await card.locator('.reverse').boundingBox();
      // The touch target must cover the entire enlarged back, not the card behind it.
      await page.touchscreen.tap(box.x+3,box.y+box.height/2);
      assert.equal(await card.getAttribute('aria-pressed'),'false');
    }
  }
  await fan.locator('[data-slot=center]').focus();
  await page.keyboard.press('Enter');
  assert.equal(await fan.locator('[aria-pressed=true]').count(),1);
  await page.keyboard.press('Escape');
  assert.equal(await fan.locator('[aria-pressed=true]').count(),0);
  assert.deepEqual(await soundResources(page),[]);
  const music=page.locator('#music');
  await page.route('**/forest.mp3',route=>route.abort(),{times:1});
  await music.tap();
  await page.locator('#music[data-error][aria-pressed=false]').waitFor();
  await music.tap();
  await page.locator('#music:not([data-error])[aria-pressed=true]').waitFor();
  await page.waitForFunction(()=>!!window.ArchiveAudio);
  await fan.locator('[data-slot=center]').tap();
  await page.waitForFunction(()=>ArchiveAudio.status().active>0);
  await music.tap();
  await page.locator('#music[aria-pressed=false]').waitFor();
  await fan.locator('[data-slot=center]').tap();
  assert.equal(await page.evaluate(()=>ArchiveAudio.status().active),0);
  assert(!(await soundResources(page)).some(url=>url.endsWith('.wav')));
  await page.close();
  console.log('PASS keyboard, all nine touch targets, no preloaded audio, retry and mute');
}
async function inkIsVisible(page){
  // Chromium may not lay out SVG text on a path hidden by a closed <details>.
  await page.waitForFunction(()=>[...document.querySelectorAll('.h-formula .engraving textPath')].every(label=>{
    const xy=label.getExtentOfChar(0);
    return xy.x>0 && xy.y>1200 && xy.y<1600;
  }),null,{timeout:3500});
}
async function verifyRiddles(browser){
  const done=new Set();
  const book={window:{}};
  vm.runInNewContext(read('design/table-lab/story.js'),book);
  const names=E.content.names;
  for(const [known,width,height] of [[['steam'],320,568],[['lava'],390,844],[E.content.elements.slice(4,16),1366,768]]){
    const game=E.create();
    game.veil=V.initial();
    E.replace(game,0,'fire',0);
    E.replace(game,1,'earth',0);
    for(const id of known){game.seen.add(id);game.stock[id][0]=1;game.records[id]=0}
    const raw=S.encode(game,{});
    const page=await start(browser,{
      viewport:{width,height},hasTouch:width<600,reducedMotion:'reduce',
      storageState:{cookies:[],origins:[{origin:site.origin,localStorage:[{name:S.key,value:raw}]}]}
    });
    const press=async locator=>width<600?locator.tap():locator.click();
    await press(page.locator('.play'));
    await page.waitForSelector('body:not(.assets-pending) [data-hand=fire]');
    const catalog=await page.evaluate(()=>({
      book:NextEngine.content.hints,
      table:LabCatalog.hints
    }));
    assert.deepEqual(catalog.table,catalog.book);
    await press(page.locator('#nav-atlas'));
    for(const recipe of E.content.recipes){
      const id=recipe.at(-1),ingredients=recipe.slice(0,-1);
      if(done.has(id)||game.seen.has(id)||ingredients.length===3&&known.length===1)continue;
      const expected=book.window.AshStory.hints[id];
      assert.equal(catalog.table[id],expected);
      await page.locator('#d-find').fill(names[id]);
      await press(page.locator('[data-desk="hint:'+id+'"]'));
      assert.equal(await page.locator('.hint-verse').innerText(),expected);
      const formula=page.locator('.h-formula');
      assert.equal(await formula.getAttribute('open'),null);
      await press(formula.locator('summary'));
      const labels=await formula.locator('small:not(.a-have)').allTextContents();
      assert.deepEqual(labels.map(text=>text.replace(/ [IV]+$/,'')),ingredients.map(k=>names[k]),id);
      const ranks=labels.map((text,i)=>['',' II',' III',' IV'].indexOf(text.slice(names[ingredients[i]].length)));
      const required=E.content.rules[id]?.requires||{};
      for(const [i,input] of ingredients.entries()){
        assert(ranks[i]>=(required[input]||0),id+' wrong minimum rank for '+input);
      }
      assert(Math.max(...ranks)>=(E.content.recipeRanks[id]||0),id+' missing high-rank ingredient');
      const counts=await formula.locator('.a-have').allTextContents();
      assert.equal(counts.length,labels.length);
      for(const [i,input] of ingredients.entries()){
        const n=game.stock[input].slice(ranks[i]).reduce((a,b)=>a+b,0);
        const shown=!game.seen.has(input)?'Загадка':n?'Подойдут · '+n:'Повысить';
        assert.equal(counts[i],shown,id+' inventory for '+input);
      }
      await inkIsVisible(page);
      assert(await page.locator('.hint-panel').evaluate(panel=>panel.scrollWidth<=panel.clientWidth+1),id);
      if(id==='ivy'||id==='mist'||id==='life')await shotPage(page,'riddle-'+id);
      await press(page.locator('.hint-panel .panel-actions [data-close]'));
      await page.locator('#d-find').waitFor();
      done.add(id);
    }
    await page.close();
  }
  assert.equal(done.size,E.content.recipes.length);
  console.log('PASS',done.size,'Atlas riddles and ingredient labels via visible search in three isolated profiles');
}
async function verifyRecall(browser){
  const game=E.create(),names=E.content.names,ids=Object.keys(names);
  game.veil={...V.initial(),red:ids,cleared:60};
  game.worldDone=E.content.world.map(place=>place.id);
  for(const id of ids){
    game.seen.add(id);
    game.stock[id]=[1,2,3,4];
    game.records[id]=3;
  }
  const raw=S.encode(game,{});
  S.decode(raw);
  const page=await start(browser,{
    viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',
    storageState:{cookies:[],origins:[{origin:site.origin,localStorage:[{name:S.key,value:raw}]}]}
  });
  const click=async selector=>page.locator(selector).tap();
  await click('.play');
  await page.waitForSelector('body:not(.assets-pending) [data-hand=fire]');
  const stories=await page.evaluate(()=>window.AshStory);
  let count=0,labelsChecked=0;
  for(const id of ids){
    if(!await page.locator('#d-find').isVisible())await click('#nav-atlas');
    await page.locator('#d-find').fill(names[id]);
    await click('[data-desk="look:'+id+'"]');
    const card=page.locator('.inspector');
    const text=await card.locator('.lore').textContent();
    assert(text.includes(stories.lore[id]),id+' lacks its lore');
    assert(text.includes(stories.whispers[id]),id+' lacks its crimson memory');
    assert.equal(await card.locator('.face.front .va-quantity').innerText(),'4');
    const recipe=E.content.recipes.find(row=>row.at(-1)===id);
    if(recipe){
      await click('.inspector [data-hint="'+id+'"]');
      const formula=page.locator('.h-formula');
      await formula.locator('summary').waitFor();
      assert.equal(await formula.getAttribute('open'),'',id+' recipe collapsed');
      await inkIsVisible(page);
      const ingredients=recipe.slice(0,-1);
      const labels=await formula.locator('small:not(.a-have)').allTextContents();
      const namesOnCards=await formula.locator('.engraving textPath').allTextContents();
      assert.deepEqual(namesOnCards,ingredients.map(key=>names[key].toUpperCase()),id);
      labelsChecked+=namesOnCards.length;
      assert.deepEqual(labels.map(t=>t.replace(/ [IV]+$/,'')),ingredients.map(key=>names[key]),id);
      const held=await formula.locator('.a-have').allTextContents();
      for(const [i,input] of ingredients.entries()){
        const rank=['',' II',' III',' IV'].indexOf(labels[i].slice(names[input].length));
        assert(rank>=0,labels[i]);
        const n=game.stock[input][rank];
        assert.equal(held[i],'В руке · '+n,id+' stock for '+input);
      }
      if(id==='ivy'){
        await shotPage(page,'recall-'+id);
        await click('[data-nested-hint="life"]');
        await page.locator('[data-previous-hint]').waitFor();
        await inkIsVisible(page);
        await click('[data-previous-hint]');
        await page.locator('[data-nested-hint="life"]').waitFor();
        await inkIsVisible(page);
      }
      await click('.hint-panel .panel-actions [data-close]');
      count++;
    }
    if(await card.isVisible())await click('.inspector button.close');
    if(count&&count%10===0)console.log('Checked',count,'known recipes');
  }
  await page.close();
  assert.equal(count,E.content.recipes.length);
  console.log('PASS',ids.length,'crimson memories,',count,'known recipes,',labelsChecked,'engravings and nested return');
}
async function activeRun(browser){
  const context=await browser.newContext({viewport:{width:320,height:568},reducedMotion:'reduce'});
  const page=await start(context);
  const sibling=await context.newPage();
  await sibling.goto(site.href);
  const preparation=deck=>{
    const game=E.create();
    game.veil=V.initial();
    game.seen.add('lava');
    game.stock.lava[0]=1;
    game.records.lava=0;
    assert(V.enter(game,deck.map(id=>({id,q:0}))));
    return game;
  };
  const publish=async(game,phase,prompt)=>{
    assert.equal(game.veil.run.phase,phase);
    const raw=S.encode(game,{});
    await sibling.evaluate(([key,raw])=>localStorage.setItem(key,raw),[S.key,raw]);
    await page.getByText(prompt).waitFor();
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),S.key),raw);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  const game=preparation(['fire','lava','earth']);
  V.play(game,0);
  await publish(game,'battle',/ждёт твоего хода/);
  V.play(game,0);
  await publish(game,'camp',/осталась твоя добыча/);
  const loss=preparation(['earth','air','water']);
  while(loss.veil.run.phase==='battle' && loss.veil.run.hand.length)assert(V.play(loss,0));
  await publish(loss,'lost',/Лампа погасла/);
  await sibling.evaluate(k=>localStorage.removeItem(k),S.key);
  await page.getByText(/Весна не пришла/).waitFor();
  assert.equal(await page.locator('.continue').count(),0);
  await context.close();
  console.log('PASS cross-tab resume text for a paused fight, victory, defeat and reset');
}
function saveFixture(){
  let engine=E, storage=S;
  if(legacy){
    // Use the original release's creation and encoding path, only on explicit request.
    const build='155bbdfe954992a1c80e6083db3fa18a14bf4dff';
    const {execFileSync}=require('node:child_process');
    const env=vm.createContext({});
    for(const file of ['next/content.js','next/engine.js','design/table-lab/veil.js','next/storage.js']){
      const src=execFileSync('git',['show',build+':'+file],{encoding:'utf8',cwd:root});
      vm.runInContext(src,env,{filename:file});
    }
    engine=env.NextEngine;
    storage=env.NextStorage;
  }
  const old=engine.create();
  old.veil={cleared:4,deck:[],red:['water','lava'],run:null,sparks:2};
  old.worldDone=engine.content.world.slice(0,2).map(p=>p.id);
  for(const id of Object.keys(old.stock).slice(0,8)){old.seen.add(id);old.stock[id][0]=5;old.records[id]=0}
  engine.replace(old,0,'fire',0);
  engine.replace(old,1,'earth',0);
  const raw=storage.encode(old,{});
  storage.decode(raw);
  const backup=storage.encode(engine.create(),{});
  const localStorage=[{name:S.key,value:raw},{name:S.backupKey,value:backup}];
  if(!legacy)localStorage.push({name:S.checkpointKey,value:S.encode(E.create(678),{})});
  return {localStorage,old:JSON.parse(raw).core.data};
}
async function returnFromTraining(browser,touch){
  const {old,localStorage}=saveFixture();
  const page=await start(browser,{
    viewport:touch?{width:390,height:844}:{width:1366,height:768},hasTouch:touch,
    storageState:{cookies:[],origins:[{origin:site.origin,localStorage}]}
  });
  const press=async locator=>touch?locator.tap():locator.click();
  const unchanged=async()=>{
    for(const entry of localStorage) assert.equal(await page.evaluate(k=>window.localStorage.getItem(k),entry.name),entry.value);
  };
  await unchanged();
  assert.equal(await page.locator('#fallen').getAttribute('value'),'4');
  assert.equal(await page.locator('#restored').getAttribute('value'),'2');
  await press(page.getByRole('link',{name:/Тренировка/}));
  await page.waitForSelector('body:not(.assets-pending) [data-hand=fire]');
  assert.equal(await page.evaluate(()=>TableLab.snapshot().veil.cleared),0);
  await unchanged();
  if(touch){
    for(const selector of ['[data-hand=fire]','[data-hand=earth]','#craft'])await press(page.locator(selector));
    await page.waitForSelector('.inspector');
    await page.waitForTimeout(1400);
    assert((await page.evaluate(()=>TableLab.snapshot().seen)).includes('lava'));
    await unchanged();
    await press(page.getByRole('button',{name:'Пропустить'}));
    const dialog=page.getByRole('dialog');
    if(await dialog.count())await press(dialog.locator('button.close[data-close]'));
  }
  await unchanged();
  await press(page.locator('[data-desk=leave]').first());
  await page.waitForURL(url=>url.pathname.endsWith('/game.html')&&!url.searchParams.has('learn'));
  await page.waitForSelector('body:not(.assets-pending) [data-hand=fire]');
  const restored=await page.evaluate(()=>TableLab.snapshot());
  assert.equal(restored.veil.cleared,4);
  assert.deepEqual(restored.veil.red,old.veil.red);
  assert.equal(restored.veil.sparks,old.veil.sparks);
  assert.deepEqual(restored.worldDone,old.worldDone);
  assert.deepEqual(restored.stock,old.stock);
  assert.deepEqual(restored.seen,[...old.seen]);
  await page.goBack();
  await page.locator('.continue').waitFor();
  assert.equal(await page.locator('#known').getAttribute('value'),'8');
  assert.equal(await page.locator('#fallen').getAttribute('value'),'4');
  await page.close();
  console.log('PASS',legacy?'5.8.0':'current','save, backup, places, sparks and crimson cards survive',touch?'practice crafting':'immediate exit');
}
async function walk(browser,touch){
  const page=await start(browser,{viewport:touch?{width:390,height:844}:{width:1366,height:768},hasTouch:touch});
  const press=async locator=>{
    if(touch)await locator.tap();
    else await locator.click();
  };
  const study=async locator=>{
    const text=await locator.innerText();
    // Time to read, look at the illustration and decide. This is a timing probe.
    await page.waitForTimeout(1400+text.trim().split(/\s+/).length*350);
  };
  await study(page.locator('#premise'));
  const turn=async name=>{
    const card=page.getByRole('button',{name:new RegExp('^'+name+'\\.')});
    await press(card);
    await page.waitForTimeout(650);
    assert.equal(await card.getAttribute('aria-pressed'),'true');
    assert.equal(await card.getAttribute('data-slot'),'center');
    await study(card.locator('.reverse'));
  };
  const hear=page.getByRole('button',{name:'Музыка'});
  await press(hear);
  await page.waitForSelector('#music[aria-pressed=true]');
  await turn('Дракон');
  await turn('Феникс');
  await press(page.getByRole('button',{name:'Алхимия'}));
  await study(page.locator('#premise'));
  await turn('Лава');
  await press(page.getByRole('button',{name:'Атлас'}));
  await study(page.locator('#premise'));
  await turn('Дриада');
  await press(hear);
  await page.waitForSelector('#music[aria-pressed=false]');
  await press(page.getByRole('link',{name:/Тренировка.*Без сохранения/}));
  await page.waitForURL('**/game.html?learn=1&build=5.9.0');
  await page.waitForSelector('body:not(.assets-pending) [data-hand=fire]');
  await study(page.locator('.d-opening'));
  await press(page.locator('[data-hand=fire]'));
  await study(page.locator('.d-opening'));
  await press(page.locator('[data-hand=earth]'));
  await study(page.locator('.d-opening'));
  await press(page.locator('#craft'));
  await page.waitForSelector('.inspector');
  await study(page.locator('.inspector'));
  await shotPage(page,'discovery'+(touch?'phone':'desk'));
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),S.key),null);
  await page.goBack();
  await page.waitForSelector('.play');
  await press(page.getByRole('link',{name:/Играть.*С подсказками/}));
  await page.waitForURL('**/game.html?build=5.9.0');
  await page.waitForSelector('body:not(.assets-pending) [data-hand=fire]');
  assert.equal(await page.locator('.d-opening').isVisible(),true);
  await page.close();
  console.log('PASS',touch?'tap':'mouse','read, listen, flip, train, return to a separate game');
}
;(async()=>{
  checkStory();
  if(process.argv.includes('--story'))return;
  const b=await chromium.launch({channel:process.env.ASH_CHANNEL||'msedge'});
  try{
    if(riddles)await verifyRiddles(b);
    if(recall)await verifyRecall(b);
    if(audio)await controls(b);
    if(resume){
      await activeRun(b);
      await returnFromTraining(b,false);
      await returnFromTraining(b,true);
    }
    if(visit){
      await walk(b,true);
      await walk(b,false);
    }
    if(!visit&&!audio&&!resume&&!riddles&&!recall){
      await geometry(b,false);
      await geometry(b,true);
    }
  }finally{await b.close()}
  if(errors.length){
    for(const issue of errors)console.log(JSON.stringify(issue));
    throw Error(errors.length+' site or layout errors');
  }
  console.log('PASS site');
})()
