// Exhaustively play a chosen five-card hand. Model tests use synthetic inventory,
// not a time estimate. Actual crafting is covered by tests/next/veil.cjs.
const assert=require('node:assert/strict')
const E=require('../../next/engine')
const V=require('../../design/table-lab/veil')
const basic=['fire','earth','air','water']
const normal=[...basic,'lava']
const late=['clay','earth','air','water','lava']
const expert=['clay','stone','energy','steam','lava']
const rare=['golem','stone','wisp','life','dragon']
function profile(cleared,q,ids,red=[]){
 const s=E.create()
 s.veil={...V.initial(),cleared,red}
 const deck=ids.map(id=>({id,q}))
 for(const id of ids){
   s.seen.add(id);s.records[id]=q
   s.stock[id][q]=10
 }
 assert(V.enter(s,deck))
 return s
}
function explore(s){
 const paths=[],losses=[]
 function walk(t,order=[]){
   const r=t.veil.run
   if(r.phase!=='battle'){
     const entry=[order.join(' '),r.light,r.hp]
     ;(r.phase==='camp'?paths:losses).push(entry)
     return
   }
   for(let i=0;i<r.hand.length;i++)for(const defend of (r.defended?[false]:[false,true])){
     const c=r.hand[i],q=c.q
     const p=V.preview(t,i,defend)
     const next={stock:{...t.stock,[c.id]:t.stock[c.id].slice()},veil:{...t.veil,run:{...r,played:r.played.slice(),hand:r.hand.slice()}},sources:t.sources}
     const committed=V.play(next,i,defend)
     assert.deepEqual(p,committed)
     assert.equal(next.stock[c.id][q],t.stock[c.id][q]-Number(!p.red))
     assert.equal(next.veil.run.hp,p.hp)
     assert.equal(next.veil.run.light,p.light)
     walk(next,[...order,(defend?'*':'')+c.id])
   }
 }
 walk(s)
 paths.sort((a,b)=>a[0].split(' ').length-b[0].split(' ').length||b[1]-a[1])
 return {paths,losses}
}
// As a control, always play the highest displayed damage. Break ties in
// favour of the lower immediate counter and never spend the stance.
function brute(s){
 const order=[],r=s.veil.run
 while(r.phase==='battle'){
   const choices=r.hand.map((c,i)=>({i,...V.preview(s,i)}))
   const pick=choices.sort((a,b)=>b.damage-a.damage||a.loss-b.loss)[0]
   order.push(r.hand[pick.i].id)
   V.play(s,pick.i)
 }
 return {won:r.phase==='camp',order}
}
if(require.main===module){
 let bruteWins=0,rounds=0,branches=0,combos=0
 const rows=[]
 // From loop index 4, HP reaches its cap and the same four permutations recur.
 for(let cycle=0;cycle<=7;cycle++){
   for(let i=0;i<9;i++){
     const q=cycle?3:i<2?0:i<4?1:2
     const pool=cycle?[late,expert,rare]:[i===1?basic:i>=7?late:normal]
     for(const hand of pool){
       const root=profile(cycle*9+i,q,hand,!cycle&&i>=2?['lava']:[])
       const {paths,losses}=explore(root)
       const openers=new Set(paths.map(([s])=>s.replaceAll('*','').split(' ')[0]))
       rounds++
       branches+=paths.length+losses.length
       assert(paths.length,'Dead end '+[cycle,i+1,hand])
       if(cycle)continue
       const plain=paths.filter(([s])=>!s.includes('*')).length
       const natural=brute(root)
       if(natural.won)bruteWins++
       assert(openers.size>1,'Forced opener '+(i+1))
       if(paths.some(([s])=>s.includes('*')))combos++
       rows.push({guardian:i+1,tier:q+1,wins:paths.length,losses:losses.length,openers:openers.size,
         plain,stance:paths.length-plain,greedy:natural.won,shortest:paths[0][0]})
     }
   }
 }
 console.table(rows)
 assert(combos===9)
 assert(bruteWins<5)
 console.log('PASS',rounds,'encounters,',branches,'terminal sequences, highest-damage policy',bruteWins,'of 9')
}
module.exports={profile,explore,basic,normal,late,expert,rare}
