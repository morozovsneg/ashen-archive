const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=process.argv[2],out=process.argv[3];
if(!root||!out)throw Error('Usage: node build-writer-pack.cjs PROJECT OUTPUT');
const a=require(path.join(root,'engine.js')),c=a.CONTENT;
fs.mkdirSync(out,{recursive:true});
const stub={data:{stats:{crafted:0},stage:0,world:{completed:{},memories:[]},companion:null},discovered:new Set(),archiveCount:0,isArchived:()=>false,chapterComplete:false};
const quests=a.Game.prototype.questList.call(stub).map(({id,title,text})=>({id,title,text}));
const files=['content.js','engine.js','client.js','website.js','index.html'];
const manifest=files.map(file=>{const b=fs.readFileSync(path.join(root,file));return {file,sha256:crypto.createHash('sha256').update(b).digest('hex')};});
const cards=Object.entries(a.CARDS).map(([id,card])=>({id,name:card.name,art:`assets/art/${id}.webp`,lore:a.LORE[id],hint:a.HINTS[id]||null,recipe:a.RECIPES.find(r=>r.at(-1)===id)||null,currentBenefit:a.BENEFITS[id]||null,currentAbility:a.ABILITIES[id]||null}));
const texts={status:'Legacy E4 reference, not approved new canon',prologue:c.PROLOGUE,epilogue:c.EPILOGUE,cards,sites:c.SITES,quests,levels:a.ALBUM_LEVELS,sets:a.COLLECTIONS};
fs.writeFileSync(path.join(out,'TEXTS.json'),JSON.stringify(texts,null,2)+'\n');
let md='# Все тексты действующего клиента E4\n\nСнимок30.11.2026. Старые тексты ниже сохранены дословно для редактора. Это материал на переработку, не канон новой истории. Баланс и условия — действующие, не утверждённые для следующей версии. Начинать с BRIEF.md.\n\n';
md+='## Пролог\n\n'+c.PROLOGUE+'\n\n## Эпилог\n\n'+c.EPILOGUE+'\n\n';
for(const card of cards){md+=`## Карта: ${card.name} [${card.id}]\n\nИллюстрация: ${card.art}\n\nПервое открытие и повторное чтение в досье:\n\n${card.lore}\n\n`;
if(card.hint)md+='Подсказка формулы: '+card.hint+'\n\n';
md+='Формула: '+(card.recipe?card.recipe.slice(0,-1).map(id=>a.CARDS[id].name).join(' + '):'Стартовая стихия')+'\n\n';
if(card.currentBenefit)md+='Текущее свойство (подлежит пересмотру): '+card.currentBenefit+'\n\n';
if(card.currentAbility)md+='Текущий навык (подлежит пересмотру): '+card.currentAbility.name+' — '+card.currentAbility.text+'\n\n';}
for(const site of c.SITES){md+=`## Место: ${site.name} [${site.id}]\n\nПеред началом:\n\n${site.intro}\n\nТекущие условия: после ${site.after||'старта'}, открыты ${site.collection.map(id=>a.CARDS[id].name).join(', ')}.\n\nТекущая награда: ${site.reward}\n\n`;
for(const route of site.routes){md+=`### ${route.name} [${route.id}]\n\nПодход: ${route.approach}\n\nИстория после завершения: «${route.memory}»\n\n${route.lore}\n\nРасходы E4: ${Object.entries(route.cost).map(([k,n])=>{const [id,q]=k.split(':');return a.CARDS[id].name+' '+a.RANKS[+q]+' ×'+n}).join(', ')}; ожидание ${route.seconds}секунд.\n\n`;if(route.perk)md+='Свойство: '+route.perk+'\n\n';}}
md+='## Задания — тексты текущей цепочки\n\n';for(const q of quests)md+=`### ${q.title} [${q.id}]\n\n${q.text}\n\n`;
md+='## Ступени мастерства — текущие названия и награды\n\n';a.ALBUM_LEVELS.forEach(([xp,n,t],i)=>{md+=`${i+1}. **${n}** (${xp}XP): ${t}\n\n`});
fs.writeFileSync(path.join(out,'TEXTS.md'),md);
let extra='# Дополнительные источники и места показа\n\nСлужебные выдержки ниже сохраняют точные формулировки и контекст показа. Не использовать как новый сценарий. Исторические app.js и audit/snapshot не подключены к игре и в текущий корпус не включены.\n\n';
const client=fs.readFileSync(path.join(root,'client.js'),'utf8').split(/\r?\n/);
for(const [i,line] of client.entries())if(/type==='intro'|type==='life-unlock'|type==='page|type==='chapter|CONTENT\.PROLOGUE|CONTENT\.EPILOGUE|Теперь мы|function renderOverlay/.test(line)){extra+=`## client.js:${i+1}\n\n\`\`\`javascript\n${line}\n\`\`\`\n\n`;}
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
extra+='## Лендинг — текст без разметки\n\n'+html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,'\n').replace(/\n\s*\n/g,'\n\n')+'\n\n';
extra+='## website.js — отдельный словарь лора лендинга\n\n```javascript\n'+fs.readFileSync(path.join(root,'website.js'),'utf8').split(/\r?\n/)[0]+'\n```\n';
fs.writeFileSync(path.join(out,'SURFACES.md'),extra);
const counts={cards:cards.length,cardLore:cards.filter(x=>x.lore).length,hints:cards.filter(x=>x.hint).length,sites:c.SITES.length,memories:c.SITES.reduce((n,x)=>n+x.routes.length,0),quests:quests.length,levels:a.ALBUM_LEVELS.length};
if(counts.cards!==25||counts.cardLore!==25||counts.memories!==9)throw Error('Unexpected narrative coverage');
fs.writeFileSync(path.join(out,'MANIFEST.json'),JSON.stringify({date:'2026-11-30',scope:'Current game and landing; not historical snapshots',counts,sources:manifest},null,2)+'\n');
console.log(JSON.stringify(counts));
