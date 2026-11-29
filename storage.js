(function(root){
 'use strict';
 const revision=d=>Number.isSafeInteger(d?._save?.revision)&&d._save.revision>=0?d._save.revision:0;
 class SaveStore{
  constructor(key,storage=null){this.key=key;try{this.storage=storage||root.localStorage;}catch{this.storage={getItem(){throw new Error('Storage unavailable');},setItem(){throw new Error('Storage unavailable');},length:0};}this.writer=root.crypto?.randomUUID?.()||Math.random().toString(36).slice(2);this.revision=0;this.epoch=0;this.issued=0;this.committed=0;this.queue=Promise.resolve();this.onRemote=null;root.addEventListener('storage',e=>{if(e.key!==key||!e.newValue)return;try{const d=JSON.parse(e.newValue);if(revision(d)>this.revision)this.onRemote?.(d);}catch{}});}
  read(){const raw=this.storage.getItem(this.key);if(!raw)return null;try{return JSON.parse(raw);}catch{return null;}}
  accept(d){this.revision=revision(d);this.epoch++;}
  newer(){try{const d=this.read();return d&&revision(d)>this.revision?d:null;}catch{return null;}}
  writeSync(payload,epoch=this.epoch,ticket=++this.issued){if(ticket<this.committed)return true;const latest=this.read();if(epoch!==this.epoch||revision(latest)>this.revision){if(latest)this.onRemote?.(latest);return false;}const d={...payload,_save:{revision:this.revision+1,writer:this.writer,writtenAt:Date.now()}};this.storage.setItem(this.key,JSON.stringify(d));this.revision=d._save.revision;this.committed=ticket;return true;}
  write(payload){const epoch=this.epoch,ticket=++this.issued;const task=async()=>{const fn=()=>{try{return {value:this.writeSync(payload,epoch,ticket)};}catch(error){return {error};}};const result=await(root.navigator?.locks?root.navigator.locks.request(this.key,fn):fn());if(result.error)throw result.error;return result.value;};this.queue=this.queue.catch(()=>{}).then(task);return this.queue;}
  backup(payload){this.storage.setItem(this.key+'.backup',JSON.stringify(payload));}
  backups(){const list=[];for(let i=0;i<this.storage.length;i++){const k=this.storage.key(i);if(k===this.key+'.backup'||k.startsWith(this.key+'.damaged.')){try{const data=JSON.parse(this.storage.getItem(k));list.push({key:k,data,date:data.savedAt||0});}catch{}}}return list.sort((a,b)=>b.date-a.date).slice(0,4);}
 }
 root.ArchiveSaveStore=SaveStore;
})(globalThis);
