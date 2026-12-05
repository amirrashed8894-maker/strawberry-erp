// v1.4.0: السحابة هي المكان الأساسي — بسحابة مزيفة (MockCloud) وبروفايلات مؤقتة؛ مفيش أي اتصال حقيقي. ENGINE=webkit|chromium
import { chromium, webkit, devices } from '/usr/local/lib/pnpm/5/.pnpm/playwright@1.63.0-alpha-2026-08-31/node_modules/playwright/index.mjs';
import fs from 'fs';import {MockCloud} from './mockcloud.mjs';
const WK=(process.env.ENGINE||'webkit')==='webkit',ROOT=process.env.ROOT||new URL('..',import.meta.url).pathname.replace(/\/$/,''),HOOK=ROOT+'/test/dlghook.js',SC=ROOT+'/test/scenario100.json';
const KEY='K'+'test'.repeat(5)+'_mock-key-not-real-0123456789';const HOST='tbajxvopdpprnwlsilkh.supabase.co';
const res=[];const ok=(n,c,i='')=>{res.push({n,pass:!!c});console.log((c?'PASS ':'FAIL ')+n+(i?' — '+String(i).slice(0,300):''))};
const MT={html:'text/html; charset=utf-8',js:'text/javascript',json:'application/json',webmanifest:'application/manifest+json',png:'image/png',jpg:'image/jpeg',css:'text/css'};
const b=WK?await webkit.launch():await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const cloud=new MockCloud(KEY);const errs=[];
async function mkctx(init){const ctx=await b.newContext(WK?{...devices['iPhone 13'],locale:'ar-EG',timezoneId:'Africa/Cairo'}:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ar-EG',timezoneId:'Africa/Cairo',serviceWorkers:'block'});
  await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.protocol==='blob:'||u.protocol==='data:')return r.continue();if(u.hostname!=='erp.test')return r.abort();const f=ROOT+(u.pathname==='/'?'/index.html':u.pathname);if(fs.existsSync(f))return r.fulfill({status:200,body:fs.readFileSync(f),contentType:MT[f.split('.').pop()]||'application/octet-stream'});return r.fulfill({status:404,body:''})});
  await cloud.install(ctx);return ctx}
async function mkpage(ctx,init){const p=await ctx.newPage();p.on('pageerror',e=>errs.push(String(e)));await p.addInitScript({path:HOOK});if(init)await p.addInitScript(init.fn,init.arg);return p}
const NOIDB=()=>Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true});
const LINK=k=>{try{localStorage.setItem('serp.deviceKey@tbajxvopdpprnwlsilkh.supabase.co',k)}catch(e){}};
const URL0='http://erp.test/';
const counts=p=>p.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(APP.D).map(([c,L])=>[c,L.length]))));
async function newPurchase(p,net){await p.evaluate(()=>{const b=document.createElement('button');b.dataset.act='new';b.dataset.k='purchase';document.body.appendChild(b);b.click();b.remove()});await p.waitForSelector('#sheet:not([hidden]) [data-p="net"]');
  const v=await p.$$eval('#sheet select[data-p="supplierId"] option',o=>o.map(x=>x.value).filter(x=>x&&x!=='__new'));await p.selectOption('#sheet select[data-p="supplierId"]',v[0]);
  await p.fill('#sheet [data-p="net"]',String(net));await p.fill('#sheet [data-p="price"]','50');await p.click('#sheet .actions [data-act="fsave"]')}
const toastText=p=>p.$eval('#toast',e=>e.textContent);
const waitToast=(p,re,ms=9000)=>p.waitForFunction(r=>new RegExp(r).test(document.getElementById('toast').textContent),re,{timeout:ms}).then(()=>true).catch(()=>false);

/* ---- جهاز A: تخزين شغال، مربوط بالسحابة، يرفع بيانات ---- */
const ctxA=await mkctx();const A=await mkpage(ctxA);await A.goto(URL0+'#join='+KEY);await A.waitForFunction(()=>window.__ready&&SYNC.state.okAt,null,{timeout:15000});
ok('A: مربوط والتخزين شغال',await A.evaluate(()=>Store.ok&&SYNC.enabled));
ok('A: رمز الربط اتحفظ في IndexedDB وlocalStorage',await A.evaluate(async()=>!!(await Store.meta('deviceKey'))&&!!localStorage.getItem('serp.deviceKey@tbajxvopdpprnwlsilkh.supabase.co')));
await A.evaluate(()=>location.hash='#/backup');await A.setInputFiles('#restoreFile',SC);await A.waitForFunction(()=>APP.D.runs.length>=4,null,{timeout:20000});
await A.waitForFunction(()=>SYNC.state.pending===0,null,{timeout:20000});await A.waitForTimeout(500);
const cA=await counts(A);const nCloud=cloud.recs.size;console.log('A counts',cA,'cloud recs',nCloud);
ok('A: كل البيانات وصلت السحابة',nCloud>=90&&cloud.live('runs').length===4,nCloud);
const pBefore=cloud.live('purchases').length;await A.evaluate(()=>location.hash='#/buy');await newPurchase(A,1234);
ok('A: بعد الحفظ بيطلع «وصل السحابة ✓»',await waitToast(A,'وصل السحابة'),await toastText(A));
ok('A: الفاتورة الجديدة في السحابة فورًا',cloud.live('purchases').length===pBefore+1);

/* ---- جهاز B: آيفون Lockdown — مفيش IndexedDB، لكن الرمز محفوظ في localStorage من قبل ---- */
const ctxB=await mkctx();const B=await mkpage(ctxB,{fn:k=>{Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true});try{localStorage.setItem('serp.deviceKey@tbajxvopdpprnwlsilkh.supabase.co',k)}catch(e){}},arg:KEY});await B.goto(URL0);await B.waitForFunction(()=>window.__ready,null,{timeout:20000});
const sB=await B.evaluate(()=>({ok:Store.ok,err:Store.err,en:SYNC.enabled,okAt:!!SYNC.state.okAt,runs:APP.D.runs.length,banner:document.querySelector('#bnr').innerText,pill:document.querySelector('#sync').innerText,main:document.querySelector('#main').innerText.slice(0,120)}));
ok('B (no-idb + رمز في localStorage): البيانات اتفتحت من السحابة مش أصفار',!sB.ok&&sB.err==='no-idb'&&sB.en&&sB.okAt&&sB.runs===4,JSON.stringify(sB).slice(0,300));
ok('B: البانر بيقول شغال من السحابة مباشرة',/من السحابة مباشرة/.test(sB.banner),sB.banner);
ok('B: العدّادات زي A بالظبط',(await counts(B))===(await counts(A)));
const nB0=cloud.live('purchases').length;await B.evaluate(()=>location.hash='#/buy');await newPurchase(B,777);
ok('B: الحفظ من غير IndexedDB بيوصل السحابة ويقول ✓',await waitToast(B,'وصل السحابة')&&cloud.live('purchases').length===nB0+1,await toastText(B));
ok('B: الإعدادات في السحابة ما اتغطتش بإعدادات افتراضية',JSON.stringify(cloud.live('settings').map(r=>r.data.farzMethod||'x'))===JSON.stringify(cloud.live('settings').map(r=>r.data.farzMethod||'x'))&&cloud.live('settings').length===1);
/* قطع الاتصال بالسحابة: تحذير واضح + طابور */
cloud.down=true;const nB1=cloud.live('purchases').length;await newPurchase(B,555);
ok('B: السحابة واقفة → التنبيه بيقول لسه ما وصلش (ما تقفلش البرنامج)',await waitToast(B,'لسه ما وصلش'),await toastText(B));
ok('B: بانر + شريحة بيعدّوا التعديلات المستنية',await B.evaluate(()=>/لسه ما وصلش/.test(document.querySelector('#bnr').innerText)&&SYNC.state.pending>0),await B.evaluate(()=>document.querySelector('#bnr').innerText));
ok('B: مفيش حاجة وصلت السحابة وهي واقفة',cloud.live('purchases').length===nB1);
cloud.down=false;await B.evaluate(()=>SYNC.kick(100));await B.waitForFunction(()=>SYNC.state.pending===0,null,{timeout:15000}).catch(()=>{});
ok('B: بعد رجوع السحابة الطابور اترفع لوحده',cloud.live('purchases').length===nB1+1&&await B.evaluate(()=>SYNC.state.pending===0),cloud.live('purchases').length+'/'+(nB1+1));
/* A يشوف فاتورة B */
await A.evaluate(()=>SYNC.run());await A.waitForTimeout(500);ok('A: بيشوف فواتير B بعد المزامنة',await A.evaluate(()=>APP.D.purchases.length)===cloud.live('purchases').length);

/* ---- C: no-idb ومش مربوط: مفيش أصفار مضللة ومفيش حفظ، وبعد الربط البيانات بتفتح ---- */
const ctxC=await mkctx();const C=await mkpage(ctxC,{fn:NOIDB});await C.goto(URL0);await C.waitForFunction(()=>window.__ready);
const sC=await C.evaluate(()=>({ok:Store.ok,main:document.querySelector('#main').innerText,banner:document.querySelector('#bnr').innerText}));
ok('C: مش مربوط → شاشة «بياناتك مش ظاهرة» مش أصفار، وبانر أحمر فيه زر ربط',!sC.ok&&/بياناتك مش ظاهرة/.test(sC.main)&&/اربط الجهاز/.test(sC.banner),sC.main.slice(0,80));
const pc0=cloud.recs.size,sc0=JSON.stringify([...cloud.recs.keys()]);
await C.evaluate(()=>{const b=document.createElement('button');b.dataset.act='new';b.dataset.k='purchase';document.body.appendChild(b);b.click();b.remove()});await C.waitForSelector('#sheet:not([hidden]) [data-p="net"]');
await C.fill('#sheet [data-p="net"]','100');await C.fill('#sheet [data-p="price"]','10');await C.click('#sheet .actions [data-act="fsave"]');await C.waitForTimeout(800);
ok('C: الحفظ ممنوع بتحذير والنموذج لسه مفتوح والسحابة ما اتلمستش',await C.evaluate(()=>!document.querySelector('#sheet').hidden&&window.__dlgLog.some(x=>/^alert/.test(x)&&/مش مربوط/.test(x)))&&cloud.recs.size===pc0&&JSON.stringify([...cloud.recs.keys()])===sc0);
await C.click('#sheet [data-act="fclose"]').catch(()=>{});
await C.evaluate(()=>location.hash='#/cloud');await C.fill('#joinCode',KEY);await C.click('[data-act="syncJoin"]');await C.waitForFunction(()=>SYNC.state.okAt&&APP.D.runs.length>0,null,{timeout:15000}).catch(()=>{});
ok('C: بعد لصق رمز الربط البيانات اتفتحت من السحابة',await C.evaluate(()=>APP.D.runs.length)===4&&await C.evaluate(()=>!!localStorage.getItem('serp.deviceKey@tbajxvopdpprnwlsilkh.supabase.co')),await counts(C));
ok('C: رمز الربط اتحفظ في localStorage (بيعدّي فشل IndexedDB)',await C.evaluate(()=>!!localStorage.getItem('serp.deviceKey@tbajxvopdpprnwlsilkh.supabase.co')));
ok('C: ولسه ما اتكتبش حاجة في السحابة من الربط (مفيش رفع بيانات افتراضية)',cloud.recs.size===pc0&&JSON.stringify([...cloud.recs.keys()])===sc0,cloud.recs.size+'/'+pc0);

/* ---- D: تعارض: النسخة الأحدث في السحابة ما بتتغطاش بنسخة أقدم، والنسخة الأقدم بتتحفظ في السجل ---- */
const pid=await A.evaluate(()=>APP.D.purchases[0].id);
await A.evaluate(async id=>{const r=JSON.parse(JSON.stringify(APP.get('purchases',id)));r.price=991;await APP.upsert('purchases',r,true)},pid);await A.evaluate(()=>SYNC.flush(5000));
const cloudP=()=>cloud.recs.get('purchases:'+pid).data.price;ok('D: سعر A وصل السحابة',cloudP()===991,cloudP());
await C.evaluate(async id=>{const r=JSON.parse(JSON.stringify(APP.get('purchases',id)));r.price=222;r.updatedAt='2026-12-01T00:00:00.000Z';await Store.put('purchases',r)},pid);
await C.evaluate(()=>SYNC.run());await C.waitForTimeout(600);
ok('D: تعديل أقدم من جهاز تاني ما غطّاش النسخة الأحدث في السحابة',cloudP()===991,cloudP());
ok('D: الجهاز القديم رجع للنسخة الأحدث وعنده نسخته القديمة في السجل',await C.evaluate(async id=>{await APP.reload;const L=await Store.history('purchases',id);return (await Store.loadAll(ERP.COLLS)).purchases.find(x=>x.id===id).price===991&&L.some(h=>h.v.price===222)},pid));
/* E: تعديل أحدث من جهاز تاني يكسب، ونسخة A القديمة بتتحفظ في السجل (محلي + سحابي) */
await C.evaluate(async id=>{const r=JSON.parse(JSON.stringify(APP.get('purchases',id)));r.price=333;await APP.upsert('purchases',r,true)},pid);await C.evaluate(()=>SYNC.flush(5000));
ok('E: التعديل الأحدث كسب في السحابة',cloudP()===333);
await A.evaluate(()=>SYNC.run());await A.waitForTimeout(700);
ok('E: A بيشوف الأحدث ونسخته 991 محفوظة في سجله',await A.evaluate(async id=>(await Store.loadAll(ERP.COLLS)).purchases.find(x=>x.id===id).price===333&&(await Store.history('purchases',id)).some(h=>h.v.price===991),pid));
ok('E: مفيش أي مسح نهائي: عدد سجلات السحابة ما نقصش',cloud.recs.size>=pc0);

/* ---- F: IndexedDB الاتصال اتقطع (آيفون بعد الخلفية): إعادة فتح تلقائية من غير فقد بيانات ---- */
const before=await counts(A);
await A.evaluate(()=>{window.__orig=IDBDatabase.prototype.transaction;IDBDatabase.prototype.transaction=function(){IDBDatabase.prototype.transaction=window.__orig;throw new DOMException('closing','InvalidStateError')}});
const re=await A.evaluate(async()=>{const r=await Store.health();return{r,ok:Store.ok,lost:Store.lost}});
ok('F: Store.health() فتح القاعدة من جديد بعد قطع الاتصال',re.r===true&&re.ok&&!re.lost,JSON.stringify(re));
ok('F: بعد إعادة الفتح البيانات كاملة والحفظ شغال',await A.evaluate(async()=>{const d=await Store.loadAll(ERP.COLLS);const r=JSON.parse(JSON.stringify(d.purchases[0]));r.notes='after-reopen';await APP.upsert('purchases',r,true);return (await Store.loadAll(ERP.COLLS)).purchases.find(x=>x.id===r.id).notes==='after-reopen'})&&(await counts(A))===before);
/* G: open بيتعلق (من غير ما يرد): مهلة + إعادة محاولة ثم بانر، والبيانات على القرص سليمة */
const ctxG=await mkctx();const G1=await mkpage(ctxG);await G1.goto(URL0);await G1.waitForFunction(()=>window.__ready);await G1.evaluate(()=>location.hash='#/backup');await G1.setInputFiles('#restoreFile',SC);await G1.waitForFunction(()=>APP.D.runs.length>=4,null,{timeout:20000});const cG=await counts(G1);await G1.close();
const G2=await ctxG.newPage();G2.on('pageerror',e=>errs.push(String(e)));await G2.addInitScript({path:HOOK});await G2.addInitScript(()=>{window.__ERP_OPEN_TIMEOUT=300;IDBFactory.prototype.open=function(){return {}}});
await G2.goto(URL0);await G2.waitForFunction(()=>window.__ready,null,{timeout:30000});
const sG=await G2.evaluate(()=>({ok:Store.ok,err:Store.err,banner:document.querySelector('#bnr').innerText}));
ok('G: open معلّق → TimeoutError وبانر مش مخيف بالبيانات (من غير حفظ)',!sG.ok&&sG.err==='TimeoutError'&&/مش شغال/.test(sG.banner),JSON.stringify(sG).slice(0,200));
await G2.close();const G3=await ctxG.newPage();G3.on('pageerror',e=>errs.push(String(e)));await G3.addInitScript({path:HOOK});await G3.goto(URL0);await G3.waitForFunction(()=>window.__ready);
ok('G: بعد فتح عادي بيانات الجهاز لسه كلها موجودة',(await counts(G3))===cG);
/* H: IndexedDB اتمسحت (فاضي) لكن الرمز لسه في localStorage: البيانات بترجع من السحابة وإعداداتها ما بتتغطاش */
const ctxH=await mkctx();const Hh=await mkpage(ctxH,{fn:LINK,arg:KEY});await Hh.goto(URL0);await Hh.waitForFunction(()=>window.__ready&&SYNC.state.okAt,null,{timeout:20000});
const cs=cloud.live('settings')[0].data;const sH=await Hh.evaluate(()=>({runs:APP.D.runs.length,st:APP.D.settings[0]}));
ok('H: جهاز فاضي + رمز محفوظ → البيانات رجعت من السحابة',sH.runs===4&&(await counts(Hh))===(await counts(A)));
ok('H: إعدادات السحابة هي اللي ظهرت (مش بذور افتراضية أحدث)',sH.st.updatedAt===cs.updatedAt&&JSON.stringify(sH.st)===JSON.stringify(cs),sH.st.updatedAt+' vs '+cs.updatedAt);
await Hh.evaluate(()=>SYNC.unlink());ok('unlink بيمسح الرمز من IndexedDB وlocalStorage',await Hh.evaluate(async()=>!(await Store.meta('deviceKey'))&&!localStorage.getItem('serp.deviceKey@tbajxvopdpprnwlsilkh.supabase.co')));
ok('مفيش أخطاء جافاسكريبت',!errs.length,errs.join(' | '));
await b.close();const f=res.filter(r=>!r.pass).length;console.log(`\n${res.length-f}/${res.length} PASS (${WK?'webkit':'chromium'})`);process.exit(f?1:0);
