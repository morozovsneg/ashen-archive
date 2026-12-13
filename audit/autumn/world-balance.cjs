// From the game root: node audit/autumn/world-balance.cjs
// The old Node model required rank II to discover Energy and Stone. The live
// table already accepted rank I, now shared by the engine before the UI loads.
// The original E4 rules remain available to the importer.
//
// Reuse the same five seeds and planner without overwriting the 5.4.2 report.
// Each action costs three seconds. The planner collects after actions and
// waits, uses individual crafts, and skips guardian rewards and spark discounts.
// These numbers describe the scripted route, not player retention.
const assert = require("node:assert/strict");
const E = require("../../next/engine");
const E4 = require("../../engine");
const simulate = require("../../tests/next/balance.cjs");

assert.equal(E.content.world.length,12);
for(const id of ["energy","stone"]){
  assert.equal(E.content.recipeRanks[id],0);
  assert.equal(E4.RECIPE_RANK[id],1);
}
const minutes=seconds=>Number((seconds/60).toFixed(1));
const stats=[1,12345,998877,420,2026].map(seed=>{
  const row=simulate(seed);
  const discovered=new Set(["fire","earth","water","air","lava",...row.events.map(e=>e.id)]);
  assert.deepEqual(discovered,new Set(Object.keys(E.content.names)));
  assert(row.base16Seconds<row.all55Seconds && row.all55Seconds<row.seconds);
  assert(row.waitSeconds>0 && row.waitSeconds<row.seconds);
  assert(Object.values(row.stock).every(pile=>pile.every(n=>Number.isSafeInteger(n)&&n>=0)));
  return {
    seed,
    first16min:minutes(row.base16Seconds),
    all55min:minutes(row.all55Seconds),
    allPlacesMin:minutes(row.seconds),
    waitMin:minutes(row.waitSeconds),
    crafts:row.crafts,
    promotions:row.promotions,
    recoveries:row.recoveries,
  };
});
const median=key=>stats.map(row=>row[key]).sort((a,b)=>a-b)[Math.floor(stats.length/2)];
console.table([...stats,Object.fromEntries(Object.keys(stats[0]).map(
  key=>[key,key==="seed"?"median":median(key)]
))]);
