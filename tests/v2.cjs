const A=require('node:assert/strict')
const G=require('../v2/game')
const save=s=>G.restore(JSON.stringify(s))
const s=G.fresh()
A.equal(G.ids.length,55)
A.equal(G.formulas.length,60)
A.equal(G.formulas.length,new Set(G.formulas.map(r=>[...r.inputs].sort().join(','))).size)
A.equal(G.craft(s,['life','moss','earth']),false)
A.equal(G.craft(s,['earth','earth']),false)
A.equal(G.play(s,['earth','fire']),false)
A.equal(G.play(s,['fire','fire']),false)
A.equal(G.play(s,['fire','earth']),'site')
A.equal(G.restart(s,2),false)
A.equal(G.finish(s,0),false)
for(const r of G.formulas){
 const fromScratch=G.fresh()
 for(let n=0;n<60&&!G.owns(fromScratch,r.id);n++){
   const step=G.nextStep(fromScratch,r.id)
   A.equal(G.craft(fromScratch,[...step.inputs].reverse()),step.id)
 }
 A(G.owns(fromScratch,r.id))
 A.equal(G.craft(s,r.inputs),r.id)
 A.equal(G.craft(s,r.inputs),false)
 save(s)
}
A.equal(s.known.length,55)
A.equal(s.relics.length,9)
for(const r of G.relics){
 s.equipped=r.id
 A.deepEqual(G.score(s,[]).value,r.stats)
}
s.equipped=null
// Each card can trigger its bonus and participate in a successful world trial.
for(const id of G.ids){
 A(G.formulas.some(r=>r.inputs.includes(id)))
 let fires=false, wins=false
 for(const x of G.ids)for(const y of G.ids){
   if(x===id||y===id||x===y)continue
   for(const party of [[id,x,y],[x,id,y],[x,y,id]]){
     const result=G.score(s,party)
     if(result.fired.includes(id))fires=true
     if(result.ok)wins=true
   }
   if(fires&&wins)break
 }
 A(fires,id+' cannot activate')
 A(wins,id+' never wins')
}
console.log('PASS 55 cards, bonuses, winning parties, 60 distinct recipes and 9 relics')
let count=1
while(s.done<12){
 const party=G.solve(s)
 A(party)
 const result=G.play(s,party)
 A(result)
 count++
 if(result==='round'){
   A.equal(G.play(s,party),false)
   A.deepEqual(save(s).spent,party)
   const reset=save(s)
   G.restart(reset)
   A.equal(reset.spent.length,0)
 }
}
A.equal(count,22)
A.equal(s.perfect.length,12)
A.equal(G.finish({...s,relics:[]},2),false)
for(let i=0;i<3;i++)A(G.finish(s,i))
A.deepEqual(save(s).endings,[0,1,2])
console.log('PASS 22 stages, fatigue, 12 stars, three endings')
const coverage=new Set(),results=[]
for(let i=0;i<12;i++){
 const demo=G.fresh()
 demo.done=i+1
 A(G.restart(demo,i,true))
 const pool=G.trial(demo).pool
 A.equal(new Set(pool).size,6)
 pool.forEach(x=>coverage.add(x))
 let solutions=0
 for(const x of pool)for(const y of pool)for(const z of pool){
   if(G.score(demo,[x,y,z])?.ok)solutions++
 }
 A(solutions>0&&solutions<5)
 results.push(solutions)
 A.equal(G.play(demo,G.solve(save(demo))),'echo')
 A.equal(demo.done,i+1)
 A.deepEqual(demo.known,G.base)
 A.deepEqual(demo.solved,[i])
 A.equal(G.trial(demo)?.pool,undefined)
}
A.equal(coverage.size,55)
console.log('PASS 12 echoes, 55 distinct cards, solutions per puzzle',results.join(','))
for(const patch of [{done:13},{done:-1},{known:[...G.base,'<bad>']},{known:[...G.base,'life']},{active:0},{echo:true},{spent:['fire','earth']},{relics:['kiln']},{endings:[2]},{equipped:'shell'},{perfect:[1]}]){
 A.throws(()=>save({...G.fresh(),...patch}))
}
A.throws(()=>G.restore('{bad'))
console.log('PASS invalid save rejection')