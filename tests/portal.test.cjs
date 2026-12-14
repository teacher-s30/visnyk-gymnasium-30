const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const seed=html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1];
const js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function portal(seedText=seed){
 const elements=new Map();
 const document={getElementById(id){if(!elements.has(id))elements.set(id,{value:'',innerHTML:'',textContent:id==='seed'?seedText:'',addEventListener(){}});return elements.get(id)}};
 const context=vm.createContext({document,location:{protocol:'file:'}});
 vm.runInContext(js,context);
 return {el:id=>document.getElementById(id),run:s=>vm.runInContext(s,context)};
}
test('seed, archive, latest',()=>{const p=portal();assert.match(p.el('count').textContent,/2 із 2/);assert.match(p.el('latest').innerHTML,/Languages Open the World/);assert.equal(p.run('validCatalog(JSON.parse($("seed").textContent))'),true)});
test('search number and reset',()=>{const p=portal();p.el('search').value='№ 1';p.run('render()');assert.match(p.el('count').textContent,/1 із 2/);p.el('reset').onclick();assert.match(p.el('count').textContent,/2 із 2/)});
test('category and empty result',()=>{const p=portal();p.el('category').value='Іноземні мови';p.run('render()');assert.match(p.el('count').textContent,/1 із 2/);p.el('search').value='no-match';p.run('render()');assert.match(p.el('count').textContent,/0 із 2/)});
test('unsafe URL and invalid schema',()=>{const p=portal();for(const u of ['javascript:alert(1)','https://example.org/','../cover.svg'])assert.equal(p.run('safe('+JSON.stringify(u)+')'),'#');assert.equal(p.run('validCatalog({schemaVersion:1,issues:[{}]})'),false)});

test('invalid seed fails closed',()=>{for(const seed of ['{',JSON.stringify({schemaVersion:1,issues:[{}]})]){const p=portal(seed);assert.match(p.el('count').textContent,/0 із 0/);assert.match(p.el('latest').textContent,/недоступний/)}});
test('calendar dates',()=>{const p=portal();for(const d of ['2026-02-29','2026-04-31','2026-13-01'])assert.equal(p.run('validDate('+JSON.stringify(d)+')'),false);assert.equal(p.run('validDate("2024-02-29")'),true)});
test('refresh preserves combined filters',()=>{const p=portal();p.el('year').value='2026';p.el('category').value='Іноземні мови';p.el('search').value='Languages';p.run('init(JSON.parse($("seed").textContent))');assert.equal(p.el('category').value,'Іноземні мови');assert.match(p.el('count').textContent,/1 із 2/)});
test('sort oldest and newest',()=>{const p=portal();p.el('sort').value='old';p.run('render()');assert.ok(p.el('cards').innerHTML.indexOf('Тиждень правових')<p.el('cards').innerHTML.indexOf('Languages'));p.el('sort').value='new';p.run('render()');assert.ok(p.el('cards').innerHTML.indexOf('Languages')<p.el('cards').innerHTML.indexOf('Тиждень правових'))});

async function remotePortal(fetcher){
 const elements=new Map(), notices=[];
 const document={getElementById(id){if(!elements.has(id))elements.set(id,{value:'',innerHTML:'',textContent:id==='seed'?seed:'',addEventListener(){},before(n){notices.push(n.textContent)}});return elements.get(id)},createElement(){return {setAttribute(){},textContent:''}}};
 const context=vm.createContext({document,location:{protocol:'https:'},fetch:fetcher});
 vm.runInContext(js,context);
 await new Promise(resolve=>setImmediate(resolve));
 return {notices,count:document.getElementById('count').textContent};
}
test('network failure preserves seed',async()=>{const p=await remotePortal(async()=>{throw Error('offline')});assert.match(p.count,/2 із 2/);assert.equal(p.notices.length,1)});
test('HTTP failure preserves seed',async()=>{const p=await remotePortal(async()=>({ok:false}));assert.match(p.count,/2 із 2/);assert.equal(p.notices.length,1)});
test('invalid remote catalog preserves seed',async()=>{const p=await remotePortal(async()=>({ok:true,json:async()=>({schemaVersion:1,issues:[{}]})}));assert.match(p.count,/2 із 2/);assert.equal(p.notices.length,1)});
test('valid remote catalog replaces seed',async()=>{const data=JSON.parse(seed);data.issues.pop();const p=await remotePortal(async()=>({ok:true,json:async()=>data}));assert.match(p.count,/1 із 1/);assert.equal(p.notices.length,0)});
