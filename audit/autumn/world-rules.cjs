// From the game root: node audit/autumn/world-rules.cjs
const assert = require("node:assert/strict");
const E = require("../../next/engine");
const S = require("../../next/storage");
const C = E.content;
const oldTimes = [30,60,90,120,90,120,150,180,90,120,150,180];
function profile(count = 0) {
  const s = E.create(71);
  s.worldDone = C.world.slice(0,count).map(p=>p.id);
  s.world = count>0;
  s.thirdUnlocked = count>1;
  s.sources = [{id:"fire",q:0,progress:0,bank:0}];
  return s;
}
for(const [i,p] of C.world.entries()){
  const s = profile(i);
  s.worldJob = {id:p.id, remaining:oldTimes[i]-1};
  const old = S.encode(s,{},0);
  const {state:back,elapsed} = S.decode(old,1e9);
  assert.equal(back.worldJob.id,p.id);
  assert(back.worldJob.remaining<=p.seconds && p.seconds<oldTimes[i]);
  E.tick(back,elapsed);
  assert.equal(back.pendingStory,p.id);
  assert.deepEqual(back.worldDone,[...s.worldDone,p.id]);
  assert.equal(back.worldJob,null);
  assert.equal(back.stock.fire[0],s.stock.fire[0]);
  assert(back.sources[0].bank>E.coolingAt);
  s.worldJob.remaining = oldTimes[i]+1;
  assert.throws(()=>E.load(E.serialize(s)),/Invalid world job/);
  for(const name of ["bonus","upgradeBonus"])assert(!("capacity" in p[name]));
  assert.doesNotMatch(p.reward+p.upgradeEffect,/склад/i);
}
console.log("PASS 12 prior build timers, offline rewards and no duplicate cost");

{
  const s = profile();
  s.worldJob = {id:"hearth",remaining:6};
  const same = structuredClone(s);
  const before = E.cycle(s,s.sources[0]);
  E.tick(s,21600);
  E.tick(same,6);
  assert(E.cycle(same,same.sources[0])<before);
  E.tick(same,21594);
  assert.deepEqual(s,same);
  assert.equal(E.collect(s),s.stock.fire[0]-4);
  assert.equal(E.collect(s),0);
}
for(const id of ["bridge","rainwell","returning-grove","archive-heart"]){
  const s = profile(12);
  let prev = E.cycle(s,s.sources[0]);
  for(let level=1;level<=3;level++){
    s.worldUpgrades[id]=level;
    const restored = E.load(E.serialize(s));
    const cycle = E.cycle(restored,restored.sources[0]);
    assert(cycle<prev);
    prev=cycle;
  }
}
console.log("PASS equal offline and active production across a build, existing upgrades accelerate copies");

for(const set of C.sets){
  for(let q=0;q<4;q++)assert.doesNotMatch(E.bonusText(set,q),/склад/i);
}
for(const [id,h] of Object.entries(C.helpers)){
  const s=profile(12);
  const source={id:h.targets[0], q:0};
  assert(!("capacity" in h));
  for(const q of [0,1,2,3]){
    s.catalyst=null;
    const independent=E.cycle(s,source);
    const label=E.helperDescription(s,id,q);
    assert.doesNotMatch(label,/склад/i);
    assert(label.includes(C.names[source.id]));
    s.catalyst={id,q};
    const active=E.cycle(s,source);
    const gain=Math.round((independent/active-1)*(1+E.bonuses(s).speed)*100);
    assert(gain>0 && label.includes("+"+gain+"%"));
  }
}
console.log("PASS 10 collections and 96 helper previews match the actual speed bonuses");

{
  const s=profile(12);
  for(const id of Object.keys(s.stock))s.records[id]=3;
  s.catalyst={id:"phoenix",q:3};
  s.sources=[{id:"lava",q:0,progress:0,origins:true,cycles:9,bank:2065,cargo:{"lava:0":60,"earth:0":1}}];
  const a=E.load(E.serialize(s));
  assert.equal(E.tick(a,E.cycle(a,a.sources[0])+.00001),4);
  assert.deepEqual(a.sources[0].cargo,{"lava:0":60,"earth:0":3,"fire:0":2});
  const b=S.decode(S.encode(a)).state;
  assert.equal(E.collect(b),2069);
  assert.equal(b.stock.lava[0],2064);
  assert.equal(b.stock.fire[0],6);
  assert.equal(b.stock.earth[0],7);
  assert.equal(E.collect(b),0);
}
console.log("PASS Phoenix split, tenth double release, pre-cargo balances and reload");

{
  const early=profile();
  const hot=E.cycle(early,early.sources[0]);
  assert.equal(E.tick(early,hot*120+.000001),120);
  assert.equal(E.cycle(early,early.sources[0]),hot);
  E.tick(early,hot);
  assert(E.cycle(early,early.sources[0])>hot);
  assert.equal(E.collect(early),121);
  assert.equal(E.cycle(early,early.sources[0]),hot);
  const once=profile(), chunks=profile();
  const away=E.tick(once,21600);
  for(let i=0;i<2160;i++)E.tick(chunks,10);
  assert.equal(chunks.sources[0].bank,away);
  assert.equal(chunks.seed,once.seed);
  assert(Math.abs(chunks.sources[0].progress-once.sources[0].progress)<1e-8);
  const totals=[];
  for(const count of [0,1,2,3,5,8,11,12]){
    const s=profile(count);
    s.veil={cleared:Math.min(count,9)};
    s.sources.push({id:"earth",q:0,progress:0,bank:0});
    if(count===12){
      for(const id of Object.keys(s.stock))s.records[id]=3;
      for(const id of s.worldDone)s.worldUpgrades[id]=3;
      s.catalyst={id:"phoenix",q:3};
      s.sources.push({id:"lava",q:3,progress:0,bank:0,origins:true});
    }else if(count>=2)s.sources.push({id:"air",q:0,progress:0,bank:0});
    const total=E.tick(s,21600);
    assert(!totals.length || total>totals.at(-1));
    totals.push(total);
  }
  assert(totals.at(-1)>=2000 && totals.at(-1)<=3000);
  console.log("PASS continuous cooling, instant recovery, six-hour totals by progression",totals.join(" / "));
}

// Vary previous balances, simultaneous sources, upgrades and building deadlines.
// The order of random draws across multiple sources depends on tick size.
// Production counts and progress, unlike individual rank rolls, must agree.
{
  let seed=12345678;
  const pick=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0) % n);
  const helpers=Object.keys(C.helpers);
  for(let trial=0;trial<128;trial++){
    const count=pick(C.world.length-1)+1, s=profile(count);
    for(const id of Object.keys(s.stock)){s.records[id]=pick(4);s.seen.add(id)}
    s.worldJob={id:C.world[count].id,remaining:pick(20)+0.01};
    s.worldUpgrades=Object.fromEntries(s.worldDone.map(id=>[id,pick(4)]));
    const helper=trial%5===0?"phoenix":helpers[trial%helpers.length];
    const target=C.helpers[helper].targets[0];
    s.catalyst={id:helper,q:trial%4};
    s.awake.add(target);
    s.awake.add("lava");
    s.veil={cleared:pick(10)};
    s.sources=[target,target==="earth"?"fire":"earth","lava"].slice(0,s.thirdUnlocked?3:2).map((id,i)=>({
      id, origins:i===2, bank:pick(280), progress:pick(100)/100, q:pick(4), cycles:pick(10)
    }));
    const live=structuredClone(s);
    const away=E.tick(s,21600);
    let active=0, remaining=21600;
    while(remaining>0){
      const dt=Math.min(remaining,pick(245)+1);
      active+=E.tick(live,dt);
      remaining-=dt;
    }
    assert.equal(active,away);
    assert.equal(live.seed,s.seed);
    assert.deepEqual(live.worldDone,s.worldDone);
    for(const [i,source] of s.sources.entries()){
      assert.equal(source.bank,live.sources[i].bank);
      assert(Math.abs(source.progress-live.sources[i].progress)<1e-8);
    }
    const saved=E.load(E.serialize(s));
    assert.equal(E.collect(saved),s.sources.reduce((n,x)=>n+x.bank,0));
    assert.equal(E.collect(saved),0);
  }
  console.log("PASS 128 six-hour profiles with changing frame sizes, mixed sources and offline construction");
}
