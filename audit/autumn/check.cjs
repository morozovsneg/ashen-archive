// Run from the game root. Only files actually shipped in the preview are served.
'use strict'
const {build}=require('../../scripts/build-preview.cjs')
const {serveBundle,validateBundle}=require('../../scripts/preview-ready.cjs')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const group=[
  "intro",
  "resume",
  "lore",
  "audio",
  "audio-gestures",
  "audio-ending",
  "battle",
  "battle-paths",
  "battle-checkpoints",
  "battle-roster",
  "battle-panels",
  "battle-prizes",
  "leaf",
  "world",
  "world-rules",
  "world-pin",
  "world-layout",
  "world-balance",
  "book",
  "workspace",
  "card-dim",
  'lore --riddles --recall'
]
;(async()=>{
  const {output,info}=build()
  validateBundle(output,info)
  const server=serveBundle(output,'/')
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const site='http://127.0.0.1:'+server.address().port
  const env={...process.env,ASH_ORIGIN:site+'/',TEST_ORIGIN:site}
  const selected=process.argv.slice(2)
  const checks=selected.length?group.filter(name=>selected.includes(name.split(" ")[0])):group
  const failed=[]
  try{
    if(!checks.length)throw Error("No matching checks")
    for(const entry of checks){
      const [name,...args]=entry.split(' ')
      console.log('RUN',entry)
      const child=spawn(process.execPath,['audit/autumn/'+name+'.cjs',...args],{env:{...env,ASH_ORIGIN:name==='lore'?site+'/':site},stdio:'inherit'})
      const [code]=await once(child,'exit')
      if(code!==0)failed.push(entry)
    }
  }finally{server.close()}
  if(failed.length)throw Error('Failed '+failed.join(', '))
  console.log('PASS',checks.length,'checks against release files')
})().catch(err=>{console.error(err);process.exitCode=1})
