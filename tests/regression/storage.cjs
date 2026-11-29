const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function setup(navigator={}){
 const map=new Map(),storage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};
 const root={localStorage:storage,navigator,addEventListener(){},Date,Math,crypto:require('node:crypto').webcrypto};root.globalThis=root;
 vm.runInNewContext(fs.readFileSync('storage.js','utf8'),root);
 return {store:new root.ArchiveSaveStore('test'),storage,map};
}
(async()=>{
 let passed=0;const{store,storage}=setup();
 store.accept({_save:{revision:'bad'}});assert.equal(store.revision,0);passed++;
 const queued=store.write({value:'old'});store.writeSync({value:'new'});await queued;
 assert.equal(JSON.parse(storage.getItem('test')).value,'new');passed++;
 let remote;store.onRemote=d=>remote=d;storage.setItem('test',JSON.stringify({value:'remote',_save:{revision:50}}));
 assert.equal(store.writeSync({value:'stale'}),false);assert.equal(remote.value,'remote');passed++;
 store.accept(remote);await store.write({value:'local'});assert.equal(JSON.parse(storage.getItem('test'))._save.revision,51);passed++;
 store.backup({savedAt:100,known:['fire:0']});assert(storage.getItem('test.backup'));passed++;
 // Web Locks callbacks must settle successfully even on quota/security failures.
 // Firefox reports a rejected callback as a page error despite a caught request promise.
 let calls=0;const locked=setup({locks:{async request(key,callback){calls++;let result;assert.doesNotThrow(()=>result=callback());assert.equal(typeof result?.then,'undefined');return result;}}});
 const get=locked.storage.getItem;locked.storage.getItem=()=>{throw Error('storage denied')};
 await assert.rejects(locked.store.write({value:'failed'}),/storage denied/);assert.equal(locked.store.revision,0);assert.equal(calls,1);passed++;
 locked.storage.getItem=get;await locked.store.write({value:'recovered'});assert.equal(JSON.parse(locked.storage.getItem('test')).value,'recovered');passed++;
 const stale=store.write({value:'discard'});storage.setItem('test',JSON.stringify({value:'remote-new',_save:{revision:60}}));store.accept({_save:{revision:60}});await stale;
 assert.equal(JSON.parse(storage.getItem('test')).value,'remote-new');passed++;
 console.log(passed+' storage regressions passed');
})().catch(error=>{console.error(error);process.exit(1)});
