// v1.4.0: نوع الشراء (خام جاهز / فراولة فريش للتصنيع) والتشغيلة بوزن العربية — بروفايل مؤقت، من غير سحابة. ENGINE=webkit|chromium
import { chromium, webkit, devices } from '/usr/local/lib/pnpm/5/.pnpm/playwright@1.63.0-alpha-2026-08-31/node_modules/playwright/index.mjs';
import fs from 'fs';
const WK=(process.env.ENGINE||'webkit')==='webkit',ROOT=process.env.ROOT||new URL('..',import.meta.url).pathname.replace(/\/$/,''),HOOK=ROOT+'/test/dlghook.js',SC=ROOT+'/test/scenario100.json';
const res=[];const ok=(n,c,i='')=>{res.push({n,pass:!!c});console.log((c?'PASS ':'FAIL ')+n+(i?' — '+String(i).slice(0,300):''))};
const MT={html:'text/html; charset=utf-8',js:'text/javascript',json:'application/json',webmanifest:'application/manifest+json',png:'image/png',jpg:'image/jpeg',css:'text/css'};
const b=WK?await webkit.launch():await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const ctx=await b.newContext(WK?{...devices['iPhone 13'],locale:'ar-EG',timezoneId:'Africa/Cairo'}:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ar-EG',timezoneId:'Africa/Cairo',serviceWorkers:'block'});
await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.protocol==='blob:'||u.protocol==='data:')return r.continue();if(u.hostname!=='erp.test')return r.abort();const f=ROOT+(u.pathname==='/'?'/index.html':u.pathname);if(fs.existsSync(f))return r.fulfill({status:200,body:fs.readFileSync(f),contentType:MT[f.split('.').pop()]||'application/octet-stream'});return r.fulfill({status:404,body:''})});
const errs=[];const p=await ctx.newPage();p.on('pageerror',e=>errs.push(String(e)));await p.addInitScript({path:HOOK});
await p.goto('http://erp.test/');await p.waitForFunction(()=>window.__ready);await p.evaluate(()=>location.hash='#/backup');await p.setInputFiles('#restoreFile',SC);await p.waitForFunction(()=>APP.D.runs.length>=4,null,{timeout:20000});await p.waitForTimeout(500);
const open=async(k,id)=>{await p.evaluate(([k,id])=>{const b=document.createElement('button');b.dataset.act=id?'edit':'new';b.dataset.k=k;if(id)b.dataset.id=id;document.body.appendChild(b);b.click();b.remove()},[k,id]);await p.waitForSelector('#sheet:not([hidden])')};
const sup=async()=>{const v=await p.$$eval('#sheet select[data-p="supplierId"] option',o=>o.map(x=>x.value).filter(x=>x&&x!=='__new'));await p.selectOption('#sheet select[data-p="supplierId"]',v[0])};
const hasField=k=>p.$('#sheet [data-p="'+k+'"]').then(x=>!!x);
/* فاتورة قديمة تتفتح «خام جاهز» وبالشكاير زي ما هي */
const old=await p.evaluate(()=>APP.D.purchases[0].id);const oldRec=await p.evaluate(id=>JSON.stringify(APP.get('purchases',id)),old);
await open('purchase',old);
ok('فاتورة موجودة: «خام جاهز» متعلّم وحقول الشكاير ظاهرة',await p.$eval('#sheet [data-fset="ptype"][data-v=""]',e=>e.classList.contains('on'))&&await hasField('sacks')&&await hasField('sackKg'));
await p.click('#sheet .shb [data-act="fclose"]');
ok('فتح وقفل الفاتورة القديمة ما غيّرش فيها حاجة',await p.evaluate(id=>JSON.stringify(APP.get('purchases',id)),old)===oldRec);
/* فاتورة جديدة فريش */
await open('purchase');await sup();await p.click('#sheet [data-fset="ptype"][data-v="fresh"]');await p.waitForTimeout(100);
ok('فريش: حقول الشكاير اتشالت وبانت رسالة وزن العربية',!(await hasField('sacks'))&&!(await hasField('sackKg'))&&/وزن العربية/.test(await p.$eval('#sheet',e=>e.innerText)));
await p.fill('#sheet [data-p="net"]','4000');await p.fill('#sheet [data-p="disc"]','2');await p.fill('#sheet [data-p="price"]','30');
ok('ملخص الفاتورة: «داخل التصنيع (وزن الميزان)» بدل متوسط الشيكارة',/داخل التصنيع \(وزن الميزان\)/.test(await p.$eval('#fsum',e=>e.innerText)));
await p.click('#sheet .actions [data-act="fsave"]');await p.waitForFunction(()=>document.querySelector('#sheet').hidden);
const fr=await p.evaluate(()=>JSON.parse(JSON.stringify(APP.D.purchases.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0])));
ok('الفاتورة اتحفظت ptype=fresh من غير شكاير',fr.ptype==='fresh'&&fr.sacks==null&&fr.sackKg==null&&fr.net===4000,JSON.stringify(fr).slice(0,200));
const calcFr=await p.evaluate(id=>({net:APP.C.P[id].net,pay:APP.C.P[id].payKg,amt:APP.C.P[id].amount}),fr.id);
ok('الحساب: الصافي 4000 والمحاسب عليه 3920 (خصم الميزان 2% زي الأول) والقيمة 117600',calcFr.net===4000&&calcFr.pay===3920&&Math.abs(calcFr.amt-117600)<1e-6,JSON.stringify(calcFr));
/* فاتورة جاهز جديدة: من غير ptype (نفس شكل الأول) */
await open('purchase');await sup();await p.fill('#sheet [data-p="net"]','1000');await p.fill('#sheet [data-p="price"]','30');await p.fill('#sheet [data-p="sacks"]','40');await p.click('#sheet .actions [data-act="fsave"]');await p.waitForFunction(()=>document.querySelector('#sheet').hidden);
const rd=await p.evaluate(()=>JSON.parse(JSON.stringify(APP.D.purchases.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0])));
ok('فاتورة «خام جاهز» جديدة: من غير حقل ptype والشكاير محفوظة زي الأول',!('ptype' in rd)&&rd.sacks===40&&rd.sackKg===25,JSON.stringify(rd).slice(0,200));
/* تشغيلة بوزن العربية */
await open('run');await p.selectOption('#sheet select[data-p="inputs.0.purchaseId"]',fr.id);await p.waitForTimeout(150);
const kg=await p.$eval('#sheet [data-p="inputs.0.kg"]',e=>e.value);ok('اختيار فاتورة فريش بيملا الكجم بوزن العربية كله (4000)',kg==='4000',kg);
ok('تشغيلة فريش: مفيش «شكاير الفرزة» ولا «وزن شيكارة الفرزة»، والفرزة بالكيلو',!(await hasField('farzSacks'))&&!(await hasField('farzSackKg'))&&await hasField('farzExtraKg')&&/الفرزة \(كجم\)/.test(await p.$eval('#sheet',e=>e.innerText)));
await p.fill('#sheet [data-p="cartons"]','250');await p.fill('#sheet [data-p="farzExtraKg"]','500');
const sm=await p.$eval('#fsum',e=>e.innerText);
ok('ملخص التشغيلة: وزن العربية 4000 · صادر 2500 (62.5%) · فرزة 500 (12.5%) · هالك 1000 (25%)',/خام داخل \(وزن العربية\)[\s\S]*4,?000/.test(sm)&&/62\.5%/.test(sm)&&/12\.5%/.test(sm)&&/25\.0%/.test(sm),sm.replace(/\s+/g,' ').slice(0,260));
await p.click('#sheet .actions [data-act="fsave"]');await p.waitForFunction(()=>document.querySelector('#sheet').hidden||document.querySelector('#ferr').innerText,null,{timeout:8000});
const errTxt=await p.$eval('#ferr',e=>e.innerText).catch(()=>'');
const run=await p.evaluate(fid=>{const r=APP.D.runs.find(x=>(x.inputs||[]).some(i=>i.purchaseId===fid));return r?{id:r.id,x:{raw:APP.C.R[r.id].rawKg,fin:APP.C.R[r.id].fin,farz:APP.C.R[r.id].farz,waste:APP.C.R[r.id].waste,y:[APP.C.R[r.id].yieldFin,APP.C.R[r.id].yieldFarz,APP.C.R[r.id].yieldWaste]}}:null},fr.id);
ok('الحساب: صادر 2500 + فرزة 500 + هالك 1000 من 4000 (62.5/12.5/25%)',run&&run.x.raw===4000&&run.x.fin===2500&&run.x.farz===500&&run.x.waste===1000&&run.x.y.join()==='62.5,12.5,25',JSON.stringify(run)+errTxt);
await p.evaluate(id=>location.hash='#/run/'+id,run.id);await p.waitForTimeout(300);
const rv=await p.$eval('#main',e=>e.innerText);ok('شاشة التشغيلة: وزن العربية + نسب الصادر والفرزة والهالك',/وزن العربية \(خام فريش\)/.test(rv)&&/62\.5%/.test(rv)&&/12\.5% من وزن العربية/.test(rv)&&/25\.0%/.test(rv),rv.replace(/\s+/g,' ').slice(0,260));
/* تشغيلة مختلطة (فريش + جاهز) بتتصرف زي الأول بالشكاير */
const fr2=await p.evaluate(async src=>{const r=JSON.parse(JSON.stringify(src));delete r.id;delete r.createdAt;delete r.edits;r.net=500;r.no=99;return (await APP.upsert('purchases',r,true)).id},fr);
await open('run');await p.selectOption('#sheet select[data-p="inputs.0.purchaseId"]',fr2);await p.waitForTimeout(100);await p.click('#sheet [data-ladd="inputs"]');await p.waitForTimeout(100);
await p.selectOption('#sheet select[data-p="inputs.1.purchaseId"]',rd.id);await p.waitForTimeout(100);
ok('تشغيلة مختلطة: حقول شكاير الفرزة لسه موجودة (سلوك قديم)',await hasField('farzSacks')&&await hasField('farzSackKg'));
await p.click('#sheet .shb [data-act="fclose"]');
/* تشغيلة قديمة: ما فيهاش أي تغيير في الشاشة */
await open('run',await p.evaluate(()=>APP.D.runs[0].id));ok('تشغيلة قديمة: حقول الشكاير زي ما هي',await hasField('farzSacks')&&await hasField('farzSackKg'));await p.click('#sheet .shb [data-act="fclose"]');
ok('مفيش أخطاء جافاسكريبت',!errs.length,errs.join(' | '));
await b.close();const f=res.filter(r=>!r.pass).length;console.log(`\n${res.length-f}/${res.length} PASS (${WK?'webkit':'chromium'})`);process.exit(f?1:0);
