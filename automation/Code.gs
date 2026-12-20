const V = {id:'REDACTED_VIS_ID',repo:'teacher-s30/visnyk-gymnasium-30',branch:'main',base:'https://teacher-s30.github.io/visnyk-gymnasium-30/',legacy:'VIS-2026-001'};
const HEAD=['ID','№ за рік','Рік','Навчальний рік','Семестр','Місяць','Назва випуску','Тип','Категорія','Початок періоду','Кінець періоду','Дата погодження','Дата публікації','Версія','Статус','Днів','Заходів','Педагогів','URL випуску','Шлях GitHub','Матеріали Drive','Обкладинка URL','Ключові слова','Примітки','Контроль ID'];
function onOpen(){SpreadsheetApp.getUi().createMenu('ВІСНИК | ГІМНАЗІЯ № 30').addItem('Зареєструвати новий випуск','registerIssue').addItem('Перевірити реєстр','validateRegistry').addItem('Сформувати catalog.json (перегляд)','previewCatalog').addItem('Оновити електронну бібліотеку','syncCatalog').addItem('Перевірити синхронізацію','checkSync').addItem('Журнал операцій','showLog').addItem('Налаштування GitHub','setupToken').addToUi()}
function ss(){const s=SpreadsheetApp.getActiveSpreadsheet();if(!s||s.getId()!==V.id)throw Error('Відкрийте правильний реєстр');return s}
function sheet(){const s=ss().getSheetByName('Реєстр');if(JSON.stringify(s.getRange(1,1,1,25).getDisplayValues()[0])!==JSON.stringify(HEAD))throw Error('Змінено заголовки реєстру');return s}
function rows(){const s=sheet();return s.getLastRow()<2?[]:s.getRange(2,1,s.getLastRow()-1,25).getDisplayValues().map((v,i)=>({v,n:i+2})).filter(x=>x.v.slice(1,24).some(y=>y.trim()))}
function log(action,result,detail){const s=ss();let l=s.getSheetByName('Журнал операцій');if(!l){l=s.insertSheet('Журнал операцій');l.appendRow(['Дата і час','Операція','Результат','Деталі']);l.setFrozenRows(1)}l.appendRow([new Date(),action,result,String(detail).slice(0,2000)])}
function run(action,fn){try{const msg=fn();log(action,'OK',msg||'');SpreadsheetApp.getUi().alert(msg||'Виконано')}catch(e){log(action,'ПОМИЛКА',e.message);SpreadsheetApp.getUi().alert('Помилка: '+e.message)}}
function locked(fn){const l=LockService.getDocumentLock();l.waitLock(30000);try{return fn()}finally{l.releaseLock()}}
function registerIssue(){
 const u=SpreadsheetApp.getUi(),p=u.prompt('Новий випуск','Введіть календарний рік (4 цифри)',u.ButtonSet.OK_CANCEL);
 if(p.getSelectedButton()!==u.Button.OK)return;
 const y=p.getResponseText().trim();if(!/^20\d{2}$/.test(y))return u.alert('Некоректний рік');
 const t=u.prompt('Назва випуску','Введіть назву',u.ButtonSet.OK_CANCEL);
 if(t.getSelectedButton()!==u.Button.OK)return;
 const title=t.getResponseText().trim();if(!title||/^[=+@-]/.test(title))return u.alert('Некоректна назва');
 run('Реєстрація',()=>locked(()=>registerDraft(y,title)));
}
function registerDraft(y,title){
 if(!/^20\d{2}$/.test(y)||!title||/^[=+@-]/.test(title))throw Error('Некоректні дані');
 const s=sheet(),r=rows(),seen=new Set();let max=0;
 for(const {v,n} of r){
  if(n>501)throw Error('Запис поза контрольним діапазоном');
  if(!/^20\d{2}$/.test(v[2])||!/^\d+$/.test(v[1])||Number(v[1])<1||v[0]!==`VIS-${v[2]}-${String(Number(v[1])).padStart(3,'0')}`||v[24]!=='OK'||seen.has(v[0]))throw Error('Некоректний або дубльований ID: рядок '+n);
  seen.add(v[0]);if(v[2]===y)max=Math.max(max,Number(v[1]));
 }
 const prop=PropertiesService.getScriptProperties(),key='SEQ_'+y,seq=Number(prop.getProperty(key)||0);
 if(!Number.isSafeInteger(seq)||seq<0)throw Error('Некоректний лічильник');
 const number=Math.max(max,seq)+1;if(!Number.isSafeInteger(number))throw Error('Переповнення лічильника');
 const row=Math.max(2,...r.map(x=>x.n+1));if(row>501||row>s.getMaxRows())throw Error('Вичерпано діапазон 2–501');
 const range=s.getRange(row,1,1,25),values=range.getValues()[0],forms=range.getFormulas()[0];
 const norm=x=>x.replace(/\s/g,'').replace(/;/g,',').toUpperCase();
 const a=`=IF(OR(B${row}="",C${row}=""),"","VIS-"&C${row}&"-"&TEXT(B${row},"000"))`;
 const z=`=IF(A${row}="","",IF(COUNTIF($A$2:$A$501,A${row})>1,"ДУБЛІКАТ","OK"))`;
 if(norm(forms[0])!==norm(a)||norm(forms[24])!==norm(z))throw Error('Відсутні або змінені формули A/Y');
 if(values.some(x=>x!=='' )||forms.slice(1,24).some(Boolean))throw Error('Рядок не порожній');
 const id=`VIS-${y}-${String(number).padStart(3,'0')}`;if(seen.has(id))throw Error('Дублікат ID');
 const bc=s.getRange(row,2,1,2),g=s.getRange(row,7),o=s.getRange(row,15);
 try{
  bc.setValues([[number,Number(y)]]);g.setValue(title);o.setValue('Чернетка');SpreadsheetApp.flush();
  if(s.getRange(row,1).getDisplayValue()!==id||s.getRange(row,25).getDisplayValue()!=='OK')throw Error('Контроль ID не пройдено');
  prop.setProperty(key,String(number));
 }catch(e){
  // Restore only cells still containing this attempt's values; never clear A/Y.
  try{const b=bc.getValues()[0];if(b[0]===number&&b[1]===Number(y))bc.clearContent();if(g.getValue()===title)g.clearContent();if(o.getValue()==='Чернетка')o.clearContent();SpreadsheetApp.flush();}catch(rollback){throw Error('Помилка реєстрації та відкату; перевірте рядок '+row);}
  throw e;
 }
 return 'Створено '+id+' (рядок '+row+'). Заповніть решту полів.';
}
function iso(s){if(!s)return null;let m=s.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);let x=m?`${m[3]}-${m[2]}-${m[1]}`:s;if(!/^\d{4}-\d{2}-\d{2}$/.test(x))throw Error('Некоректна дата '+s);let d=new Date(x+'T00:00:00Z');if(isNaN(d)||d.toISOString().slice(0,10)!==x)throw Error('Некоректна дата '+s);return x}
function dictionaries(){let s=ss().getSheetByName('Довідники');return s.getRange(2,1,s.getLastRow()-1,4).getDisplayValues().reduce((a,r)=>{r.forEach((v,i)=>{if(v)a[i].add(v)});return a},[new Set(),new Set(),new Set(),new Set()])}
function publicUrl(url,path,year){
 const site='https://sites.google.com/school30.ukr.education/visnyk-gymnasium-30/';
 if(url.startsWith(site)){let slug;try{slug=decodeURIComponent(url.slice(site.length)).replace(/\/$/,'')}catch(e){throw Error('URL Sites')};if(!/^[\p{L}\p{N}-]+$/u.test(slug)||/%2f|%5c|%2e/i.test(url))throw Error('URL Sites');return site+encodeURIComponent(slug)}
 if(!/^20\d{2}\/[a-z0-9-]+\/index\.html$/.test(path)||!path.startsWith(year+'/')||url!==V.base+path.replace(/index\.html$/,''))throw Error('Шлях або URL випуску');return url;
}
function build(){const seen=new Set(),paths=new Set(),issues=[],errors=[],d=dictionaries();for(const {v,n} of rows()){try{const [id,num,year,sy,sem,month,title,type,cat,start,end,approved,published,version,status,days,events,teachers,url,path,drive,cover,keywords]=v;const number=Number(num),y=Number(year);if(!Number.isInteger(number)||number<1||!/^20\d{2}$/.test(year)||id!==`VIS-${year}-${String(number).padStart(3,'0')}`)throw Error('Некоректний ID/номер/рік');if(seen.has(id))throw Error('Дублікат ID');seen.add(id);if(!title||!d[2].has(status))throw Error('Назва або статус');if(status!=='Опубліковано')continue;if(!d[0].has(cat)||!d[1].has(type)||!d[3].has(sem)||!/^\d{4}\/\d{4}$/.test(sy)||Number(month)<1||Number(month)>12||!Number.isInteger(Number(month))||!version)throw Error('Заповніть класифікацію та версію');const a=iso(start),b=iso(end),ap=iso(approved),pub=iso(published);if(!a||!b||a>b)throw Error('Період');if(id!==V.legacy&&(!ap||!pub||ap>pub))throw Error('Потрібні дати погодження та публікації');if(pub&&pub<b)throw Error('Публікація раніше завершення періоду');if(pub&&pub>Utilities.formatDate(new Date(),ss().getSpreadsheetTimeZone(),'yyyy-MM-dd'))throw Error('Майбутня дата публікації');const key=publicUrl(url,path,year);if(paths.has(key))throw Error('Дублікат URL');paths.add(key);if([days,events].some(x=>!/^\d+$/.test(x)||!Number.isSafeInteger(Number(x)))||(teachers!==''&&(!/^\d+$/.test(teachers)||!Number.isSafeInteger(Number(teachers)))))throw Error('Статистика');const cv=(cover|| (id===V.legacy?'cover-2026-001.svg':id==='VIS-2026-002'?'cover-2026-002.svg':null));const normalizedCover=cv&&cv.startsWith(V.base)?cv.slice(V.base.length):cv;if(normalizedCover!==null&&!/^cover-\d{4}-\d{3,}\.svg$/.test(normalizedCover))throw Error('Обкладинка');issues.push({id,number,year:y,schoolYear:sy,semester:sem,month:Number(month),title,type,category:cat,start:a,end:b,publishedAt:pub,version,status,days:Number(days),events:Number(events),teachers:teachers===''?null:Number(teachers),keywords:keywords.split(/[;,]/).map(x=>x.trim()).filter(Boolean),url:decodeURI(key),cover:normalizedCover});}catch(e){errors.push('Рядок '+n+': '+e.message)}}if(errors.length)throw Error(errors.join('\n'));issues.sort((a,b)=>a.year-b.year||a.number-b.number);return {schemaVersion:2,issues}}
function validateRegistry(){run('Перевірка',()=> 'Перевірено. Опублікованих випусків: '+build().issues.length)}
function previewCatalog(){run('Попередній перегляд',()=>{const data=JSON.stringify(build(),null,2);const html=HtmlService.createHtmlOutput('<textarea readonly style="width:98%;height:95%;font:13px monospace">'+data.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</textarea>').setWidth(700).setHeight(500);SpreadsheetApp.getUi().showModalDialog(html,'catalog.json');return 'Каталог сформовано без публікації'})}
function setupToken(){const u=SpreadsheetApp.getUi(),p=u.prompt('GitHub','Вставте fine-grained PAT (не передавайте його іншим). Поле не маскується.',u.ButtonSet.OK_CANCEL);if(p.getSelectedButton()!==u.Button.OK)return;const t=p.getResponseText().trim();if(!t.startsWith('github_pat_'))return u.alert('Потрібен fine-grained PAT');PropertiesService.getUserProperties().setProperty('VIS_TOKEN',t);run('Авторизація',()=>{gh('catalog.json');return 'Доступ на читання підтверджено'})}
function gh(path,method,body){const token=PropertiesService.getUserProperties().getProperty('VIS_TOKEN');if(!token)throw Error('Налаштуйте GitHub');const url='https://api.github.com/repos/'+V.repo+'/contents/'+path.split('/').map(encodeURIComponent).join('/')+(method?'':'?ref='+V.branch);const opt={method:method||'get',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},muteHttpExceptions:true};if(body){opt.contentType='application/json';opt.payload=JSON.stringify(body)}const r=UrlFetchApp.fetch(url,opt);if(r.getResponseCode()<200||r.getResponseCode()>=300)throw Error('GitHub HTTP '+r.getResponseCode()+' ('+path+')');return JSON.parse(r.getContentText())}
function remote(){const r=gh('catalog.json');return {sha:r.sha,data:JSON.parse(Utilities.newBlob(Utilities.base64Decode(r.content.replace(/\s/g,''))).getDataAsString('UTF-8'))}}
function canonical(x){if(Array.isArray(x))return x.map(canonical);if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]));return x}
function same(a,b){return JSON.stringify(canonical(a))===JSON.stringify(canonical(b))}
function syncCatalog(){const u=SpreadsheetApp.getUi();try{const data=build(),old=remote();if(old.data.schemaVersion!==2)throw Error('Спочатку погоджена міграція репозиторію до схеми 2');if(same(data,old.data))return u.alert('Каталог уже актуальний');const missing=old.data.issues.filter(i=>!data.issues.some(j=>j.id===i.id));if(missing.length)throw Error('Видалення раніше опублікованих випусків заборонено: '+missing.map(i=>i.id).join(', '));const changed=data.issues.filter(i=>!old.data.issues.some(j=>same(i,j)));if(changed.some(i=>i.id===V.legacy))throw Error('Перший історичний випуск захищено; зміни потребують окремої процедури');if(u.alert('Підтвердження публікації','Оновити каталог? Змінені випуски: '+changed.map(i=>i.id+' — '+i.title).join('\n'),u.ButtonSet.YES_NO)!==u.Button.YES)return;run('Синхронізація',()=>locked(()=>{if(!same(data,build()))throw Error('Реєстр змінився після підтвердження');const now=remote();if(now.sha!==old.sha)throw Error('Каталог змінився після підтвердження');for(const i of changed){if(i.url.startsWith(V.base))gh(i.url.slice(V.base.length)+'index.html');if(i.cover)gh(i.cover)}const result=gh('catalog.json','put',{message:'Оновити каталог вісників',content:Utilities.base64Encode(JSON.stringify(data,null,2),Utilities.Charset.UTF_8),sha:old.sha,branch:V.branch});if(!same(remote().data,data))throw Error('Не збігається контрольне читання GitHub');return 'Каталог оновлено. Commit: '+result.commit.sha+'. Розгортання Pages перевірте окремо.'}))}catch(e){log('Синхронізація','ПОМИЛКА',e.message);u.alert(e.message)}}
function checkSync(){run('Звірка',()=>{const data=build(),r=remote();const p=UrlFetchApp.fetch(V.base+'catalog.json?check='+Date.now(),{muteHttpExceptions:true});let live=false;try{live=p.getResponseCode()===200&&same(JSON.parse(p.getContentText()),data)}catch(e){}return 'Реєстр ↔ GitHub: '+(same(data,r.data)?'збігаються':'відмінності')+'\nПублічний каталог: '+(live?'актуальний':'ще не актуальний або недоступний')})}
function showLog(){const s=ss();if(!s.getSheetByName('Журнал операцій'))log('Журнал','OK','Створено');s.setActiveSheet(s.getSheetByName('Журнал операцій'))}
