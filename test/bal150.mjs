// v1.5.0: رصيد فرزة افتتاحي لكل ثلاجة + أرصدة المستلزمات + 3 تقارير جديدة — بروفايل مؤقت، من غير سحابة. ENGINE=webkit|chromium
import { chromium, webkit, devices } from '/usr/local/lib/pnpm/5/.pnpm/playwright@1.63.0-alpha-2026-08-31/node_modules/playwright/index.mjs';
import fs from 'fs';
const WK=(process.env.ENGINE||'webkit')==='webkit',ROOT=process.env.ROOT||new URL('..',import.meta.url).pathname.replace(/\/$/,''),HOOK=ROOT+'/test/dlghook.js',SC=ROOT+'/test/scenario100.json';
const res=[];const ok=(n,c,i='')=>{res.push({n,pass:!!c});console.log((c?'PASS ':'FAIL ')+n+(i?' — '+String(i).slice(0,400):''))};
const MT={html:'text/html; charset=utf-8',js:'text/javascript',json:'application/json',webmanifest:'application/manifest+json',png:'image/png',jpg:'image/jpeg',css:'text/css'};
const b=WK?await webkit.launch():await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const ctx=await b.newContext(WK?{...devices['iPhone 13'],locale:'ar-EG',timezoneId:'Africa/Cairo'}:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ar-EG',timezoneId:'Africa/Cairo',serviceWorkers:'block'});
await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.protocol==='blob:'||u.protocol==='data:')return r.continue();if(u.hostname!=='erp.test')return r.abort();const f=ROOT+(u.pathname==='/'?'/index.html':u.pathname);if(fs.existsSync(f))return r.fulfill({status:200,body:fs.readFileSync(f),contentType:MT[f.split('.').pop()]||'application/octet-stream'});return r.fulfill({status:404,body:''})});
const errs=[];const p=await ctx.newPage();p.on('pageerror',e=>errs.push(String(e)));await p.addInitScript({path:HOOK});
await p.goto('http://erp.test/');await p.waitForFunction(()=>window.__ready);await p.evaluate(()=>location.hash='#/backup');await p.setInputFiles('#restoreFile',SC);await p.waitForFunction(()=>APP.D.runs.length>=4,null,{timeout:20000});await p.waitForTimeout(500);
const open=async(k,id)=>{await p.evaluate(([k,id])=>{const b=document.createElement('button');b.dataset.act=id?'edit':'new';b.dataset.k=k;if(id)b.dataset.id=id;document.body.appendChild(b);b.click();b.remove()},[k,id]);await p.waitForSelector('#sheet:not([hidden])')};
const strip=()=>p.evaluate(()=>JSON.stringify(APP.C,(k,v)=>k==='rec'?undefined:v));
const before=await strip();const cartonsBefore=await p.evaluate(()=>APP.D.runs.map(r=>APP.C.R[r.id].stockFin).reduce((a,x)=>a+x,0));
const facs=await p.evaluate(()=>APP.D.factories.map(f=>({id:f.id,name:f.name})));
const fj=facs.find(f=>f.name==='الفجر'),bn=facs.find(f=>f.name==='بوناتيرا'),hs=facs.find(f=>f.name==='الحسن');
/* فرزة افتتاحية من النموذج: بوناتيرا درجة أولى 161 + تانية 178 */
await open('factory',bn.id);
ok('نموذج المصنع فيه قسم رصيد الفرزة الافتتاحي',/رصيد الفرزة الافتتاحي/.test(await p.$eval('#sheet',e=>e.innerText)));
await p.click('#sheet [data-ladd="farzOpen"]');await p.waitForTimeout(100);
await p.fill('#sheet [data-p="farzOpen.0.date"]','01/07/2026');await p.selectOption('#sheet select[data-p="farzOpen.0.grade"]','1');await p.fill('#sheet [data-p="farzOpen.0.sacks"]','161');
await p.click('#sheet [data-ladd="farzOpen"]');await p.waitForTimeout(100);
await p.fill('#sheet [data-p="farzOpen.1.date"]','01/07/2026');await p.selectOption('#sheet select[data-p="farzOpen.1.grade"]','2');await p.fill('#sheet [data-p="farzOpen.1.sacks"]','178');
ok('وزن الجوال الافتراضي 25',await p.$eval('#sheet [data-p="farzOpen.0.sackKg"]',e=>e.value)==='25');
/* تكرار نفس الدرجة والتاريخ ممنوع */
await p.click('#sheet [data-ladd="farzOpen"]');await p.waitForTimeout(100);await p.fill('#sheet [data-p="farzOpen.2.date"]','01/07/2026');await p.fill('#sheet [data-p="farzOpen.2.sacks"]','5');
await p.click('#sheet .actions [data-act="fsave"]');await p.waitForTimeout(200);
ok('تكرار نفس الدرجة والتاريخ بيترفض',/متكرر/.test(await p.$eval('#ferr',e=>e.innerText).catch(()=>'')));
await p.click('#sheet [data-ldel="farzOpen.2"]');await p.waitForTimeout(100);
await p.click('#sheet .actions [data-act="fsave"]');await p.waitForFunction(()=>document.querySelector('#sheet').hidden);
const bnRec=await p.evaluate(id=>JSON.parse(JSON.stringify(APP.get('factories',id))),bn.id);
ok('الرصيد اتحفظ بشكل farzOpen',bnRec.farzOpen&&bnRec.farzOpen.length===2&&bnRec.farzOpen[0].date==='2026-07-01'&&bnRec.farzOpen[0].sacks===161&&bnRec.farzOpen[0].sackKg===25&&bnRec.farzOpen[1].grade==='2',JSON.stringify(bnRec.farzOpen));
/* الفجر 28 + 12 عن طريق API بنفس الشكل */
await p.evaluate(async id=>{const f=JSON.parse(JSON.stringify(APP.get('factories',id)));f.farzOpen=[{date:'2026-07-01',grade:'1',sacks:28,sackKg:25},{date:'2026-07-01',grade:'2',sacks:12,sackKg:25}];await APP.upsert('factories',f,true)},fj.id);
const after=await strip();
ok('compute مطابق بالظبط بعد إضافة رصيد الفرزة (core.js ما اتغيرش)',before===after);
/* مستلزمات: أرصدة افتتاحية في الحسن */
const sup0=await p.evaluate(hid=>({ctn:APP.C.SUP.itm1.loc[hid]||0,lz:APP.C.SUP.itm4.loc[hid]||0,str:APP.C.SUP.itm5.loc[hid]||0,cor:APP.C.SUP.itm7.loc[hid]||0}),hs.id);
await p.evaluate(async hid=>{const mk=(id,q,c)=>{const it=JSON.parse(JSON.stringify(APP.get('items',id)));it.openStock=[{locId:hid,qty:q,cost:c,date:'2026-07-01'}];return APP.upsert('items',it,true)};
  await mk('itm1',32385,'');await mk('itm4',1365,'');await mk('itm5',34,'');await mk('itm7',1747,20)},hs.id);
const sup=await p.evaluate(hid=>({ctn:APP.C.SUP.itm1.loc[hid]||0,lz:APP.C.SUP.itm4.loc[hid]||0,str:APP.C.SUP.itm5.loc[hid]||0,cor:APP.C.SUP.itm7.loc[hid]||0}),hs.id);
ok('أرصدة المستلزمات اتضافت لرصيد الحسن في compute (فرق عن قبل الإضافة)',sup.ctn-sup0.ctn===32385&&sup.lz-sup0.lz===1365&&sup.str-sup0.str===34&&sup.cor-sup0.cor===1747,JSON.stringify([sup0,sup]));
/* المخزون: جدول الفرزة الافتتاحية */
await p.evaluate(()=>{location.hash='#/stock'});await p.waitForTimeout(300);
const st=await p.$eval('#main',e=>e.innerText);
ok('شاشة المخزون: رصيد الفرزة الافتتاحي لبوناتيرا والفجر وإجمالي 9,475',/رصيد الفرزة الافتتاحي/.test(st)&&/بوناتيرا/.test(st)&&/الفجر/.test(st)&&/9,475/.test(st),st.replace(/\s+/g,' ').slice(0,300));
/* التقارير */
const doc=async(k,o)=>p.evaluate(([k,o])=>{const d=RPT.BUILD[k](o||{});return d?{title:d.title,meta:d.meta,html:JSON.stringify(d.blocks)}:null},[k,o]);
const txt=h=>h.replace(/<[^>]*>/g,' ').replace(/\\u003c/g,'<').replace(/\s+/g,' ');
const pb=await doc('prodBal',{asof:'2026-07-01'});
ok('تقرير الإنتاج والفرزة بتاريخ 01/07/2026: فرزة 9,475 كجم و4,025/4,450/700/300',pb&&/9,475/.test(pb.html)&&/4,025/.test(pb.html)&&/4,450/.test(pb.html)&&/700/.test(pb.html)&&/300/.test(pb.html)&&/01\/07\/2026/.test(pb.meta),pb&&txt(pb.html).slice(0,400));
ok('الفرزة بالجوالات: 161 و178 و28 و12 والإجمالي 379 جوال',pb&&/161/.test(pb.html)&&/178/.test(pb.html)&&/379/.test(pb.html));
const pb0=await doc('prodBal',{asof:'2026-06-30'});
ok('قبل تاريخ الرصيد (30/06/2026) من غير الفرزة المرحلة',!pb0||!/4,025/.test(pb0.html));
const sb=await doc('supBal',{asof:'2026-07-01'});
ok('تقرير المستلزمات بتاريخ 01/07/2026: كرتون 32,385 ولصق 1,365 وزوايا 1,747 واستريتش 34 في الحسن',sb&&/32,385/.test(sb.html)&&/1,365/.test(sb.html)&&/1,747/.test(sb.html)&&/الحسن/.test(sb.html),sb&&txt(sb.html).slice(0,500));
ok('تحذير أصناف من غير سعر (الكرتون واللزق والاستريتش)',sb&&/من غير سعر تكلفة/.test(sb.html));
const sb0=await doc('supBal',{asof:'2026-06-30'});
ok('قبل 01/07/2026 مفيش رصيد مستلزمات للحسن في التقرير',!sb0||!/32,385/.test(sb0.html));
const yp=await doc('yieldPct',{id:'all'});
ok('تقرير النسب لكل التشغيلات: عنوان وإجمالي وعمودين %',yp&&/الإجمالي/.test(yp.html)&&/هالك %/.test(yp.html)&&/فرزة %/.test(yp.html)&&/صادر %/.test(yp.html),yp&&txt(yp.html).slice(0,300));
const rid=await p.evaluate(()=>APP.D.runs[0].id);
const one=await p.evaluate(id=>{const d=RPT.BUILD.yieldPct({id});const x=APP.C.R[id];return {title:d.title,html:JSON.stringify(d.blocks),x:{raw:x.rawKg,fin:x.fin,farz:x.farz,waste:x.waste}}},rid);
const pcs=(a,t)=>(a/t*100).toFixed(1)+'%';
ok('تقرير تشغيلة واحدة: النسب = صادر/فرزة/هالك ÷ الخام',one.title.includes('تشغيلة #')&&one.html.includes(pcs(one.x.fin,one.x.raw))&&one.html.includes(pcs(one.x.farz,one.x.raw))&&one.html.includes(pcs(one.x.waste,one.x.raw)),pcs(one.x.fin,one.x.raw)+' '+pcs(one.x.farz,one.x.raw)+' '+pcs(one.x.waste,one.x.raw));
ok('مفيش «محمد إدريس» في أي تقرير',![pb,sb,yp].some(d=>d&&/إدريس/.test(d.html)));
/* PDF فعلي من الواجهة */
await p.evaluate(()=>{location.hash='#/reports'});await p.waitForTimeout(300);
ok('شاشة التقارير فيها الأزرار الثلاثة وخانة التاريخ',await p.$('[data-k="supBal"]').then(x=>!!x)&&await p.$('[data-k="prodBal"]').then(x=>!!x)&&await p.$('[data-k="yieldPct"]').then(x=>!!x)&&await p.$('[data-flt="rep.asof"]').then(x=>!!x));
for(const k of ['supBal','prodBal','yieldPct']){await p.evaluate(()=>{window.__repReady=0});await p.click('[data-k="'+k+'"]');await p.waitForFunction(()=>window.__repReady>0,null,{timeout:15000}).catch(()=>{});
  const pages=await p.evaluate(()=>window.__repReady);const t=await p.$eval('#pages',e=>e.innerText);ok('تقرير '+k+' بيتفتح ('+pages+' صفحة) وفيه تاريخ بتوقيت القاهرة',pages>=1&&/بتوقيت القاهرة/.test(t),t.replace(/\s+/g,' ').slice(0,160));
  const hw=await p.evaluate(()=>{const w=document.createElement('div');w.className='rp';w.style.cssText='position:fixed;left:-9999px;top:0';w.innerHTML='<div class="ph"><div>x</div><div class="dt">y</div></div>';document.body.appendChild(w);const r=Math.round(w.querySelector('.ph').getBoundingClientRect().width);w.remove();return r});ok('هيدر PDF بعرضه الكامل (مفيش تصادم مع كلاس صور الكارتة .ph) = '+hw,hw>=600);
  await p.evaluate(()=>RPT.close())}
ok('مفيش أخطاء جافاسكريبت',!errs.length,errs.join(' | '));
await b.close();const f=res.filter(r=>!r.pass).length;console.log(`\n${res.length-f}/${res.length} PASS (${WK?'webkit':'chromium'})`);process.exit(f?1:0);
