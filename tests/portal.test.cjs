const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const seed=html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1];
const js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function portal(){
 const elements=new Map();
 const document={getElementById(id){if(!elements.has(id))elements.set(id,{value:'',innerHTML:'',textContent:id==='seed'?seed:'',addEventListener(){}});return elements.get(id)}};
 const context=vm.createContext({document,location:{protocol:'file:'}});
 vm.runInContext(js,context);
 return {el:id=>document.getElementById(id),run:s=>vm.runInContext(s,context)};
}
test('seed, archive, latest',()=>{const p=portal();assert.match(p.el('count').textContent,/2 із 2/);assert.match(p.el('latest').innerHTML,/Languages Open the World/);assert.equal(p.run('validCatalog(JSON.parse($("seed").textContent))'),true)});
test('search number and reset',()=>{const p=portal();p.el('search').value='№ 1';p.run('render()');assert.match(p.el('count').textContent,/1 із 2/);p.el('reset').onclick();assert.match(p.el('count').textContent,/2 із 2/)});
test('category and empty result',()=>{const p=portal();p.el('category').value='Іноземні мови';p.run('render()');assert.match(p.el('count').textContent,/1 із 2/);p.el('search').value='no-match';p.run('render()');assert.match(p.el('count').textContent,/0 із 2/)});
test('unsafe URL and invalid schema',()=>{const p=portal();for(const u of ['javascript:alert(1)','https://example.org/','../cover.svg'])assert.equal(p.run('safe('+JSON.stringify(u)+')'),'#');assert.equal(p.run('validCatalog({schemaVersion:1,issues:[{}]})'),false)});
