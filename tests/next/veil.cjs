const assert=require('node:assert/strict')
const E=require('../../next/engine'),V=require('../../design/table-lab/veil'),Storage=require('../../next/storage')
const all=Object.keys(E.content.names)
function card(id,q=0){return {id,q}}
const hand=['fire','earth','air','water','lava']
const rank=q=>hand.map(id=>card(id,q))
const craft=(s,id,n=1,q=0)=>assert.equal(E.craft(s,E.content.recipes.find(x=>x.at(-1)===id).slice(0,-1).map(x=>card(x,q)),n).id,id)
const roundtrip=s=>{const file=Storage.encode(s,{}),save=Storage.decode(file).state;save.veil=V.restore(JSON.parse(file).core.data.veil,save);assert.deepEqual(save.veil,s.veil);return save}
function search(s,order=[]){
 const r=s.veil.run
 if(r.phase==='camp')return [order]
 if(r.phase==='lost')return []
 return r.hand.flatMap((c,i)=>(r.defended?[false]:[false,true]).flatMap(defend=>{
  const next=structuredClone(s)
  assert(V.play(next,i,defend))
  return search(next,[...order,[c.id,defend]])
 }))
}
function hit(s,id,defend=false){
 const i=s.veil.run.hand.findIndex(x=>x.id===id)
 const p=V.preview(s,i,defend)
 assert.deepEqual(V.play(s,i,defend),p)
 assert.deepEqual([p.light,p.hp],[s.veil.run.light,s.veil.run.hp])
}
for(const id of all){
 assert(V.school(id)>=0,id)
 assert.equal(V.stats(card(id,3)).power,V.stats(card(id,0)).power+6)
}
for(const x of ['lava','clay','steam','dust','energy','mist']){
 const player=E.create()
 player.veil=V.initial()
 E.content.recipeRanks.energy=0
 craft(player,x)
 assert(V.enter(player,[...all.slice(0,4),x].map(id=>card(id))))
 const choices=search(player)
 assert(choices.length,x)
}
// Imprints protect the first play of each battle. Rest or a reload must not
// erase the upgrade or protect another card on the same turn.
{
 let t=E.create()
 craft(t,'lava')
 t.veil={...V.initial(),red:['lava','fire','air']}
 assert(V.enter(t,rank(0)))
 const first=V.preview(t,4)
 assert.equal(first.red,true)
 assert.equal(first.damage,5)
 hit(t,'lava')
 assert.equal(t.stock.lava[0],1)
 t=roundtrip(t)
 const initial=t.stock.fire[0]
 assert.equal(V.preview(t,0).red,false)
 hit(t,'fire')
 assert.equal(t.stock.fire[0],initial-1)
 assert.equal(t.veil.run.phase,'camp')
 assert.equal(t.veil.sparks,0)
 const air=t.stock.air[0]
 assert(V.enter(t,rank(0),true))
 hit(t,'air')
 assert.equal(t.stock.air[0],air)
 for(const x of ['water','fire'])hit(t,x)
 const before=t.stock.lava[0]
 assert.equal(V.bank(t,0).sparks,2)
 assert.equal(t.stock.lava[0],before+2)
 assert.equal(t.veil.red.filter(id=>id==='lava').length,1)
}
let s=E.create()
s.veil=V.initial()
craft(s,'lava')
assert(!V.enter(s,[card('fire'),card('fire'),card('lava')]))
assert(V.enter(s,rank(0)))
hit(s,'lava')
assert.equal(s.stock.lava[0],0)
s=roundtrip(s)
hit(s,'fire')
assert.equal(s.veil.run.phase,'camp')
assert(V.enter(s,rank(0).slice(0,4),true))
for(const x of ['air','water','fire'])hit(s,x)
s=roundtrip(s)
assert.equal(s.veil.sparks,0)
assert.equal(V.spoils(s.veil.run).sparks,2)
for(const [cleared,sparks] of [[0,1],[9,-1],[9,0.5],[9,null],[9,'2'],[9,NaN],[9,Infinity],[Number.MAX_SAFE_INTEGER+1,0]]){
 const bad=structuredClone(s)
 Object.assign(bad.veil,{cleared,sparks})
 assert.throws(()=>V.restore(bad.veil,bad),/veil/)
 const before=structuredClone(bad)
 assert(!V.bank(bad,0))
 assert.deepEqual(bad,before)
}
const full=structuredClone(s)
full.veil.cleared=full.veil.sparks=Number.MAX_SAFE_INTEGER-1
assert(!V.bank(full,0))
const won=V.bank(s,0)
assert(won.red)
assert.equal(won.sparks,2)
assert(!V.bank(s,0))
assert.equal(s.veil.sparks,2)
s=roundtrip(s)
const old=structuredClone(s.veil)
delete old.sparks
assert.deepEqual(V.restore(old,s),{...s.veil,sparks:0})

assert.deepEqual(s.veil.red,['lava'])
assert.equal(s.stock.lava[0],2)
assert(E.startWorld(s,'hearth').ok)
produce('fire','earth',50)
assert(E.promotion(s,'fire',0,1,true).ok)
assert(!E.promotion(s,'fire',1,1,true).ok)
// Rebuild the legacy economy by running the forge, without granting stock.
function produce(a,b,n){
 for(const [i,id] of [a,b].entries())if(s.sources[i]?.id!==id)assert(E.replace(s,i,id,0).ok)
 E.tick(s,n);E.collect(s)
}
for(let i=0;i<2;i++){produce('earth','fire',1000);produce('water','air',1000)}
craft(s,'clay',4);craft(s,'lava',12)
assert(E.startWorld(s,'bridge').ok)
E.tick(s,61)
craft(s,'energy',4);craft(s,'mist',8)
assert(E.startWorld(s,'tower').ok);E.tick(s,91)
function promote(id,q){
 if(!q)return
 const cost=[0,4,5,6][q]
 for(let i=0;i<cost;i++)if(s.stock[id][q-1]<=i)promote(id,q-1)
 assert(E.promotion(s,id,q-1,1,true).ok,id+q)
}
while(s.veil.cleared<9){
 const q=s.veil.cleared<4?1:2
 if(s.veil.cleared===7){
   // The phoenix punishes flame finishers. Bring another ward.
   hand[0]='clay';produce('earth','water',500);craft(s,'clay',50)
 }
 for(const x of hand){
   while(s.stock[x][0]<25){
    produce('earth','fire',500);produce('water','air',500)
    if(x==='lava'||x==='clay')craft(s,x,25)
   }
   if(!s.stock[x][q])promote(x,q)
 }
 assert(V.enter(s,rank(q)))
 const paths=search(s)
 console.log('Guardian',s.veil.cleared+1,'tier',q+1,'winning paths',paths.length)
 assert(paths.length)
 for(const x of paths[0])hit(s,...x)
 s=roundtrip(s)
 const loot=V.bank(s,0)
 assert.equal(loot.ending,s.veil.cleared===9)
 assert.equal(loot.sparks,1)
 assert.equal(s.veil.sparks,s.veil.cleared)
}
assert.equal(V.boss(s.veil).cycle,1)
hand[0]='fire'
assert(V.enter(s,rank(0)))
const cash=s.gold
for(const x of ['fire','lava','air','water','earth'])if(s.veil.run.phase==='battle')hit(s,x)
assert.equal(s.veil.run.phase,'lost')
assert(!V.bank(s,0))
assert.equal(s.gold,cash)
assert.equal(s.veil.sparks,9)
assert.throws(()=>V.restore({...s.veil,red:['missing']},s))
console.log('PASS all six openings, recovery, both rewards, all nine guardians, legacy crafting and world gates, loss, save validation')

{
 const s=E.create()
 s.veil={...V.initial(),cleared:8,sparks:6}
 assert(!V.imprint(s,'water'),'Before the first circuit')
 s.veil.cleared=9
 assert(!V.imprint(s,'lava'),'Unseen card')
 assert(V.enter(s,rank(0).slice(0,3)))
 assert(!V.imprint(s,'earth'),'No mid-battle effects')
 s.veil.run=null
 assert.equal(s.veil.sparks,6)
 const stock=structuredClone(s.stock)
 assert(V.imprint(s,'water'))
 assert(!V.imprint(s,'water'),'Duplicate payment')
 assert.equal(s.veil.sparks,3)
 assert.deepEqual(s.stock,stock)
 const saved=roundtrip(s)
 assert(V.imprint(saved,'fire'))
 assert(!V.imprint(saved,'earth'),'No balance')
 assert.equal(saved.veil.sparks,0)
 assert.deepEqual(saved.veil.red,['water','fire'])
 console.log('PASS permanent imprints')
}

// Controlled fixtures for each law and the optional defensive stance.
function duel(index,q=0){
 const t=E.create()
 t.veil={...V.initial(),cleared:index}
 craft(t,'lava')
 const cards=['fire','earth','air','water','lava'].map(id=>card(id,q))
 for(const c of cards){
   t.stock[c.id][q]=10
   t.records[c.id]=q
 }
 assert(V.enter(t,cards))
 return t
}
{
 let t=duel(0)
 const opening=structuredClone(t)
 const normal=V.preview(t,4),protectedHit=V.preview(t,4,true)
 assert.deepEqual(t,opening,'A preview must never spend a card, light or the defence')
 assert.deepEqual([normal.damage,normal.counter,normal.loss,normal.light],[4,2,2,4])
 assert.deepEqual([protectedHit.damage,protectedHit.guarded,protectedHit.loss,protectedHit.light],[2,2,0,6])
 assert.equal(V.preview(t,3).recovered,0,'Full lamp')
 assert.equal(V.preview(t,1).loss,0,'Passive stone protection')
 hit(t,'lava',true)
 t=roundtrip(t)
 const after=structuredClone(t)
 assert.equal(V.preview(t,0,true),undefined)
 assert.equal(V.play(t,0,true),undefined)
 assert.deepEqual(t,after,'Defence cannot be spent twice')
 assert.equal(V.preview(t,0).combo,2,'Second flame')
 assert.equal(V.preview(t,0).counter,4,'The non-lethal combo draws a counter')
 for(const k of ['defended','cracked','reborn']){
  const fake=structuredClone(t.veil)
  fake.run[k]='yes'
  assert.throws(()=>V.restore(fake,t))
 }
 t=duel(0);hit(t,'lava')
 const finisher=V.preview(t,0)
 assert.deepEqual([finisher.damage,finisher.counter,finisher.light],[5,0,4])
 hit(t,'fire')
 assert(V.enter(t,rank(0),true))
 assert(V.preview(t,0,true))
}
{
 const t=duel(1)
 hit(t,'air')
 const water=V.preview(t,2,true)
 assert.deepEqual([water.combo,water.recovered,water.surge,water.light],[3,1,4,5])
 hit(t,'water',true)
 assert.equal(V.preview(t,0).combo,2,'Flame follows tide')
 hit(t,'fire')
 assert.equal(t.veil.run.phase,'camp')
 assert(V.enter(t,rank(0),true))
 assert(V.preview(t,0,true),'Defence resets even within the same expedition')
}
{
 let t=duel(2,1)
 assert.equal(V.preview(t,0).absorbed,2)
 hit(t,'earth')
 t=roundtrip(t)
 assert.equal(t.veil.run.cracked,true)
 assert.equal(V.preview(t,0).absorbed,0,'Broken scales stay broken across a save')
 t=duel(3)
 hit(t,'fire')
 assert.equal(V.preview(t,2).enemyHeal,2)
 t=duel(4)
 hit(t,'lava')
 assert.equal(V.preview(t,0).counter,8,'Repeating the school adds 3 to the actual answer')
 t=duel(5,1)
 assert.equal(V.preview(t,0).damage,2,'Unpaired opening is halved')
 hit(t,'earth')
 hit(t,'air',true)
 assert.equal(V.preview(t,0).damage,8,'A combo bypasses the song')
 t=duel(6)
 hit(t,'lava')
 assert.equal(V.preview(t,0).damage,0,'The chimera copies the last school')
 t=duel(7)
 t.veil.run.hp=2
 assert.equal(V.preview(t,0).rises,true)
 hit(t,'fire')
 assert.equal(t.veil.run.hp,5)
 t=roundtrip(t)
 assert.equal(V.preview(t,3).rises,false)
 assert.equal(V.preview(t,3).hp,0,'Cannot rise twice')
 t=duel(8)
 t.veil.run.hp=2
 const wall=V.preview(t,0)
 assert.deepEqual([wall.sealed,wall.damage,wall.hp],[true,1,1])
 hit(t,'fire')
 assert.equal(V.preview(t,3).hp,0,'The second flame breaks the seal')
}
console.log('PASS every law, defence, counter, healing, combos and resumed turns')

{
 // All three rewards belong to the same expedition. Rest pays from its
 // elemental loot, never from the number of earned sparks.
 const t=duel(0,2)
 const next=['fire','earth','air','water','lava'].map(id=>card(id,2))
 for(let i=0;i<3;i++){
   if(i)assert(V.enter(t,next,true))
   for(const [id,guard] of search(t)[0])hit(t,id,guard)
   assert.equal(t.veil.run.wins,i+1)
   assert.equal(t.veil.sparks,0)
 }
 assert(!V.enter(t,next,true))
 const loot=V.bank(t,0)
 assert.deepEqual(loot.stock,{fire:8,earth:8,water:8,air:8})
 assert.equal(loot.copies,3)
 assert.equal(t.veil.sparks,3)
 assert.equal(t.veil.red.length,1)
 assert.equal(t.veil.cleared,3)
 assert(!V.bank(t,0))
 roundtrip(t)
 console.log('PASS three consecutive wins, rest costs and a single settlement')
}
