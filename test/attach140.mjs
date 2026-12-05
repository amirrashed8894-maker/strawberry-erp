// v1.4.0: صور كارتة الميزان على فاتورة الخام — ضغط، طابور رفع أوفلاين، تخزين خاص (مزيف)، إخفاء بدل مسح، ومش في مستندات العميل. ENGINE=webkit|chromium
import { chromium, webkit, devices } from '/usr/local/lib/pnpm/5/.pnpm/playwright@1.63.0-alpha-2026-08-31/node_modules/playwright/index.mjs';
import fs from 'fs';import {MockCloud} from './mockcloud.mjs';
const WK=(process.env.ENGINE||'webkit')==='webkit',ROOT=process.env.ROOT||new URL('..',import.meta.url).pathname.replace(/\/$/,''),HOOK=ROOT+'/test/dlghook.js',SC=ROOT+'/test/scenario100.json',FX=ROOT+'/test/fixtures/';
const KEY='K'+'test'.repeat(5)+'_mock-key-not-real-0123456789';
const res=[];const ok=(n,c,i='')=>{res.push({n,pass:!!c});console.log((c?'PASS ':'FAIL ')+n+(i?' — '+String(i).slice(0,300):''))};
const MT={html:'text/html; charset=utf-8',js:'text/javascript',json:'application/json',webmanifest:'application/manifest+json',png:'image/png',jpg:'image/jpeg',css:'text/css'};
const b=WK?await webkit.launch():await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const cloud=new MockCloud(KEY);const errs=[];
const ctx=await b.newContext(WK?{...devices['iPhone 13'],locale:'ar-EG',timezoneId:'Africa/Cairo'}:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ar-EG',timezoneId:'Africa/Cairo',serviceWorkers:'block'});
await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.protocol==='blob:'||u.protocol==='data:')return r.continue();if(u.hostname!=='erp.test')return r.abort();const f=ROOT+(u.pathname==='/'?'/index.html':u.pathname);if(fs.existsSync(f))return r.fulfill({status:200,body:fs.readFileSync(f),contentType:MT[f.split('.').pop()]||'application/octet-stream'});return r.fulfill({status:404,body:''})});
await cloud.install(ctx);
const p=await ctx.newPage();p.on('pageerror',e=>errs.push(String(e)));await p.addInitScript({path:HOOK});
await p.goto('http://erp.test/#join='+KEY);await p.waitForFunction(()=>window.__ready&&SYNC.state.okAt,null,{timeout:15000});
await p.evaluate(()=>location.hash='#/backup');await p.setInputFiles('#restoreFile',SC);await p.waitForFunction(()=>APP.D.runs.length>=4,null,{timeout:20000});await p.waitForFunction(()=>SYNC.state.pending===0,null,{timeout:20000});
const openNew=async()=>{await p.evaluate(()=>{const b=document.createElement('button');b.dataset.act='new';b.dataset.k='purchase';document.body.appendChild(b);b.click();b.remove()});await p.waitForSelector('#sheet:not([hidden]) [data-p="net"]')};
const fillSave=async(net)=>{const v=await p.$$eval('#sheet select[data-p="supplierId"] option',o=>o.map(x=>x.value).filter(x=>x&&x!=='__new'));await p.selectOption('#sheet select[data-p="supplierId"]',v[0]);await p.fill('#sheet [data-p="net"]',String(net));await p.fill('#sheet [data-p="price"]','40');await p.click('#sheet .actions [data-act="fsave"]')};
const phCount=()=>p.evaluate(()=>document.querySelectorAll('#sheet .phs .ph:not(.arch)').length);
/* 1) إضافة صورتين: كبيرة JPEG + PNG طولي — ضغط */
await openNew();
ok('حقول الكاميرا والمعرض: accept=image/* وcapture على الكاميرا',await p.evaluate(()=>{const c=document.getElementById('phCam'),g=document.getElementById('phPick');return c.accept==='image/*'&&c.getAttribute('capture')==='environment'&&g.accept==='image/*'&&g.multiple&&!g.hasAttribute('capture')}));
const orig=fs.statSync(FX+'ticket_big.jpg').size;
await p.setInputFiles('#phPick',[FX+'ticket_big.jpg',FX+'ticket_portrait.png']);await p.waitForFunction(()=>document.querySelectorAll('#sheet .phs .ph').length===2,null,{timeout:20000});
const ph=await p.evaluate(()=>APP.F.d.photos.map(x=>({id:x.id,w:x.w,h:x.h,bytes:x.bytes,thLen:x.th.length,thOk:/^data:image\/jpeg;base64,/.test(x.th)})));
ok('الضغط: الضلع الأطول ≤ 1600 والنسبة محفوظة (أفقي 3200×2400 → 1600×1200)',ph[0].w===1600&&ph[0].h===1200,JSON.stringify(ph[0]));
ok('الضغط: الصورة الطولي PNG 2400×3200 → 1200×1600',ph[1].w===1200&&ph[1].h===1600,JSON.stringify(ph[1]));
ok('الحجم بعد الضغط أصغر بكتير من الأصل',ph[0].bytes<orig*0.6&&ph[0].bytes>10000,orig+' → '+ph[0].bytes);
ok('صورة مصغرة صغيرة جوه الفاتورة (< 12 ك.ب)',ph.every(x=>x.thOk&&x.thLen<12000),ph.map(x=>x.thLen).join());
ok('الصورتين في طابور الرفع على الجهاز قبل الحفظ',await p.evaluate(async()=>(await ATT.pending())>=1));
await fillSave(900);await p.waitForFunction(()=>document.querySelector('#sheet').hidden);
const rec=await p.evaluate(()=>{const L=APP.D.purchases.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt));return JSON.parse(JSON.stringify(L[0]))});
ok('الفاتورة فيها مرجعين للصور',rec.photos&&rec.photos.length===2&&rec.photos.every(x=>x.id&&x.th),JSON.stringify(rec.photos&&rec.photos.map(x=>x.id)));
await p.evaluate(()=>SYNC.flush(8000));await p.waitForTimeout(300);
ok('الصورتين اترفعوا للسحابة المزيفة (JPEG حقيقي، بالرمز، بمرجع الفاتورة)',cloud.atts.size===2&&[...cloud.atts.values()].every(a=>a.buf[0]===0xff&&a.buf[1]===0xd8)&&cloud.log.filter(l=>l.fn==='attach:put').every(l=>l.authed));
ok('طابور الرفع فاضي بعد التأكيد',await p.evaluate(async()=>(await ATT.pending())===0));
ok('المرجع (الفاتورة) اترفع للسحابة بالصور',(cloud.recs.get('purchases:'+rec.id)||{data:{}}).data.photos&&cloud.recs.get('purchases:'+rec.id).data.photos.length===2);
/* 2) فتح الصورة كاملة من الفاتورة (من السحابة) */
await p.evaluate(id=>{const b=document.createElement('button');b.dataset.act='edit';b.dataset.k='purchase';b.dataset.id=id;document.body.appendChild(b);b.click();b.remove()},rec.id);await p.waitForSelector('#sheet:not([hidden]) .phs .ph');
ok('الفاتورة المفتوحة بتعرض الصورتين مصغرتين',await phCount()===2);
await p.click('#sheet .phs .ph:first-child .phb');await p.waitForFunction(()=>{const i=document.getElementById('phvi');return i&&i.src.startsWith('blob:')&&i.naturalWidth>0},null,{timeout:15000}).catch(async()=>{console.log('DBG viewer',await p.evaluate(async()=>{const i=document.getElementById('phvi'),m=document.getElementById('phvm');const r=await fetch(i.src);const bl=await r.blob();const u8=new Uint8Array(await bl.arrayBuffer());let bm='';try{const x=await createImageBitmap(bl);bm=x.width+'x'+x.height}catch(e){bm='ERR '+e}return JSON.stringify({src:i.src.slice(0,30),nw:i.naturalWidth,complete:i.complete,size:bl.size,type:bl.type,head:[u8[0],u8[1],u8[2]],bm,disp:getComputedStyle(i).display,w:i.width,rect:JSON.stringify(i.getBoundingClientRect())})}))});
const nw=await p.evaluate(()=>document.getElementById('phvi').naturalWidth);ok('فتح الصورة كاملة من السحابة (blob محمّل 1600px)',nw===1600,nw);
await p.click('#phv [data-ph="close"]');
/* 3) إخفاء بدل المسح */
const pid=rec.photos[0].id;
await p.click('#sheet .phs .ph:first-child .phx');await p.waitForFunction(()=>document.querySelectorAll('#sheet .phs .ph:not(.arch)').length===1);
await p.click('#sheet .actions [data-act="fsave"]');await p.waitForFunction(()=>document.querySelector('#sheet').hidden);await p.evaluate(()=>SYNC.flush(8000));
const rec2=await p.evaluate(id=>JSON.parse(JSON.stringify(APP.get('purchases',id))),rec.id);
ok('الصورة المخفية لسه في الفاتورة بعلامة arch (مش اتمسحت)',rec2.photos.length===2&&rec2.photos.find(x=>x.id===pid).arch===true&&!!rec2.photos.find(x=>x.id===pid).archAt);
ok('سجل التعديلات بيقول «اتخفى»',(rec2.edits||[]).some(e=>/صور الميزان: اتخفى 1/.test(e.txt)),JSON.stringify((rec2.edits||[]).map(e=>e.txt)));
ok('النسخة القديمة (بالصورتين ظاهرين) محفوظة في سجل الجهاز',await p.evaluate(async id=>(await Store.history('purchases',id)).some(h=>h.v.photos&&h.v.photos.every(x=>!x.arch)),rec.id));
ok('ملف الصورة لسه في الـ bucket (مفيش عملية مسح)',cloud.atts.has(pid)&&!cloud.log.some(l=>/delete/.test(l.fn)));
/* 4) أوفلاين: صورة جديدة + حفظ → طابور → ترفع لما السحابة ترجع */
cloud.down=true;await p.evaluate(id=>{const b=document.createElement('button');b.dataset.act='edit';b.dataset.k='purchase';b.dataset.id=id;document.body.appendChild(b);b.click();b.remove()},rec.id);await p.waitForSelector('#sheet:not([hidden]) .phs');
await p.setInputFiles('#phCam',[FX+'ticket_small.jpg']);await p.waitForFunction(()=>APP.F.d.photos.length===3,null,{timeout:15000});
const small=await p.evaluate(()=>APP.F.d.photos[2]);ok('صورة 1200×900 صغيرة بتفضل على حجمها (ما بتكبرش)',small.w===1200&&small.h===900,JSON.stringify([small.w,small.h]));
await p.click('#sheet .actions [data-act="fsave"]');await p.waitForFunction(()=>document.querySelector('#sheet').hidden);await p.waitForTimeout(800);
ok('أوفلاين: الصورة مستنية على الجهاز والتنبيه واضح',await p.evaluate(async()=>(await ATT.pending())===1&&SYNC.state.pending>=1&&/لسه ما وصلش/.test(document.querySelector('#bnr').innerText)));
const nA=cloud.atts.size;cloud.down=false;await p.evaluate(()=>SYNC.kick(100));await p.waitForFunction(()=>SYNC.state.pending===0,null,{timeout:15000}).catch(()=>{});await p.waitForTimeout(300);
ok('بعد رجوع السحابة الصورة اترفعت (محاولة ثانية) والطابور فاضي',cloud.atts.size===nA+1&&await p.evaluate(async()=>(await ATT.pending())===0));
/* 5) رمز غلط → السيرفر بيرفض ومفيش بيانات بتتسرب */
const r401=await p.evaluate(async()=>{const r=await fetch(ERP_CLOUD.url+'/functions/v1/serp-attach',{method:'POST',headers:{'x-att-op':'get','x-att-id':'x','x-erp-key':'wrong'}});return r.status});ok('رمز غلط → 401',r401===401,r401);
/* 6) مستندات العميل: مفيش صور */
const sup=await p.evaluate(id=>get=APP.get('purchases',id).supplierId,rec.id);
const html=await p.evaluate(async sid=>{RPT.open('stmt',{id:sid});await new Promise(r=>setTimeout(r,1200));return document.querySelector('#pages').innerHTML},sup);
ok('كشف حساب المورد: مفيش صور ولا بيانات صور',html.length>500&&!/data:image\/jpeg|phv|photos|كارتة/.test(html),html.length);
/* 7) حد الصور */
ok('مفيش أخطاء جافاسكريبت',!errs.length,errs.join(' | '));
await b.close();const f=res.filter(r=>!r.pass).length;console.log(`\n${res.length-f}/${res.length} PASS (${WK?'webkit':'chromium'})`);process.exit(f?1:0);
