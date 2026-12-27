(function(){
'use strict';
const VER='2.0.0',E=ERP,n=E.n,fm=E.fmt;
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const f0=x=>fm(x,0),f2=x=>fm(x,2),f1=x=>fm(x,1);
const N=x=>'<span class="num">'+x+'</span>';
const today=()=>E.cairoIso();
let D=null,C=null,F=null,UI={buyTab:'raw',accTab:'sup',stockTab:'fin',moreTab:'',flt:{}};
/* v1.5.0: رصيد فرزة افتتاحي لكل ثلاجة (مصنع/مخزن): factories[].farzOpen=[{date,grade:'1'|'2',sacks,sackKg}] — للعرض والتقارير بس، مش داخل compute وما بيتباعش من التشغيلات */
const FGR={'1':'درجة أولى','2':'درجة تانية'};
function farzOpenRows(Dd,asof){const o=[];((Dd||D).factories||[]).forEach(f=>(f.farzOpen||[]).forEach(l=>{const sk=E.n(l.sacks),kg1=E.n(l.sackKg)||25;if(sk>0&&(!asof||!l.date||l.date<=asof))o.push({fac:f,l,grade:l.grade==='2'?'2':'1',sacks:sk,sackKg:kg1,kg:sk*kg1,date:l.date||''})}));return o}
E.PTYPES.agent='مندوب شراء (عمولة)';
const SUPT=['raw','supply','transport','service','agent'],CUST=['export','farz'];
const NUMK=['gross','tare','disc','price','sacks','sackKg','amount','qty','kg','net','cartons','farzSacks','cartonKg','farzSackKg','farzTemp','farzExtraKg','rate','open','refPrice','usdRate','tons','perCtn','openRate','cost','perPal','perCont'];

/* ===== بيانات ===== */
const S=()=>D.settings[0];
const get=(c,id)=>D[c].find(x=>x.id===id);
const name=(c,id)=>{const x=get(c,id);return x?x.name:'—'};
/* ===== v2.0: عمولات شراء المناديب — لكل حاوية تصدير. القيمة بتتسجل جوه الفاتورة وقت عملها، فتغيير القيمة بعد كده بيأثر على الفواتير الجديدة بس */
const DEF_AGENTS=[{id:'ag-shawky',name:'محمد شوقي',amount:10000,on:true},{id:'ag-abdelhakam',name:'محمد عبد الحكم',amount:10000,on:true}];
function agentsRaw(){const s=S();return s&&Array.isArray(s.agents)?s.agents:DEF_AGENTS.map(x=>({partyId:x.id,amount:x.amount,on:x.on}))}
const isAgent=id=>agentsRaw().some(x=>x.partyId===id);
/* حساب المندوب الافتراضي بيتضاف في الذاكرة بس لو مش موجود، وبيترفع مع أول فاتورة أو تعديل عليه */
function ensureAgents(D){if(!D||!D.parties||!D.settings||!D.settings.length)return;DEF_AGENTS.forEach(x=>{if(isAgent(x.id)&&!D.parties.some(p=>p.id===x.id))D.parties.push({id:x.id,type:'agent',name:x.name,openSide:'d',createdAt:E.SEED_T,updatedAt:E.SEED_T})})}
async function uploadAgents(){const L=D.parties.filter(p=>p.updatedAt===E.SEED_T&&isAgent(p.id));if(!L.length)return;const t=new Date().toISOString();L.forEach(p=>{p.updatedAt=t});await Store.putMany(L.map(p=>['parties',p]));if(window.SYNC)SYNC.kick(150)}
const agentSvcs=()=>agentsRaw().filter(x=>x.on!==false&&n(x.amount)>0&&get('parties',x.partyId)).map(x=>({k:'ag:'+x.partyId,agent:true,stage:'load',name:'عمولة شراء — '+name('parties',x.partyId),base:'cont',amount:n(x.amount),partyId:x.partyId}));
const isAgK=k=>k==='comm'||String(k||'').indexOf('ag:')===0;
function recompute(){E.migrate(D);E.ensureSeedItems(D);ensureAgents(D);C=E.compute(D)}
function nextNo(c){return D[c].reduce((a,x)=>Math.max(a,n(x.no)),0)+1}
function normalize(o){if(Array.isArray(o))return o.map(normalize);if(o&&typeof o==='object'){const r={};Object.keys(o).forEach(k=>{if(k[0]==='_')return;let v=o[k];
  if(typeof v==='string'&&NUMK.indexOf(k)>=0){const p=E.parse(v);v=v.trim()===''?'':(isFinite(p)?p:v)}r[k]=(k==='est'||k==='inputs')?JSON.parse(JSON.stringify(v)):normalize(v)});return r}return o}
/* v1.4.0: الحفظ المباشر على السحابة — لو التخزين على الجهاز واقف (no-idb أو الاتصال اتقطع) البرنامج بيشتغل من السحابة ويرفع كل حفظ فورًا؛ ولو مفيش سحابة كمان ما بنسمحش بالحفظ (عشان مفيش حاجة تضيع من غير ما حد يعرف) */
function writeBlock(){if(Store.ok)return '';if(Store.lost)return 'lost';const Y=window.SYNC;if(!Y||!Y.enabled)return 'nolink';if(!Y.state.okAt)return 'nocloud';return ''}
const WB_MSG={lost:'التخزين على الجهاز اتقطع. اقفل البرنامج خالص وافتحه تاني — اللي اتحفظ قبل كده سليم. مفيش حاجة اتكتبت دلوقتي.',nolink:'التخزين على الجهاز مش شغال والجهاز مش مربوط بالسحابة — اللي هتكتبه هيضيع، فمش هيتحفظ. اربط الجهاز الأول (المزيد ← الحفظ السحابي).',nocloud:'التخزين على الجهاز مش شغال وبياناتك لسه ما اتحملتش من السحابة — مش هنسمح بالحفظ عشان ما نكتبش فوق بياناتك. افتح نت واضغط «حمّل من السحابة».'};
function saveMsg(fr,what){const w=what||'اتحفظ';if(!window.SYNC||fr.state==='nolink')return Store.ok?w+' على الجهاز — مش مربوط بالسحابة':w+' — بس مش مربوط بالسحابة!';
  if(fr.state==='sent')return w+' ✓ ووصل السحابة';if(fr.state==='offline')return w+' على الجهاز — مفيش نت، هيترفع لوحده'+(Store.ok?'':' (ما تقفلش البرنامج!)');
  return w+' على الجهاز — لسه ما وصلش السحابة'+(fr.error?' ('+fr.error+')':'')+(Store.ok?'':' (ما تقفلش البرنامج!)')}
async function afterSave(what){const fr=window.SYNC?await SYNC.flush(4500):{state:'nolink'};toast(saveMsg(fr,what));paintBanner();if(!Store.ok&&fr.state!=='sent'&&fr.state!=='nolink')say('التعديل لسه على الذاكرة بس ومش على السحابة. سيب البرنامج مفتوح لحد ما الشريحة فوق تبقى «متزامن».')}
/* ===== سجل التعديلات: كل تعديل على فاتورة/دفعة/كمية بيتسجل «معدل يوم/شهر/سنة ساعة — قديم ← جديد» (داخلي بس، مش بيظهر في أي حاجة للعميل) ===== */
const LOGC=['purchases','transports','payments','supplyIn','transfers','runs','sales','parties','items'];
const FL={date:'التاريخ',no:'الرقم',supplierId:'المورد',transporterId:'مورد النقل',customerId:'العميل',partyId:'الحساب',varietyId:'الصنف',factoryId:'المصنع',locId:'المخزن',fromId:'من مخزن',toId:'إلى مخزن',plate:'العربية',ticketNo:'تذكرة الميزان',
  net:'الصافي',gross:'القائم',tare:'الفارغ',disc:'خصم الميزان',price:'السعر',sacks:'الشكاير',sackKg:'وزن الشيكارة',lotNo:'اللوت',amount:'المبلغ',method:'طريقة الدفع',cur:'العملة',rate:'سعر الدولار',dir:'النوع',ref:'المرجع',invNo:'رقم الفاتورة',perCtn:'الكمية لكل كرتونة',open:'رصيد أول المدة',openSide:'اتجاه الرصيد',openDate:'تاريخ الرصيد الافتتاحي',openCur:'عملة الرصيد الافتتاحي',openRate:'سعر دولار الرصيد',cost:'تكلفة الوحدة',unit:'الوحدة',refPrice:'السعر المرجعي',phone:'التليفون',address:'العنوان',type:'نوع الحساب',nameEn:'الاسم بالإنجليزي',cr:'سجل تجاري',tax:'بطاقة ضريبية',autoSup:'صرف تلقائي',ovr:'تعديل يدوي',cont:'رقم الحاوية',bl:'رقم البوليصة',tons:'الطن',
  cartons:'الكراتين',cartonKg:'وزن الكرتونة',farzSacks:'شكاير الفرزة',farzSackKg:'وزن شيكارة الفرزة',farzExtraKg:'فرزة سايبة',farzTemp:'سعر الفرزة المؤقت',kind:'نوع البيع',purchaseIds:'الفواتير',runId:'التشغيلة',notes:'الملاحظات',
  yieldBySupplier:'الإنتاج لكل مورد',alloc:'التوزيع على التشغيلات',autoAlloc:'توزيع تلقائي',est:'التقدير',qty:'الكمية',kg:'الكجم',itemId:'الصنف',purchaseId:'الفاتورة',name:'البند'};
FL.dueDate='ميعاد التحصيل';FL.grade='الدرجة';FL.ptype='نوع الشراء';FL.photos='صور الميزان';
const AL={farzOpen:'رصيد فرزة',openStock:'رصيد افتتاحي',lines:'سطر',inputs:'خام',supplies:'مستلزم',costs:'تكلفة',expenses:'مصروف'};
const VV={ptype:{fresh:'فراولة فريش للتصنيع','':'خام جاهز'},method:{transfer:'تحويل',cash:'كاش'},cur:{EGP:'جنيه',USD:'دولار'},dir:{in:'تحصيل',out:'دفعة'},kind:{export:'تصدير',farz:'فرزة'},openSide:{d:'عليه',c:'له'},openCur:{EGP:'جنيه',USD:'دولار'}};
function evShow(k,v){if(v==null||v==='')return '—';if(VV[k])return VV[k][v]||v;if(k==='date'||k==='openDate'||k==='dueDate')return E.dmy(v);
  if(['supplierId','transporterId','customerId','partyId'].indexOf(k)>=0)return name('parties',v);if(['factoryId','locId','fromId','toId'].indexOf(k)>=0)return name('factories',v);if(k==='varietyId')return name('varieties',v);if(k==='itemId')return name('items',v);
  if(k==='alloc')return (v||[]).map(a=>'#'+((get('runs',a.runId)||{}).no||'?')+' '+fm(n(a.kg),0)).join(' + ')||'—';
  if(k==='purchaseId'){const x=get('purchases',v);return x?'#'+x.no:'—'}if(k==='runId'){const x=get('runs',v);return x?'#'+x.no:'—'}if(k==='purchaseIds')return (v||[]).map(id=>'#'+((get('purchases',id)||{}).no||'?')).join('+')||'—';
  if(typeof v==='boolean')return v?'أيوه':'لأ';if(typeof v==='string'&&NUMK.indexOf(k)>=0&&isFinite(E.parse(v)))v=E.parse(v);if(typeof v==='number')return fm(v,v%1?2:0);return String(v)}
const same=(a,b)=>{a=a==null?'':a;b=b==null?'':b;if(typeof a!=='object'&&typeof b!=='object')return String(a)===String(b);return JSON.stringify(a)===JSON.stringify(b)};
function diffRec(o,r){const ch=[],skip={id:1,createdAt:1,updatedAt:1,edits:1,deletedAt:1,mode:1,estNeeds:1};
  const keys=[...new Set(Object.keys(o).concat(Object.keys(r)))].filter(k=>!skip[k]&&k[0]!=='_');
  keys.forEach(k=>{const a=o[k],b=r[k];if(same(a,b))return;
    if(AL[k]){const A=a||[],B=b||[];for(let i=0;i<Math.max(A.length,B.length);i++){const x=A[i],y=B[i];if(!x){ch.push(AL[k]+' '+(i+1)+' اتضاف');continue}if(!y){ch.push(AL[k]+' '+(i+1)+' اتشال');continue}
      [...new Set(Object.keys(x).concat(Object.keys(y)))].forEach(f=>{if(same(x[f],y[f]))return;if(f==='trk'){trkDiff(x.trk||{},y.trk||{},'حاوية '+(y.cont||i+1),ch);return}if(f==='ld'){ldDiff(x.ld||{},y.ld||{},AL[k]+' '+(i+1)+' تحميل',ch);return}ch.push(AL[k]+' '+(i+1)+' '+(FL[f]||f)+' '+evShow(f,x[f])+' ← '+evShow(f,y[f]))})}return}
    if(k==='photos'){const A=a||[],B=b||[],by=(L,id)=>L.find(y=>y.id===id)||{};const ad=B.filter(x=>!by(A,x.id).id).length,ar=B.filter(x=>x.arch&&by(A,x.id).id&&!by(A,x.id).arch).length,un=B.filter(x=>!x.arch&&by(A,x.id).arch).length;
      if(ad)ch.push('صور الميزان: اتضاف '+ad);if(ar)ch.push('صور الميزان: اتخفى '+ar);if(un)ch.push('صور الميزان: اتظهر '+un);return}
    if(k==='est'){ch.push('التقدير اتعدل');return}if(k==='notes'){ch.push('الملاحظات اتعدلت');return}
    ch.push((FL[k]||k)+' '+evShow(k,a)+' ← '+evShow(k,b))});
  return ch}
function trkDiff(a,b,pre,ch){Object.keys(TRK_F).forEach(k=>{if(same(a[k],b[k]))return;const sh=v=>!v?'—':k==='st'?(STG[v]||v):TRK_F[k][1]==='d'?E.dmy(v):v;ch.push(pre+' '+TRK_F[k][0]+' '+sh(a[k])+' ← '+sh(b[k]))})}
function ldDiff(a,b,pre,ch){if(!same(a.locId,b.locId))ch.push(pre+' المخزن '+evShow('locId',a.locId)+' ← '+evShow('locId',b.locId));
  const nm=(x,t)=>t==='sup'?name('items',x.itemId):x.name;['sup','svc'].forEach(t=>{const A=a[t]||[],B=b[t]||[],key=x=>x.k||x.itemId||x.name,f=t==='sup'?'qty':'amount';
    B.forEach(y=>{const x=A.find(z=>key(z)===key(y));if(!x)ch.push(pre+' '+nm(y,t)+' اتضاف ('+evShow(f,y[f])+')');else if(!same(x[f],y[f]))ch.push(pre+' '+nm(y,t)+' '+evShow(f,x[f])+' ← '+evShow(f,y[f]));else if(t==='svc'&&!same(x.partyId,y.partyId))ch.push(pre+' '+nm(y,t)+' الحساب '+evShow('partyId',x.partyId)+' ← '+evShow('partyId',y.partyId))});
    A.forEach(x=>{if(!B.some(z=>key(z)===key(x)))ch.push(pre+' '+nm(x,t)+' اتشال')})})}
function editTxt(e){const d=new Date(e.at);return 'معدل '+E.dmy(E.cairoIso(d))+' '+E.cairoTime(d)+(e.txt?' — '+e.txt:'')}
function editNotes(rec,max){const L=(rec&&rec.edits)||[];return (max?L.slice(-max):L).map(editTxt)}
/* ملاحظات سطر في كشف مورد: الفاتورة/النقلة/الدفعة نفسها كاملة، أما بند تكلفة في تشغيلة أو مصروف على بيع فبس التغييرات اللي تخص البند ده (مايبانش بيانات موردين أو عملاء تانيين) */
function stmtNotes(e,max){const r=refRec(e);if(!r||!r.edits)return [];let L=r.edits;
  if(e.kind==='open'){const K=['رصيد أول المدة','اتجاه الرصيد','تاريخ الرصيد','عملة الرصيد','سعر دولار الرصيد'];L=L.map(x=>({at:x.at,txt:(x.ch||[]).filter(c=>K.some(k=>c.indexOf(k)===0)).join('، ')})).filter(x=>x.txt)}
  if(e.kind==='loadSvc'&&String(e.desc||'').indexOf('عمولة شراء')===0){const nm=String(e.desc).split(' — حاوية')[0];L=L.map(x=>({at:x.at,txt:(x.ch||[]).filter(c=>c.indexOf(nm)>=0||c.indexOf('التاريخ ')===0).join('، ')})).filter(x=>x.txt)}
  else if(e.kind==='loadSvc'){L=L.map(x=>({at:x.at,txt:(x.ch||[]).filter(c=>c.indexOf(' تحميل')>=0||c.indexOf('التاريخ ')===0).join('، ')})).filter(x=>x.txt)}
  if(e.kind==='runCost'||e.kind==='saleExp'){const pre=e.kind==='runCost'?'تكلفة ':'مصروف ';L=L.map(x=>({at:x.at,txt:(x.ch||[]).filter(c=>c.indexOf(pre)===0||c.indexOf('التاريخ ')===0).join('، ')})).filter(x=>x.txt)}
  return (max?L.slice(-max):L).map(editTxt)}
function enote(rec,max){const L=editNotes(rec,max);return L.length?'<div class="enote">'+L.map(esc).join('<br>')+'</div>':''}
async function upsert(c,rec,quiet,note){const wb=writeBlock();if(wb){if(!quiet)toast(WB_MSG[wb]);return null}const t=new Date().toISOString();rec=normalize(rec);if(!rec.id)rec.id=E.uid();
  if(LOGC.indexOf(c)>=0){const old=get(c,rec.id);if(old){rec.edits=(old.edits||[]).slice();const ch=diffRec(old,rec);if(ch.length&&note)ch.unshift(note);if(ch.length)rec.edits.push({at:t,ch,txt:ch.slice(0,8).join('، ')+(ch.length>8?' …(+'+(ch.length-8)+')':'')});if(!rec.edits.length)delete rec.edits}}if(!rec.createdAt)rec.createdAt=t;rec.updatedAt=t;
  const i=D[c].findIndex(x=>x.id===rec.id);if(i>=0)D[c][i]=rec;else D[c].push(rec);
  const s=S();const list=[[c,rec]];if(c!=='settings'||!quiet){s.changedSince=true;s.updatedAt=t;if(c!=='settings')list.push(['settings',s])}
  await Store.putMany(list);recompute();if(!quiet)render();if(window.SYNC)SYNC.kick(150);return rec}
async function remove(c,id){const wb=writeBlock();if(wb){await say(WB_MSG[wb]);return}const rec=get(c,id);ARC=null;D[c]=D[c].filter(x=>x.id!==id);if(rec)await Store.del(c,rec);const s=S();s.changedSince=true;s.updatedAt=new Date().toISOString();await Store.put('settings',s);recompute();render();if(window.SYNC)SYNC.kick()}
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2600)}

/* ===== تنسيق ===== */
function partyLabel(p){return p?(p.name+(p.nameEn?' ('+p.nameEn+')':'')):'—'}
function balTxt(b,isCust){if(Math.abs(b)<0.005)return '<span class="num">0.00</span>';return '<span class="num">'+f2(Math.abs(b))+'</span> <small>'+(b>0?'عليه':'له')+'</small>'}
function purchLabel(p){const x=C.P[p.id]||{};return '#'+p.no+' — '+name('parties',p.supplierId)+' — '+E.dmy(p.date)+(p.ptype==='fresh'?' — فريش':'')+' — صافي '+f0(x.net||0)+' كجم'}
function runLabel(r){return '#'+r.no+' — '+E.dmy(r.date)+' — '+name('factories',r.factoryId)+' — '+name('varieties',r.varietyId)}
function opt(list,val,ph){return (ph!=null?'<option value="">'+esc(ph)+'</option>':'')+list.map(o=>'<option value="'+esc(o[0])+'"'+(String(o[0])===String(val==null?'':val)?' selected':'')+'>'+esc(o[1])+'</option>').join('')}
const parties=types=>D.parties.filter(p=>types.indexOf(p.type)>=0).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
const facOpts=()=>D.factories.map(f=>[f.id,f.name]),varOpts=()=>D.varieties.map(v=>[v.id,v.name]),itemOpts=()=>D.items.map(i=>[i.id,i.name+' ('+i.unit+')'])

/* ===== الواجهة الرئيسية ===== */
const IC={home:'M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z',buy:'M3 6h11v10H3zM14 9.500h4l3 3V16h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17.500 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',runs:'M3 20V10l6 4v-4l6 4V5h6v15zM7 17h2M12 17h2M17 17h1',sales:'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7',acc:'M4 7h16v12H4zM4 7l11-3v3M15 13h5',track:'M3 15h18l-2.500 5h-13zM6 15V9h12v6M10 9V5h4v4',comm:'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M17 8v8M14.500 10.500h4M15 13.500h4',stock:'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9',reports:'M5 20V10M11 20V4M17 20v-7M3 20h18',more:'M5 12h.01M12 12h.01M19 12h.01'};
const ico=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+IC[k]+'"/></svg>';
const TABS=[['home','الرئيسية'],['buy','الشراء'],['runs','التشغيل'],['sales','البيع'],['acc','الحسابات'],['more','المزيد']];
/* على الكمبيوتر القايمة الجانبية فيها كل الأقسام؛ على الموبايل ٦ أزرار والباقي جوه «المزيد» */
const SIDE=['home','buy','runs','sales','track','acc','comm','stock','reports','more'],SIDE_L={track:'المتابعة والتحصيل',comm:'العمولات',stock:'المخزون',reports:'التقارير'};
function paintNav(v,tab){const wide={run:'runs',party:'acc',costs:'reports'}[v]||v;const side=SIDE.indexOf(wide)>=0?wide:tab;
  $('#nav').innerHTML=SIDE.map(k=>{const t=TABS.find(x=>x[0]===k),m=!!t;return '<button data-go="#/'+k+'" class="'+(m?'':'dsk ')+(m&&k===tab?'on ':'')+(k===side?'son':'')+'">'+ico(k)+'<span>'+(m?t[1]:SIDE_L[k])+'</span></button>'}).join('')}
/* الخطوة الجاية بعد كل حفظ: خام ← تشغيلة ← فاتورة بيع ← متابعة */
let NEXT=null;function setNext(o){NEXT=o;o.at=Date.now()}
window.addEventListener('hashchange',()=>{if(NEXT&&Date.now()-NEXT.at>1500)NEXT=null});
function nextBar(){return NEXT?'<div class="next"><p>'+esc(NEXT.t)+'</p><div>'+(NEXT.go?'<button class="btn sm pri" data-act="nextGo">'+esc(NEXT.b)+'</button>':'<button class="btn sm pri" data-act="nextGo">'+esc(NEXT.b)+'</button>')+'<button class="btn sm ghost" data-act="nextX">بعدين</button></div></div>':''}
function route(){const h=(location.hash||'#/home').slice(2).split('/');return{v:h[0]||'home',id:h[1]||'',x:h[2]||''}}
function render(){if(!D)return;const r=route();let fn=VIEWS[r.v]||VIEWS.home;{const wb=writeBlock();if((wb==='nolink'||wb==='nocloud'||wb==='lost')&&['cloud','recover','backup'].indexOf(r.v)<0)fn=()=>'<section class="card"><h2>بياناتك مش ظاهرة دلوقتي</h2><p>'+esc(WB_MSG[wb])+'</p><p class="mut">ده مش معناه إن بياناتك اتمسحت — التخزين على الجهاز هو اللي واقف.</p><div class="quick q2">'+(wb==='lost'?'':'<button class="btn pri" data-go="#/cloud">'+(wb==='nolink'?'اربط الجهاز':'الحفظ السحابي')+'</button>')+'<button class="btn" data-go="#/recover">استرجاع من الجهاز</button></div></section>'}let h='';try{h=fn(r)}catch(e){console.error(e);h='<div class="card">حصل خطأ في العرض: '+esc(e.message)+'</div>'}
  $('#main').innerHTML=nextBar()+h;const tab=({comm:'more',track:'more',find:'home',costs:'more',run:'runs',party:'acc',stock:'more',reports:'more',master:'more',settings:'more',backup:'more',cloud:'more',archive:'more',recover:'more'})[r.v]||r.v;
  paintNav(r.v,tab);
  $('#ver').textContent='v'+VER;syncPill();paintBanner()}
/* v1.2.9: تنبيه ثابت فوق: التخزين مش شغال، أو الجهاز مش مربوط (البيانات على الموبايل ده بس) */
function standalone(){try{return !!(navigator.standalone||matchMedia('(display-mode: standalone)').matches)}catch(e){return false}}
function ctxTxt(){return standalone()?'أيقونة البرنامج على الشاشة الرئيسية':'المتصفح'}
function bannerHtml(){if(window.ERP_PREVIEW)return '<div class="bnr"><b>نسخة معاينة ببيانات وهمية</b> — جرّب وغيّر براحتك. مش مربوطة ببيانات البرنامج الأصلي ولا بالسحابة.</div>';const st=window.SYNC&&SYNC.state,linked=!!(st&&st.enabled),er=Store.err?' <small>('+esc(Store.err)+')</small>':'';
  if(!Store.ok){
    if(Store.lost)return '<div class="bnr bad"><b>التخزين على الجهاز اتقطع</b> — اقفل البرنامج خالص (اسحبه لفوق من قايمة التطبيقات) وافتحه تاني. اللي اتحفظ قبل كده سليم.'+er+'</div>';
    if(linked&&st.okAt)return '<div class="bnr"><b>التخزين على الجهاز مش شغال — البرنامج شغال من السحابة مباشرة.</b> كل حفظ بيترفع فورًا'+(st.pending?' · <b>'+st.pending+' تعديل لسه ما وصلش</b> — ما تقفلش البرنامج':'')+'.'+er+'</div>';
    if(linked)return '<div class="bnr bad"><b>التخزين على الجهاز مش شغال وبياناتك لسه ما اتحملتش من السحابة</b> — ما تكتبش حاجة. <button class="btn sm" data-act="syncNow">حمّل من السحابة</button>'+(st.error?' <small>'+esc(st.error)+'</small>':'')+er+'</div>';
    return '<div class="bnr bad"><b>التخزين على الجهاز مش شغال والجهاز مش مربوط بالسحابة</b> — اللي على الشاشة مش بياناتك، ومش هنسمح بالحفظ. اربط الجهاز عشان تفتح بياناتك من السحابة. <button class="btn sm" data-go="#/cloud">اربط الجهاز</button>'+er+'</div>'}
  if(!st||!st.ready)return '';
  if(!st.enabled)return '<div class="bnr"><b>الجهاز مش مربوط بالسحابة</b> — البيانات محفوظة على الموبايل ده بس (فاتح من '+ctxTxt()+'). <button class="btn sm" data-go="#/cloud">اربط الجهاز</button> <button class="btn sm" data-act="backup">نسخة احتياطية</button></div>';
  if(st.pending>0&&(st.error||!st.online))return '<div class="bnr"><b>'+st.pending+' تعديل لسه ما وصلش السحابة</b> ('+(!st.online?'مفيش نت':esc(st.error))+'). محفوظ على الجهاز وهيترفع لوحده.</div>';
  return ''}
function paintBanner(){const el=$('#bnr');if(!el)return;const h=bannerHtml();if(el.__h!==h){el.__h=h;el.innerHTML=h}}

const VIEWS={};
function syncPill(){const el=$('#sync');if(!el||!window.SYNC)return;const s=SYNC.state;let t,c='';
  if(!s.enabled){t='☁ مش مربوط بالسحابة';c='off'}else if(!Store.ok&&!s.okAt){t='☁ بيحمّل من السحابة…';c='warn'}else if(s.syncing){t='☁ بيزامن…'}else if(!s.online){t='☁ أوفلاين'+(s.pending?' · '+s.pending+' مستني':'');c='warn'}
  else if(s.error){t='☁ '+s.error;c='warn'}else if(s.pending){t='☁ '+s.pending+' مستني رفع';c='warn'}else{t='☁ متزامن'+(s.lastSync?' '+E.cairoTime(new Date(s.lastSync)):'');c='ok'}
  el.textContent=t;el.className='syncp '+c}
function farzBox(x,run){if(x.method==='joint'||x.status==='final')return '';
  return '<div class="warnbox"><b>⚠ '+esc(x.farzWarn)+'</b><div>'+esc(x.costLabel)+'.</div><div class="sm">فرزة التشغيلة '+N(f0(x.farz))+' كجم: اتباع منها '+N(f0(x.farzSoldKg))+' كجم'+(x.farzSoldKg>0.005?' بمتوسط صافي '+N(f2(x.farzAvg))+' ج/كجم':'')+'، والباقي '+N(f0(x.farzUnsold))+' كجم '+(x.status==='provisional'?'متسعر مؤقت بـ '+N(f2(x.farzTemp))+' ج/كجم':'مالوش سعر')+'. التكلفة هتبقى نهائية لما الفرزة كلها تتباع.</div>'+
  (run?'<div class="quick q2" style="margin:8px 0 0"><button class="btn sm pri" data-act="farzTemp" data-id="'+run.id+'">'+(x.status==='provisional'?'غيّر السعر المؤقت':'حط سعر مؤقت')+'</button><button class="btn sm" data-act="new" data-k="sale" data-kind="farz">+ بيع فرزة</button></div>':'')+'</div>'}
function kpi(l,v,s){return '<div class="kpi"><span>'+l+'</span><b>'+v+'</b>'+(s?'<em>'+s+'</em>':'')+'</div>'}
function backupDue(){const s=S();const has=D.purchases.length+D.runs.length+D.sales.length+D.payments.length+D.supplyIn.length>0;if(!has||!s.changedSince)return false;if(!s.lastBackup)return true;return (Date.now()-Date.parse(s.lastBackup))>3*864e5}
VIEWS.home=function(){
  let pay=0,rec=0,com=0;D.parties.forEach(p=>{const b=(C.BAL[p.id]||{}).bal||0;if(SUPT.indexOf(p.type)>=0){pay-=b;if(p.type==='agent')com-=b}else rec+=b});
  let stF=0,stZ=0,stV=0;Object.values(C.R).forEach(r=>{stF+=r.stockFin;stZ+=r.stockFarz;stV+=r.stockVal});
  let prof=0,rev=0,nC=0;Object.values(C.SL).forEach(s=>{prof+=s.profit;rev+=s.rev;nC+=s.nCont});
  const raw=D.purchases.reduce((a,p)=>a+Math.max(C.P[p.id].remain,0),0),tk=trackRows(),sea=tk.filter(z=>z.st==='sail').length,yard=tk.filter(z=>!z.st||z.st==='load'||z.st==='port').length,arr=tk.filter(z=>z.st==='arr').length;
  const due=duesRows().filter(z=>z.rest>0.5),late=due.filter(z=>z.late>0);
  const byD=(a,b)=>(b.date||'').localeCompare(a.date||'')||n(b.no)-n(a.no),runs=D.runs.slice().sort(byD).slice(0,4),sales=D.sales.slice().sort(byD).slice(0,4);
  const stp=(go,k,l,v,u)=>'<button class="stp" data-go="'+go+'">'+ico(k)+'<span>'+l+'</span><b class="num">'+v+'</b><em>'+u+'</em></button>';
  let h='';
  if(backupDue()&&!window.ERP_PREVIEW)h+='<div class="notice"><b>خد نسخة احتياطية:</b> '+(S().lastBackup?'آخر نسخة بإيدك '+E.dmy(E.cairoIso(new Date(S().lastBackup))):'لسه ما اتاخدش نسخة')+'. <button class="btn sm" data-act="backup">نسخة الآن</button></div>';
  h+='<div class="pipe">'+stp('#/stock','buy','خام مستني تشغيل',f1(raw/1000),'طن')+stp('#/runs','runs','جاهز في الثلاجات',f1(stF/1000),'طن')+stp('#/track','stock','حاويات قبل الإبحار',f0(yard),'حاوية')+stp('#/track','track','في البحر',f0(sea),'حاوية')+stp('#/track','sales','وصلت ومستنية تسليم',f0(arr),'حاوية')+'</div>';
  h+='<div class="quick q4"><button class="btn pri" data-act="new" data-k="purchase">+ فاتورة خام</button><button class="btn pri" data-act="new" data-k="run">+ تشغيلة</button><button class="btn pri" data-act="new" data-k="sale">+ بيع</button><button class="btn" data-act="new" data-k="payment">+ دفعة / تحصيل</button></div>';
  h+='<section class="card sum"><h2>ملخص الحسابات</h2><div class="kpis k2 k3d">'+kpi('مستحق على العملاء',N(f0(rec))+' ج',late.length?'<span class="red">'+late.length+' فاتورة متأخرة</span>':due.length?due.length+' فاتورة لسه ما اتحصلتش':'')+kpi('مستحق للموردين',N(f0(pay))+' ج','منهم عمولات '+N(f0(com))+' ج')+kpi('صافي الربح',N(f0(prof))+' ج',rev?N(f1(prof/rev*100)+'%')+' من المبيعات':'')+kpi('إجمالي المبيعات',N(f0(rev))+' ج',nC?E.contN(nC):'')+kpi('مخزون إنتاج نهائي',N(fm(stF/1000,3))+' طن',N(f0(stZ))+' كجم فرزة')+kpi('قيمة المخزون بالتكلفة',N(f0(stV))+' ج')+'</div></section>';
  const w=warnList().concat(trackWarn(tk)).concat(late.slice(0,5).map(z=>'فاتورة '+esc(z.inv)+' — '+esc(z.cust)+': متأخرة '+z.late+' يوم، الباقي '+N(f0(z.rest))+' ج · <a href="#/track">افتح</a>'));
  if(w.length)h+='<section class="card"><h2>محتاج مراجعة</h2><ul class="wl">'+w.map(x=>'<li>'+x+'</li>').join('')+'</ul></section>';
  h+='<div class="two"><section class="card"><h2>آخر الفواتير</h2>'+(sales.length?'<div class="list">'+sales.map(s=>{const x=C.SL[s.id];return '<button class="row" data-act="edit" data-k="sale" data-id="'+s.id+'"><div><b>'+(x.invNo?'<span class="num">'+esc(x.invNo)+'</span>':(x.kind==='farz'?'فرزة #':'بيع #')+s.no)+'</b> <span class="mut">'+E.dmy(s.date)+'</span><div class="mut sm">'+esc(name('parties',s.customerId))+(x.cont?' · '+E.contN(x.nCont):'')+'</div></div><div class="amt">'+(x.cur==='USD'?N('$'+f0(x.amount)):N(f0(x.rev))+'<small>ج</small>')+'</div></button>'}).join('')+'</div>':'<div class="empty">لسه مفيش فواتير بيع.</div>')+'</section>';
  h+='<section class="card"><h2>آخر التشغيلات <small>تكلفة الطن الصادر</small></h2>'+(runs.length?'<div class="list">'+runs.map(runRow).join('')+'</div>':'<div class="empty">لسه مفيش تشغيلات. ابدأ بفاتورة خام وبعدين تشغيلة.</div>')+'</section></div>';
  h+='<div class="foot">طريقة الفرزة: <b>'+(C.method==='joint'?'توزيع التكلفة بالوزن':'قيمة الفرزة بتتخصم من التكلفة')+'</b> · <a href="#/settings">تغيير</a></div>';
  return h};
function warnList(){const w=[];
  C.warns.forEach(x=>{const it=name('items',x.item);if(x.type==='load'){const sl=get('sales',x.sale);w.push('تحميل فاتورة '+esc(sl?(sl.invNo||'#'+sl.no):'')+' حاوية '+(x.li+1)+': صرف '+fm(x.need,x.need%1?3:0)+' '+esc(it)+' من '+esc(name('factories',x.loc))+' والرصيد كان '+fm(x.have,x.have%1?3:0))}else if(x.type==='issue'){const r=get('runs',x.run);w.push('تشغيلة #'+(r?r.no:'')+': صرف '+f0(x.need)+' '+esc(it)+' من '+esc(name('factories',x.loc))+' والرصيد كان '+f0(x.have))}else w.push('تحويل: '+esc(it)+' أكتر من الرصيد ('+f0(x.have)+')')});
  C.unlinkedTrans.forEach(t=>w.push('نقل #'+t.no+' مش مربوط بفاتورة خام ولا تشغيلة — مش داخل في التكلفة'));
  Object.values(C.R).forEach(r=>r.errs.forEach(e=>w.push('تشغيلة #'+r.no+': '+esc(e))));
  Object.values(C.R).forEach(r=>{if(r.farzWarn&&r.method!=='joint')w.push('<b>تشغيلة #'+r.no+': '+esc(r.farzWarn)+'</b> — '+esc(r.costLabel)+' · <a href="#/run/'+r.id+'">افتح</a>')});
  Object.values(C.R).forEach(r=>r.supplies.forEach(s=>{if(s.noPrice)w.push('تشغيلة #'+r.no+': '+esc(s.name)+' مالوش سعر (مفيش فاتورة شراء قبل التشغيلة)')}));
  return w}
function runRow(r){const x=C.R[r.id];return '<button class="row" data-go="#/run/'+r.id+'"><div><b>تشغيلة #'+r.no+'</b> <span class="mut">'+E.dmy(r.date)+' · '+esc(name('factories',r.factoryId))+' · '+esc(name('varieties',r.varietyId))+'</span><div class="mut sm">'+N(f0(x.rawKg))+' كجم خام → '+N(f0(x.cartons))+' كرتونة · '+x.rows.length+' مورد</div></div><div class="amt">'+(x.errs.length?'<span class="mut">ناقص</span>':N(f0(x.perTon))+'<small>ج/طن</small>'+(x.status!=='final'?'<div class="tag">مبدئي</div>':''))+'</div></button>'}

/* ----- الشراء ----- */
VIEWS.buy=function(){const t=UI.buyTab;
  let h=seg('buyTab',[['raw','فواتير الخام'],['trans','النقل'],['sup','شراء مستلزمات'],['tf','تحويل مستلزمات']],t);
  if(t==='raw'){h+=addBtn('purchase','+ فاتورة شراء خام');const L=D.purchases.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')||n(b.no)-n(a.no));
    h+=L.length?'<div class="list">'+L.map(p=>{const x=C.P[p.id];return '<button class="row" data-act="edit" data-k="purchase" data-id="'+p.id+'"><div><b>#'+p.no+' '+esc(name('parties',p.supplierId))+'</b> <span class="mut">'+E.dmy(p.date)+'</span><div class="mut sm">صافي '+N(f0(x.net))+' كجم'+(x.d?' · خصم '+N(f2(x.d))+'%':'')+(p.ptype==='fresh'?' · فريش للتصنيع':'')+((p.photos||[]).filter(q=>!q.arch).length?' · 📎'+(p.photos||[]).filter(q=>!q.arch).length:'')+' · '+N(f2(x.price))+' ج/كجم · '+esc(name('factories',p.factoryId))+' · باقي '+N(f0(x.remain))+' كجم</div>'+enote(p,1)+'</div><div class="amt">'+N(f0(x.amount))+'<small>ج</small></div></button>'}).join('')+'</div>':empty('مفيش فواتير خام.')}
  if(t==='trans'){h+=addBtn('transport','+ نقلة');const L=D.transports.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    h+=L.length?'<div class="list">'+L.map(x=>'<button class="row" data-act="edit" data-k="transport" data-id="'+x.id+'"><div><b>#'+x.no+' '+esc(name('parties',x.transporterId))+'</b> <span class="mut">'+E.dmy(x.date)+'</span><div class="mut sm">'+((x.purchaseIds||[]).length?'فواتير: '+(x.purchaseIds||[]).map(id=>'#'+((get('purchases',id)||{}).no||'?')).join('، '):x.runId?'تشغيلة #'+((get('runs',x.runId)||{}).no||'?'):'مش مربوط')+'</div>'+enote(x,1)+'</div><div class="amt">'+N(f0(n(x.amount)))+'<small>ج</small></div></button>').join('')+'</div>':empty('مفيش نقل.')}
  if(t==='sup'){h+=addBtn('supplyIn','+ فاتورة مستلزمات');const L=D.supplyIn.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    h+=L.length?'<div class="list">'+L.map(x=>'<button class="row" data-act="edit" data-k="supplyIn" data-id="'+x.id+'"><div><b>#'+x.no+' '+esc(name('parties',x.supplierId))+'</b> <span class="mut">'+E.dmy(x.date)+'</span><div class="mut sm">'+esc(name('factories',x.locId))+' · '+(x.lines||[]).length+' صنف</div>'+enote(x,1)+'</div><div class="amt">'+N(f0(C.supplyAmt[x.id]||0))+'<small>ج</small></div></button>').join('')+'</div>':empty('مفيش فواتير مستلزمات.')}
  if(t==='tf'){h+=addBtn('transfer','+ تحويل بين المخازن');const L=D.transfers.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    h+=L.length?'<div class="list">'+L.map(x=>'<button class="row" data-act="edit" data-k="transfer" data-id="'+x.id+'"><div><b>#'+x.no+' '+esc(name('factories',x.fromId))+' ← '+esc(name('factories',x.toId))+'</b><div class="mut sm">'+E.dmy(x.date)+' · '+(x.lines||[]).map(l=>esc(name('items',l.itemId))+' '+f0(n(l.qty))).join('، ')+'</div>'+enote(x,1)+'</div></button>').join('')+'</div>':empty('مفيش تحويلات.')}
  return h};
function seg(key,opts,cur){return '<div class="seg">'+opts.map(o=>'<button data-act="ui" data-k="'+key+'" data-v="'+o[0]+'" class="'+(o[0]===cur?'on':'')+'">'+o[1]+'</button>').join('')+'</div>'}
function addBtn(k,t,extra){return '<button class="btn pri wide add" data-act="new" data-k="'+k+'"'+(extra||'')+'>'+t+'</button>'}
function empty(t){return '<div class="empty">'+t+'</div>'}

/* ----- التشغيلات ----- */
VIEWS.runs=function(){const L=D.runs.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')||n(b.no)-n(a.no));
  return addBtn('run','+ تشغيلة جديدة')+(L.length?'<div class="list">'+L.map(runRow).join('')+'</div>':empty('مفيش تشغيلات.'))};
VIEWS.run=function(r){const run=get('runs',r.id);if(!run)return empty('التشغيلة مش موجودة.');const x=C.R[run.id];const FRV=!run.yieldBySupplier&&freshRun(run)&&!n(run.farzSacks);
  let h='<div class="vh"><button class="btn sm ghost" data-go="#/runs">رجوع</button><h2>تشغيلة #'+run.no+'</h2><button class="btn sm" data-act="edit" data-k="run" data-id="'+run.id+'">تعديل</button></div>';
  h+='<div class="mut cen">'+E.dmy(run.date)+' · '+esc(name('factories',run.factoryId))+' · '+esc(name('varieties',run.varietyId))+'</div>'+(run.edits&&run.edits.length?'<div class="cen">'+enote(run,2)+'</div>':'');
  if(x.errs.length)h+='<div class="err"><b>التكلفة مش مكتملة:</b><ul>'+x.errs.map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul></div>';
  h+=farzBox(x,run);
  h+='<section class="card sum"><div class="lbl">تكلفة الطن الصادر — كل الموردين · <b>'+esc(x.status==='final'?'نهائي':'مبدئي')+'</b></div><div class="big"><span class="egp num">'+f0(x.perTon)+'<i>ج</i></span>'+(x.cmp&&x.cmp.usd?'<span class="usd num">$'+f2(x.perTon/x.cmp.usd)+'</span>':'')+'</div>'+
    '<div class="kpis">'+kpi(FRV?'وزن العربية (خام فريش)':'خام داخل',N(f0(x.rawKg))+' كجم')+kpi('إنتاج نهائي',N(f0(x.fin))+' كجم',N(f0(x.cartons))+' كرتونة'+(FRV?' · '+N(f1(x.yieldFin))+'%':''))+kpi('فرزة',N(f0(x.farz))+' كجم',FRV?N(f1(x.yieldFarz))+'% من وزن العربية':N(x.farzSacks%1?fm(x.farzSacks,1):f0(x.farzSacks))+' شيكارة')+kpi('هالك',N(f0(x.waste))+' كجم',N(f1(x.yieldWaste))+'%')+kpi('إجمالي التكلفة',N(f0(x.total))+' ج')+kpi(x.method==='joint'?'نصيب الفرزة':'قيمة الفرزة المخصومة',N(f0(x.farzCost))+' ج',x.method==='joint'?'':(x.status==='final'?'بيع فعلي':x.status==='provisional'?'فعلي + مؤقت':'المباع بس'))+'</div><div class="hint">'+esc(x.costLabel)+'</div></section>';
  h+='<section class="card"><h2>تكلفة الطن لكل مورد</h2><div class="tw"><table class="t"><tr><th>المورد</th><th>خام كجم</th><th>نهائي كجم</th><th>التكلفة</th><th>ج/طن صادر</th></tr>'+
    x.rows.map(s=>'<tr><td>'+esc(s.name)+'</td><td class="v">'+f0(s.kg)+'</td><td class="v">'+f0(s.fin)+'</td><td class="v">'+f0(s.finCost)+'</td><td class="v b">'+f0(s.perTon)+'</td></tr>').join('')+
    '<tr class="tt"><td>الإجمالي</td><td class="v">'+f0(x.rawKg)+'</td><td class="v">'+f0(x.fin)+'</td><td class="v">'+f0(x.finCost)+'</td><td class="v b">'+f0(x.perTon)+'</td></tr></table></div>'+
    '<div class="hint">'+(x.bySup?'الإنتاج متسجل لكل مورد.':'الإنتاج والفرزة متوزعين على الموردين بنسبة الخام (مفيش تسجيل لكل مورد).')+' التكاليف المشتركة ('+f0(x.shared)+' ج) متوزعة بنسبة كيلو الخام.</div></section>';
  if(x.cmp){const c=x.cmp;h+='<section class="card"><h2>المقدر والفعلي <small>ج للطن الصادر</small></h2><div class="kpis">'+kpi('المقدر',N(f0(c.eT)))+kpi('الفعلي',N(f0(c.aT)))+kpi('الفرق',N((c.v>0?'+':'')+f0(c.v)),c.eT?N(f1(c.v/c.eT*100)+'%'):'')+'</div>'+
    '<div class="tw"><table class="t"><tr><th>البند</th><th>مقدر</th><th>فعلي</th><th>الفرق</th></tr>'+c.lines.filter(l=>Math.abs(l.a)>0.005||Math.abs(l.e)>0.005).map(l=>'<tr><td>'+esc(l.name)+'</td><td class="v">'+f0(l.e)+'</td><td class="v">'+f0(l.a)+'</td><td class="v b">'+(l.v>0.5?'+':'')+f0(l.v)+'</td></tr>').join('')+'</table></div>'+
    (x.method==='joint'?'<div class="hint">المقارنة دايمًا بطريقة خصم قيمة الفرزة (نفس نموذج تكلفة المجمدات)، عشان كده الفعلي هنا ممكن يختلف عن تكلفة الطن بطريقة التوزيع بالوزن.</div>':'')+'</section>'}
  h+='<section class="card"><h2>المبيعات من التشغيلة</h2><div class="kpis">'+kpi('مباع نهائي',N(f0(x.soldFin))+' كجم')+kpi('باقي نهائي',N(f0(x.stockFin))+' كجم')+kpi('باقي فرزة',N(f0(x.stockFarz))+' كجم')+kpi('إيراد',N(f0(x.sales.rev))+' ج')+kpi('تكلفة المباع',N(f0(x.sales.cogs+x.sales.exp+x.sales.load))+' ج')+kpi('ربح',N(f0(x.sales.profit))+' ج')+'</div></section>';
  h+='<div class="actions"><button class="btn pri" data-act="report" data-k="run" data-id="'+run.id+'">تقرير التكلفة PDF</button><button class="btn" data-act="report" data-k="cmp" data-id="'+run.id+'">المقدر والفعلي PDF</button></div>';
  return h};

/* ----- المبيعات ----- */
VIEWS.sales=function(){const L=D.sales.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')||n(b.no)-n(a.no));
  let rev=0,pr=0;L.forEach(s=>{rev+=C.SL[s.id].rev;pr+=C.SL[s.id].profit});
  let h='<div class="quick q2"><button class="btn pri" data-act="new" data-k="sale" data-kind="export">+ بيع تصدير</button><button class="btn pri" data-act="new" data-k="sale" data-kind="farz">+ بيع فرزة</button></div>';
  if(L.length)h+='<div class="kpis k2 card">'+kpi('إجمالي المبيعات',N(f0(rev))+' ج')+kpi('صافي الربح',N(f0(pr))+' ج',rev?N(f1(pr/rev*100)+'%'):'')+'</div>';
  h+=L.length?'<div class="list">'+L.map(s=>{const x=C.SL[s.id];return '<button class="row" data-act="edit" data-k="sale" data-id="'+s.id+'"><div><b>#'+s.no+' '+(x.kind==='farz'?'فرزة':'تصدير')+' — '+esc(name('parties',s.customerId))+'</b> <span class="mut">'+E.dmy(s.date)+'</span><div class="mut sm">'+(x.cont?(x.invNo?'<b class="num">'+esc(x.invNo)+'</b> · ':'')+E.contN(x.nCont)+' · '+N(f3(x.tons))+' طن · ':N(f0(x.kg))+' كجم · ')+(x.cur==='USD'?N('$'+f2(x.amount))+' · ':'')+'ربح '+N(f0(x.profit))+' ج ('+N(f1(x.margin))+'%)</div>'+enote(s,1)+'</div><div class="amt">'+N(f0(x.rev))+'<small>ج</small></div></button>'}).join('')+'</div>':empty('مفيش مبيعات.');
  h+='<div class="quick q2"><button class="btn" data-act="report" data-k="profitSum">الربحية — مجمل PDF</button><button class="btn" data-act="report" data-k="profitDet">الربحية — مفصل PDF</button></div><button class="btn wide" data-go="#/costs">تفصيل التكاليف — لكل طن ولكل حاوية</button>';return h};

/* ----- الحسابات ----- */
VIEWS.acc=function(){const t=UI.accTab;let h=seg('accTab',[['sup','الموردين'],['cus','العملاء']],t);
  const groups=t==='sup'?SUPT:CUST;
  h+='<div class="quick q2"><button class="btn pri" data-act="new" data-k="party" data-type="'+(t==='sup'?'raw':'export')+'">+ '+(t==='sup'?'مورد':'عميل')+' جديد</button><button class="btn" data-act="new" data-k="payment" data-dir="'+(t==='sup'?'out':'in')+'">'+(t==='sup'?'+ دفعة لمورد':'+ تحصيل من عميل')+'</button></div>';
  groups.forEach(g=>{const L=parties([g]);if(!L.length&&(g==='service'||g==='agent'))return;let tot=0;L.forEach(p=>tot+=(C.BAL[p.id]||{}).bal||0);
    h+='<section class="card"><h2>'+E.PTYPES[g]+' <small>'+L.length+' — الرصيد '+balTxt(tot)+'</small></h2>'+(L.length?'<div class="list">'+L.map(p=>{const b=C.BAL[p.id]||{bal:0};return '<button class="row" data-go="#/party/'+p.id+'"><div><b>'+esc(partyLabel(p))+'</b>'+(p.type==='raw'&&n(p.disc)?' <span class="mut sm">خصم ميزان '+N(f2(n(p.disc)))+'%</span>':'')+'</div><div class="amt">'+balTxt(b.bal)+'</div></button>'}).join('')+'</div>':'<div class="empty sm">مفيش.</div>')+'</section>'});
  return h};
VIEWS.party=function(r){const p=get('parties',r.id);if(!p)return empty('الحساب مش موجود.');const fl=UI.flt[p.id]||{};
  const st=statement(p.id,fl.from,fl.to);
  let h='<div class="vh"><button class="btn sm ghost" data-go="#/acc">رجوع</button><h2>'+esc(p.name)+'</h2><button class="btn sm" data-act="edit" data-k="party" data-id="'+p.id+'">تعديل</button></div>';
  h+='<div class="mut cen">'+E.PTYPES[p.type]+(p.nameEn?' · '+esc(p.nameEn):'')+(p.cr?' · س.ت '+esc(p.cr):'')+(p.tax?' · ب.ض '+esc(p.tax):'')+(p.address?' · '+esc(p.address):'')+'</div>';
  h+='<section class="card sum"><div class="kpis">'+kpi('مدين (عليه)',N(f2(st.dr)))+kpi('دائن (له)',N(f2(st.cr)))+kpi('الرصيد',balTxt(st.close))+'</div></section>';
  h+='<div class="flt"><label>من <input data-flt="'+p.id+'.from" value="'+esc(fl.from?E.dmy(fl.from):'')+'" placeholder="يوم/شهر/سنة" inputmode="numeric"></label><label>إلى <input data-flt="'+p.id+'.to" value="'+esc(fl.to?E.dmy(fl.to):'')+'" placeholder="يوم/شهر/سنة" inputmode="numeric"></label><button class="btn sm ghost" data-act="fltclear" data-id="'+p.id+'">الكل</button></div>';
  h+='<div class="quick q2"><button class="btn pri" data-act="new" data-k="payment" data-party="'+p.id+'" data-dir="'+(CUST.indexOf(p.type)>=0?'in':'out')+'">'+(CUST.indexOf(p.type)>=0?'+ تحصيل':'+ دفعة')+'</button><button class="btn" data-act="report" data-k="stmt" data-id="'+p.id+'">كشف حساب PDF</button></div>'+(p.type==='export'?'<button class="btn wide" data-act="report" data-k="stmtUsd" data-id="'+p.id+'">كشف حساب بالدولار PDF</button>':'');
  h+='<section class="card"><div class="tw"><table class="t st"><tr><th>التاريخ</th><th>المستند</th><th>البيان</th><th>مدين</th><th>دائن</th><th>الرصيد</th></tr>'+
    (fl.from?'<tr class="g"><td></td><td>رصيد منقول</td><td>قبل '+E.dmy(fl.from)+'</td><td></td><td></td><td class="v">'+balTxt(st.open)+'</td></tr>':'')+
    st.rows.map(e=>'<tr data-act="openref" data-kind="'+e.kind+'" data-id="'+(e.ref||'')+'"><td class="v">'+E.dmy(e.date)+'</td><td>'+esc(e.doc||'')+(e.no!=null&&e.no!==''?' <b class="num">#'+esc(e.no)+'</b>':'')+'</td><td>'+esc(e.info||e.desc)+(e.subs&&e.subs.length?'<div class="subs">'+e.subs.map(z=>'<div>'+esc(z.i+'. '+z.txt)+'</div>').join('')+'</div>':'')+(SUPT.indexOf(p.type)>=0?(L=>L.length?'<div class="enote">'+L.map(esc).join('<br>')+'</div>':'')(stmtNotes(e,2)):'')+'</td><td class="v">'+(e.dr?f2(e.dr):'')+'</td><td class="v">'+(e.cr?f2(e.cr):'')+'</td><td class="v">'+balTxt(e.bal)+'</td></tr>').join('')+
    '<tr class="tt"><td></td><td></td><td>الإجمالي</td><td class="v">'+f2(st.dr)+'</td><td class="v">'+f2(st.cr)+'</td><td class="v">'+balTxt(st.close)+'</td></tr></table></div>'+(st.rows.length?'':'<div class="empty sm">مفيش حركات في الفترة دي.</div>')+'<div class="hint">«عليه» = مستحق لنا عنده، «له» = مستحق له علينا.</div></section>';
  return h};
const REFC={loadSvc:'sales',open:'parties',purchase:'purchases',transport:'transports',supplyIn:'supplyIn',runCost:'runs',saleExp:'sales',payment:'payments',sale:'sales'};
function refRec(e){const c=REFC[e.kind];return c&&e.ref?get(c,e.ref):null}
function statement(pid,from,to){const L=C.L[pid]||[];let open=0;const rows=[];let dr=0,cr=0;
  L.forEach(e=>{const d=e.date||'';if(from&&d<from){open+=e.dr-e.cr;return}if(to&&d&&d>to)return;rows.push(e)});
  let b=open;const out=rows.map(e=>{b+=e.dr-e.cr;dr+=e.dr;cr+=e.cr;return Object.assign({},e,{bal:b},e.kind==='loadSvc'&&String(e.desc||'').indexOf('عمولة شراء')===0?{doc:'عمولة شراء'}:{})});return{open,rows:out,dr,cr,close:b}}

/* ----- المزيد ----- */
VIEWS.more=function(){return '<div class="menu">'+[['#/track','متابعة الحاويات والتحصيل','مكان كل حاوية والمستندات، والمستحق على العملاء لكل فاتورة'],['#/comm','عمولات الشراء','محمد شوقي ومحمد عبد الحكم: قيمة الحاوية، المستحق والمدفوع'],['#/cloud','الحفظ السحابي والأجهزة','المزامنة بين الموبايل والكمبيوتر، والنسخ اليومية'],['#/stock','المخزون','إنتاج نهائي وفرزة لكل تشغيلة، الخام، المستلزمات في كل مخزن'],['#/reports','التقارير','تكلفة التشغيلة، المقدر والفعلي، الربحية، كشوف الحساب، المخزون'],['#/master/factories','المصانع والمخازن','الثلاجة العربية، الحسن، الفجر، بوناتيرا…'],['#/master/varieties','الأصناف والتكلفة المقدرة','فراولة وأي صنف تاني، وأرقام التقدير لكل صنف'],['#/master/items','أصناف المستلزمات','الكرتون، الباليت، الكيس…'],['#/settings','الإعدادات','طريقة الفرزة، وزن الكرتونة والشيكارة، سعر الدولار'],['#/backup','النسخة الاحتياطية','حفظ كل البيانات في ملف واسترجاعها'],['#/archive','الأرشيف (المحذوف)','كل حاجة اتمسحت بتتحفظ هنا، وتقدر ترجّعها'],['#/recover','استرجاع بيانات ضايعة','دوّر في كل التخزين اللي على الجهاز ده والنسخ التلقائية ورجّع الناقص']].map(m=>'<button class="row" data-go="'+m[0]+'"><div><b>'+m[1]+'</b><div class="mut sm">'+m[2]+'</div></div><div class="amt">‹</div></button>').join('')+'</div>'};
VIEWS.stock=function(){const t=UI.stockTab;let h='<div class="vh"><button class="btn sm ghost" data-go="#/more">رجوع</button><h2>المخزون</h2><button class="btn sm" data-act="report" data-k="stock">PDF</button></div>';
  h+=seg('stockTab',[['fin','نهائي وفرزة'],['raw','الخام'],['sup','المستلزمات']],t);
  if(t==='fin'){const rows=D.runs.map(r=>({r,x:C.R[r.id]})).filter(o=>o.x.stockFin>0.005||o.x.stockFarz>0.005);
    const FO=farzOpenRows();
    h+=rows.length?'<section class="card"><div class="tw"><table class="t"><tr><th>التشغيلة</th><th>المكان</th><th>نهائي كجم</th><th>كراتين</th><th>فرزة كجم</th><th>القيمة</th></tr>'+rows.map(o=>'<tr><td>#'+o.r.no+' '+esc(name('varieties',o.r.varietyId))+'</td><td>'+esc(name('factories',o.r.factoryId))+'</td><td class="v">'+f0(o.x.stockFin)+'</td><td class="v">'+f0(o.x.stockFin/o.x.cartonKg)+'</td><td class="v">'+f0(o.x.stockFarz)+'</td><td class="v">'+f0(o.x.stockVal)+'</td></tr>').join('')+'</table></div></section>':(FO.length?'':empty('مفيش مخزون إنتاج.'));
    if(FO.length)h+='<section class="card"><div class="ch"><b>رصيد الفرزة الافتتاحي (مرحل)</b></div><div class="tw"><table class="t"><tr><th>الثلاجة</th><th>الدرجة</th><th>جوالات</th><th>كجم</th><th>التاريخ</th></tr>'+FO.map(o=>'<tr data-act="edit" data-k="factory" data-id="'+o.fac.id+'"><td>'+esc(o.fac.name)+'</td><td>'+FGR[o.grade]+'</td><td class="v">'+f0(o.sacks)+'</td><td class="v">'+f0(o.kg)+'</td><td class="v">'+(o.date?E.dmy(o.date):'أول المدة')+'</td></tr>').join('')+'<tr class="tt"><td>الإجمالي</td><td></td><td class="v">'+f0(FO.reduce((a,o)=>a+o.sacks,0))+'</td><td class="v">'+f0(FO.reduce((a,o)=>a+o.kg,0))+'</td><td></td></tr></table></div><div class="hint">للتعديل افتح المصنع/المخزن (المزيد ← المصانع والمخازن).</div></section>'}
  if(t==='raw'){const rows=D.purchases.filter(p=>C.P[p.id].remain>0.5);
    h+=rows.length?'<section class="card"><div class="tw"><table class="t"><tr><th>الفاتورة</th><th>المورد</th><th>المصنع</th><th>باقي كجم</th><th>التكلفة</th></tr>'+rows.map(p=>{const x=C.P[p.id];return '<tr><td>#'+p.no+' '+E.dmy(p.date)+'</td><td>'+esc(name('parties',p.supplierId))+'</td><td>'+esc(name('factories',p.factoryId))+'</td><td class="v">'+f0(x.remain)+'</td><td class="v">'+f0(x.remain*x.costKg)+'</td></tr>'}).join('')+'</table></div></section>':empty('مفيش خام مستني تشغيل.')}
  if(t==='sup'){const locs=D.factories;h+='<section class="card"><div class="tw"><table class="t"><tr><th>الصنف</th>'+locs.map(l=>'<th>'+esc(l.name)+'</th>').join('')+'<th>الإجمالي</th><th>متوسط السعر</th></tr>'+D.items.map(it=>{const s=C.SUP[it.id];return '<tr><td>'+esc(it.name)+' <span class="mut sm">'+esc(it.unit)+'</span></td>'+locs.map(l=>'<td class="v">'+((s.loc[l.id]||0)?q3(s.loc[l.id]):'-')+'</td>').join('')+'<td class="v b">'+q3(s.qty)+'</td><td class="v">'+f2(s.avg)+'</td></tr>'}).join('')+'</table></div><div class="hint">المصروف للتشغيلة بيتحسب بالمتوسط المرجح لسعر الشراء وقت الصرف.</div></section>'
    const OS=[];D.items.forEach(it=>(it.openStock||[]).forEach(l=>OS.push({it,l})));
    h+='<section class="card"><div class="ch"><b>المخزون الافتتاحي (رصيد أول المدة)</b></div>'+(OS.length?'<div class="tw"><table class="t os"><tr><th>الصنف</th><th>المخزن</th><th>الكمية</th><th>تكلفة الوحدة</th><th>القيمة</th><th>التاريخ</th></tr>'+OS.map(o=>'<tr data-act="edit" data-k="item" data-id="'+o.it.id+'"><td>'+esc(o.it.name)+'</td><td>'+esc(name('factories',o.l.locId))+'</td><td class="v">'+f0(n(o.l.qty))+' <span class="mut sm">'+esc(o.it.unit)+'</span></td><td class="v">'+f2(n(o.l.cost))+'</td><td class="v">'+f2(n(o.l.qty)*n(o.l.cost))+'</td><td class="v">'+(o.l.date?E.dmy(o.l.date):'أول المدة')+'</td></tr>').join('')+'<tr class="tt"><td>الإجمالي</td><td></td><td></td><td></td><td class="v">'+f2(OS.reduce((a,o)=>a+n(o.l.qty)*n(o.l.cost),0))+'</td><td></td></tr></table></div>'+(L=>L.length?'<div class="enote">'+L.map(esc).join('<br>')+'</div>':'')(D.items.reduce((a,it)=>a.concat((it.edits||[]).filter(x=>(x.ch||[]).some(c=>c.indexOf('رصيد افتتاحي')===0)).slice(-2).map(x=>esc(it.name)+': '+editTxt({at:x.at,txt:x.ch.filter(c=>c.indexOf('رصيد افتتاحي')===0).join('، ')}))),[])):'<div class="empty sm">مفيش مخزون افتتاحي متسجل.</div>')+
      '<div class="hint">بيدخل الرصيد ومتوسط التكلفة. للإضافة أو التعديل اختار الصنف.</div><div class="quick q2">'+'<select data-act-sel="osItem" class="ossel"><option value="">+ مخزون افتتاحي لصنف…</option>'+D.items.map(i=>'<option value="'+i.id+'">'+esc(i.name)+'</option>').join('')+'</select></div></section>'}
  return h};
/* v1.3.1: اختيار حاوية أو فاتورة (FR27…) للتقرير المفصل وتكلفة الحاوية */
function repSelBox(){const fl=UI.flt.rep||{};const sh=E.contSheets(D,C,{from:fl.from,to:fl.to});if(!sh.length)return '<input type="hidden" id="repSel" value="all">';const cur=UI.repSel||'all';
  return '<div class="f full"><label>الحاوية أو الفاتورة (للمفصل)</label><select class="sel" id="repSel">'+RPT.selOptions(sh,APPX(),cur,true)+'</select></div><button class="btn wide" data-act="report" data-k="contCost" data-from="repSel">تكلفة الحاوية / الفاتورة — تفصيلي PDF</button>'}
function APPX(){return window.APP}
VIEWS.reports=function(){const runs=D.runs.slice().sort((a,b)=>n(b.no)-n(a.no));const fl=UI.flt.rep||{};
  const ro=runs.map(r=>[r.id,runLabel(r)]);
  return '<div class="vh"><button class="btn sm ghost" data-go="#/more">رجوع</button><h2>التقارير</h2><span></span></div>'+
  '<section class="card"><h2>كل التقارير في ملف واحد</h2><button class="btn pri wide" data-act="report" data-k="all">التقارير المجمعة PDF</button><div class="hint">الربحية، العمولات، متابعة الحاويات، التحصيل، كشوف كل الحسابات، المخزون والنسب، وتفصيل التكاليف. الفترة من خانات «من/إلى» تحت.</div><div class="quick q2"><button class="btn" data-act="report" data-k="comm">عمولات الشراء</button><button class="btn" data-act="report" data-k="track">متابعة الحاويات</button></div><button class="btn wide" data-act="report" data-k="dues">التحصيل — المستحق لكل فاتورة</button></section>'+
  '<section class="card"><h2>تكلفة التشغيلة</h2><div class="f full"><label>التشغيلة</label><select class="sel" id="repRun">'+opt(ro,fl.run||(ro[0]||[])[0])+'</select></div><div class="quick q2"><button class="btn pri" data-act="report" data-k="run" data-from="repRun"'+(ro.length?'':' disabled')+'>تقرير التكلفة</button><button class="btn" data-act="report" data-k="cmp" data-from="repRun"'+(ro.length?'':' disabled')+'>المقدر والفعلي</button></div></section>'+
  '<section class="card"><h2>الربحية</h2><div class="flt"><label>من <input data-flt="rep.from" value="'+esc(fl.from?E.dmy(fl.from):'')+'" placeholder="يوم/شهر/سنة" inputmode="numeric"></label><label>إلى <input data-flt="rep.to" value="'+esc(fl.to?E.dmy(fl.to):'')+'" placeholder="يوم/شهر/سنة" inputmode="numeric"></label></div>'+repSelBox()+'<div class="quick q2"><button class="btn pri" data-act="report" data-k="profitSum">الربحية — مجمل</button><button class="btn pri" data-act="report" data-k="profitDet" data-from="repSel">الربحية — مفصل</button></div><div class="quick q2"><button class="btn pri" data-go="#/costs">تفصيل التكاليف — طن وحاوية</button><button class="btn" data-act="report" data-k="costDet">تفصيل التكاليف PDF</button></div><div class="hint">تفصيل التكاليف: كل طن أخد إيه من كل مستلزم (كمية وسعر وقيمة)، وورقة تكلفة لكل حاوية بالتفصيل. المجمل: حسب الشهر والعميل والصنف. المفصل: الربحية لكل فاتورة وحاوية، وملخص التشغيلات، وورقة تكلفة مرتبة لكل حاوية (اختار حاوية أو فاتورة من القايمة، أو الكل). علامة «مبدئي» لو سعر الفرزة لسه ما اتحددش.</div></section>'+
  '<section class="card"><h2>كشف حساب</h2><div class="f full"><label>الحساب</label><select class="sel" id="repParty">'+opt(D.parties.slice().sort((a,b)=>a.type.localeCompare(b.type)).map(p=>[p.id,E.PTYPES[p.type]+': '+p.name]))+'</select></div><button class="btn pri wide" data-act="report" data-k="stmt" data-from="repParty">كشف الحساب</button><div class="hint">الفترة من نفس خانات «من/إلى» اللي فوق.</div></section>'+
  '<section class="card"><h2>المخزون</h2><button class="btn pri wide" data-act="report" data-k="stock">تقرير المخزون</button></section>'+
  '<section class="card"><h2>أرصدة وإنتاج وفرزة</h2><div class="flt"><label>الرصيد في تاريخ <input data-flt="rep.asof" value="'+esc(fl.asof?E.dmy(fl.asof):'')+'" placeholder="فاضي = النهاردة" inputmode="numeric"></label></div><div class="quick q2"><button class="btn pri" data-act="report" data-k="supBal">أرصدة المستلزمات (مجمع)</button><button class="btn pri" data-act="report" data-k="prodBal">النهائي والفرزة (مجمع)</button></div>'+
  '<div class="f full"><label>التشغيلة (للنسب)</label><select class="sel" id="repRunY"><option value="all">كل التشغيلات</option>'+opt(ro,'')+'</select></div><button class="btn pri wide" data-act="report" data-k="yieldPct" data-from="repRunY"'+(ro.length?'':' disabled')+'>نسب الفرزة والهالك لكل تشغيلة</button><div class="hint">التاريخ بيأثر على تقريري الأرصدة بس. النسب من وزن الخام الداخل (وزن العربية الصافي في الفريش).</div></section>'};
/* ----- v1.3.0: تفصيل التكاليف على الشاشة (لكل طن ولكل حاوية) ----- */
VIEWS.costs=function(){const fl=UI.flt.rep||{},o={from:fl.from,to:fl.to};const t=UI.costTab||'ton';
  const rb=E.runsBreakdown(D,C,o),sh=E.contSheets(D,C,o),ct=E.contTotals(sh);const GN={};E.PART_G.forEach(g=>GN[g[0]]=g[1]);
  const qf=(q,u)=>q?fm(q,Math.abs(q-Math.round(q))>1e-6?(Math.abs(q)<10?3:1):0)+(u?' '+esc(u):''):'';
  const pr=v=>Math.abs(v)<10?E.pfmt(Math.abs(v)):f2(Math.abs(v));
  /* mode 'ton': البند | ج/طن | % — mode 'cont': البند | القيمة | ج/طن */
  const tbl=(lines,T,base,mode,foot)=>{const byG={};lines.forEach(c=>(byG[c.g]=byG[c.g]||[]).push(c));let h='<div class="tw"><table class="t cb"><tr><th>البند</th>'+(mode==='cont'?'<th>القيمة ج</th><th>ج/طن</th>':'<th>ج/طن</th><th>%</th>')+'</tr>';let run=0;
    const vals=(v)=>mode==='cont'?'<td class="v">'+N(f0(v))+'</td><td class="v">'+N(T?f0(v/T):'')+'</td>':'<td class="v b">'+N(T?f0(v/T):'')+'</td><td class="v">'+N(base?f1(v/base*100)+'%':'')+'</td>';
    const item=c=>{const d=c.qty?(mode==='cont'?N(qf(c.qty,''))+' '+esc(c.unit)+' × '+N(pr(c.price))+' ج':N(qf(c.qtyTon,''))+' '+esc(c.unit)+' للطن × '+N(pr(c.price))+' ج'):'';return '<tr><td>'+esc(c.name)+(c.noPrice?' <span class="tag">من غير سعر</span>':'')+(d?'<div class="cq">'+d+'</div>':'')+'</td>'+vals(c.value)+'</tr>'};
    const grp=g=>{const L=byG[g];if(!L)return;const v=L.reduce((a,c)=>a+c.value,0);run+=v;if(L.length===1&&g!=='sup'){h+=item(L[0]).replace('<tr>','<tr class="g">');return}h+='<tr class="g"><td><b>'+GN[g]+'</b></td>'+vals(v)+'</tr>'+L.map(item).join('')};
    ['raw','trans','sup','svc','oth'].forEach(grp);
    if(byG.farz||byG.load||byG.exp)h+='<tr class="st2"><td>إجمالي تكلفة التشغيل (قبل الفرزة)</td>'+vals(run)+'</tr>';
    if(byG.farz){byG.farz.forEach(c=>{run+=c.value;h+=item(c)});h+='<tr class="st2"><td>تكلفة الإنتاج النهائي</td>'+vals(run)+'</tr>'}
    grp('load');grp('exp');
    return h+(foot||'')+'</table></div>'};
  const ok=(s,tot)=>Math.abs(s-tot)<0.5?'<div class="hint">✓ مجموع البنود = الإجمالي '+N(f2(tot))+' ج</div>':'<div class="warnbox">⚠ فرق '+N(f2(s-tot))+' ج بين مجموع البنود والإجمالي</div>';
  let h='<div class="vh"><button class="btn sm ghost" data-go="#/reports">رجوع</button><h2>تفصيل التكاليف</h2><button class="btn sm" data-act="report" data-k="costDet">PDF</button></div>';
  h+='<div class="flt"><label>من <input data-flt="rep.from" value="'+esc(fl.from?E.dmy(fl.from):'')+'" placeholder="يوم/شهر/سنة" inputmode="numeric"></label><label>إلى <input data-flt="rep.to" value="'+esc(fl.to?E.dmy(fl.to):'')+'" placeholder="يوم/شهر/سنة" inputmode="numeric"></label></div>';
  h+=seg('costTab',[['ton','تكلفة الطن'],['cont','حاوية / فاتورة'+(sh.length?' ('+sh.length+')':'')]],t);
  if(rb.prov||sh.some(z=>z.prov))h+='<div class="warnbox"><b>⚠ فيه تكلفة مبدئية</b> — فرزة لسه ما اتباعتش أو من غير سعر، فالأرقام المعلّمة «مبدئي» هتتغير.</div>';
  if(t==='ton'){if(!rb.runs.length)return h+empty('مفيش تشغيلات في الفترة دي.');
    h+='<div class="kpis k2 card">'+kpi('تكلفة الطن الصادر',N(f0(rb.perTon))+' <small>ج</small>',N(f3(rb.T))+' طن من '+rb.runs.length+' تشغيلة')+kpi('تكلفة الطن المباع شامل التحميل',sh.length?N(f0(ct.costTon))+' <small>ج</small>':'—',sh.length?N(f3(ct.T))+' طن مباع':'')+'</div>';
    h+='<section class="card"><h2>كل التشغيلات <small>متوسط مرجّح</small></h2>'+tbl(rb.lines,rb.T,rb.gross,'ton','<tr class="tt"><td>تكلفة الطن الصادر</td><td class="v">'+N(f0(rb.perTon))+'</td><td></td></tr>')+ok(rb.sum,rb.net)+'<div class="hint">تحت كل بند: الكمية لكل طن نهائي × سعر الوحدة. النسبة من إجمالي تكلفة التشغيل قبل خصم الفرزة.</div></section>';
    if(sh.length)h+='<section class="card"><h2>الطن المباع تصدير <small>شامل التحميل ومصروفات البيع</small></h2>'+tbl(ct.lines,ct.T,ct.total,'ton','<tr class="tt"><td>تكلفة الطن المباع</td><td class="v">'+N(f0(ct.costTon))+'</td><td></td></tr>')+ok(ct.sum,ct.total)+'</section>';
    rb.runs.forEach(z=>{const r=z.run,x=z.x;h+='<details class="card dd"><summary><b>تشغيلة #'+esc(r.no)+'</b> <span class="mut">'+E.dmy(r.date)+' · '+esc(name('factories',r.factoryId))+'</span><div class="sm">'+N(f3(x.fin/1000))+' طن نهائي · <b>'+N(f0(x.perTon))+' ج/طن</b>'+(x.method!=='joint'&&x.status!=='final'?' <span class="tag">مبدئي</span>':'')+'</div></summary>'+tbl(z.P.lines,z.P.T,x.total,'ton','<tr class="tt"><td>تكلفة الطن الصادر</td><td class="v">'+N(f0(x.perTon))+'</td><td></td></tr>')+ok(z.P.sum,x.finCost)+'</details>'});
    return h}
  if(!sh.length)return h+empty('مفيش مبيعات تصدير في الفترة دي.');
  /* v1.3.1: اختار حاوية أو فاتورة — ملخص الأول وبعدين الأقسام بالترتيب */
  let key=UI.costSel;if(!key||!RPT.selPick(sh,key).length)key=RPT.selDefault(sh,APPX());const L=RPT.selPick(sh,key),inv=key.indexOf('i:')===0&&L.length>1;
  h+='<section class="card"><div class="f full"><label>اختار الحاوية أو الفاتورة</label><select class="sel" id="costSel">'+RPT.selOptions(sh,APPX(),key,false)+'</select></div><button class="btn wide" data-act="report" data-k="contCost" data-id="'+esc(key)+'">PDF للطباعة — '+(inv?'الفاتورة كلها':'الحاوية دي')+'</button></section>';
  if(inv)h+=RPT.invHtml(L,APPX());
  L.forEach(z=>{h+=RPT.sheetHtml(z,APPX())});
  return h+'<div class="hint">تكلفة الإنتاج لكل حاوية = نصيبها من كل بند في التشغيلة بنسبة الكيلوهات (الوارد أولًا يصرف أولًا). بنود التحميل بالكمية المصروفة × متوسط السعر. مصروفات البيع متوزعة على حاويات الفاتورة بنسبة قيمة البيع.</div>'};
VIEWS.master=function(r){const k=r.id;const T={factories:['المصانع والمخازن','factory','+ مصنع / مخزن'],varieties:['الأصناف والتكلفة المقدرة','variety','+ صنف'],items:['أصناف المستلزمات','item','+ صنف مستلزمات']}[k];if(!T)return '';
  let h='<div class="vh"><button class="btn sm ghost" data-go="#/more">رجوع</button><h2>'+T[0]+'</h2><span></span></div>'+addBtn(T[1],T[2]);
  h+='<div class="list">'+D[k].map(x=>{let s='';if(k==='varieties'){const e=E.fcCalc(x.est);s='التكلفة المقدرة '+N(f0(e.total))+' ج/طن'+(x.estNeeds?' · <b>منسوخة من الفراولة، محتاجة أرقامك</b>':'')}if(k==='items'){const st=C.SUP[x.id];s='الوحدة: '+esc(x.unit)+' · الرصيد '+N(f0(st.qty))+' · متوسط '+N(f2(st.avg))+' ج'}
    return '<button class="row" data-act="edit" data-k="'+T[1]+'" data-id="'+x.id+'"><div><b>'+esc(x.name)+'</b><div class="mut sm">'+s+'</div></div><div class="amt">‹</div></button>'}).join('')+'</div>';
  if(k==='items')h+='<div class="hint">الأصناف دي هي مستلزمات المخزن من «تكلفة المجمدات». بنود الخدمة (التعبئة بالسيزر، إكراميات، عمولات شراء، فحص) بتتسجل كتكاليف تشغيل في التشغيلة.</div>';
  return h};
VIEWS.settings=function(){const s=S();return '<div class="vh"><button class="btn sm ghost" data-go="#/more">رجوع</button><h2>الإعدادات</h2><button class="btn sm ghost" data-go="#/hist/settings/'+encodeURIComponent(s.id)+'">سجل التعديلات</button></div>'+
  '<section class="card"><h2>معاملة الفرزة في التكلفة</h2>'+
  '<label class="radio"><input type="radio" name="fm" data-set="farzMethod" value="credit"'+(s.farzMethod!=='joint'?' checked':'')+'><div><b>(أ) خصم قيمة الفرزة من تكلفة التشغيلة — الافتراضي</b><div class="mut sm">الفرزة منتج ثانوي: كل التكلفة على الإنتاج النهائي، وبنخصم منها صافي البيع الفعلي للفرزة لعملاء الفرزة. الفرزة اللي لسه ما اتباعتش مالهاش سعر — التكلفة بتفضل «مبدئية» لحد ما تتباع، أو تحط لها سعر مؤقت في التشغيلة. سعر الفرزة في التقدير (15 ج) للتقدير بس.</div></div></label>'+
  '<label class="radio"><input type="radio" name="fm" data-set="farzMethod" value="joint"'+(s.farzMethod==='joint'?' checked':'')+'><div><b>(ب) توزيع التكلفة على النهائي والفرزة بالوزن</b><div class="mut sm">كيلو الفرزة وكيلو النهائي بنفس التكلفة، والهالك محمّل على الاتنين.</div></div></label></section>'+
  '<section class="card"><h2>مكونات التعبئة (BOM) — الصرف التلقائي</h2><div class="mut sm">المصدر: '+esc(BOM().src||'')+'</div><label class="chk"><input type="checkbox" data-sflag="bomOn"'+(bomOn()?' checked':'')+'> صرف المستلزمات وخدمات الحاوية تلقائي في التشغيلات الجديدة</label>'+bomTable(BOM())+(s.edits&&s.edits.length?enote(s,2):'')+'<button class="btn wide" data-act="bomEdit">تعديل مكونات التعبئة</button></section>'+
  '<section class="card"><h2>القيم الافتراضية</h2><div class="grid">'+
  ['cartonKg|وزن الكرتونة الصافي|كجم','sackKg|وزن الشيكارة|كجم','usdRate|سعر الدولار الافتراضي|ج'].map(x=>{const a=x.split('|');return '<div class="f"><label>'+a[1]+'</label><div class="in"><input inputmode="decimal" data-sset="'+a[0]+'" value="'+esc(s[a[0]])+'"><span class="u">'+a[2]+'</span></div></div>'}).join('')+'</div></section>'+
  '<div class="foot">الإصدار '+VER+' · '+(window.SYNC&&SYNC.state.enabled?'البيانات على الجهاز ومتزامنة مع السحابة':'البيانات على الجهاز ده بس (مش مربوط بالسحابة)')+'</div>'};
VIEWS.cloud=function(){const s=SYNC.state;let h='<div class="vh"><button class="btn sm ghost" data-go="#/more">رجوع</button><h2>الحفظ السحابي</h2><span></span></div>';
  if(!s.enabled){h+='<section class="card"><p><b>الجهاز ده مش مربوط بالسحابة.</b> البيانات محفوظة عليه بس. افتح «رابط الربط» اللي وصلك (مرة واحدة على كل جهاز)، أو الصق الرابط/الرمز هنا:</p><div class="f full"><div class="in"><input class="txt" id="joinCode" placeholder="الصق رابط الربط أو الرمز" autocomplete="off"></div></div><button class="btn pri wide" data-act="syncJoin">ربط الجهاز</button>'+(s.error?'<div class="err">'+esc(s.error)+'</div>':'')+'</section>';return h}
  h+='<section class="card sum"><div class="kpis k2">'+kpi('الحالة',s.syncing?'بيزامن…':!s.online?'أوفلاين':s.error?'فيه مشكلة':s.pending?'مستني رفع':'متزامن')+kpi('آخر مزامنة',s.lastSync?N(E.dmy(E.cairoIso(new Date(s.lastSync)))+' '+E.cairoTime(new Date(s.lastSync))):'—')+kpi('تعديلات مستنية رفع',N(s.pending))+kpi('آخر نسخة يومية',s.lastBackup?N(E.dmy(E.cairoIso(new Date(s.lastBackup)))):'لسه')+'</div>'+(s.error?'<div class="err">'+esc(s.error)+'</div>':'')+'<div class="hint">مساحة العمل: '+esc(s.name||'')+' · الأوقات بتوقيت القاهرة</div></section>';
  h+='<div class="quick q2"><button class="btn pri" data-act="syncNow">زامن دلوقتي</button><button class="btn" data-act="syncLink">ربط جهاز تاني</button></div>';
  h+='<section class="card"><h2>إزاي بيشتغل</h2><ul class="wl"><li>السحابة هي المكان الأساسي: كل حفظ بيترفع فورًا ويظهر لك «وصل السحابة ✓». لو مفيش نت بيتحفظ على الجهاز ويترفع أول ما النت يرجع (وفيه تنبيه فوق لحد ما يوصل).</li><li>لو تخزين الموبايل واقف لأي سبب، البرنامج بيفتح بياناتك من السحابة ويشتغل منها مباشرة.</li><li>الموبايل والكمبيوتر المربوطين بيشوفوا نفس البيانات.</li><li>مفيش حاجة بتتمسح نهائي: المحذوف بيتأرشف، وكل تعديل متسجل في سجل التغييرات على السحابة.</li><li>الدخول برابط ربط سري لكل جهاز (من غير باسورد). خلي الرابط معاك بس — اللي معاه الرابط يقدر يشوف ويعدّل.</li><li>نسخة كاملة (JSON + إكسيل) كل يوم 11 بالليل بتوقيت القاهرة على السحابة.</li></ul></section>';
  h+='<button class="btn ghost wide" data-act="syncUnlink">فصل الجهاز ده</button>';return h};
VIEWS.backup=function(){const s=S();return '<div class="vh"><button class="btn sm ghost" data-go="#/more">رجوع</button><h2>النسخة الاحتياطية</h2><span></span></div>'+
  '<section class="card"><p>البيانات بتتحفظ على الجهاز وبتترفع على السحابة أول بأول (لو الجهاز مربوط)، والسحابة بتعمل نسخة كاملة كل يوم الساعة 11 بالليل بتوقيت القاهرة. وتقدر كمان تاخد نسخة في ملف بإيدك هنا.</p>'+
  '<div class="mut">آخر نسخة: '+(s.lastBackup?E.dmy(E.cairoIso(new Date(s.lastBackup)))+' '+E.cairoTime(new Date(s.lastBackup))+' (القاهرة)':'لسه')+'</div>'+
  '<div class="quick q2"><button class="btn pri" data-act="backup">حفظ نسخة (JSON)</button><button class="btn" data-act="restore">استرجاع من ملف</button></div><input type="file" id="restoreFile" accept="application/json,.json" hidden>'+
  '<div class="quick"><button class="btn" data-go="#/recover">استرجاع بيانات ضايعة من الجهاز</button></div><div class="hint">الاسترجاع بيحط بيانات الملف مكان البيانات الحالية، والحالي بيتنقل للأرشيف وسجل التعديلات (مش بيتمسح نهائي).</div></section>'+
  '<section class="card"><h2>الأعداد</h2><div class="mut">'+[['purchases','فواتير خام'],['transports','نقل'],['supplyIn','فواتير مستلزمات'],['runs','تشغيلات'],['sales','مبيعات'],['payments','دفعات وتحصيلات'],['parties','حسابات']].map(x=>x[1]+' '+D[x[0]].length).join(' · ')+'</div></section>'};

/* ===== v1.2.9: استرجاع بيانات ضايعة ===== */
let RCV=null;
const RCV_C=['purchases','transports','payments','supplyIn','transfers','runs','sales','parties','factories','varieties','items'];
function rcvLabel(c,v){const k=(ARC_K[c]||[])[1]||c;return k+' '+(v.no!=null&&v.no!==''?'#'+v.no+' ':'')+(v.name?v.name+' ':'')+(v.date?E.dmy(v.date):'')}
async function loadRecover(){const live={};E.COLLS.forEach(c=>D[c].forEach(v=>live[c+':'+v.id]=1));const sc=await Store.scan(E.COLLS);const snaps=await Store.snaps();
  const best={},bySrc={};sc.rows.forEach(r=>{if(RCV_C.indexOf(r.c)<0)return;const k=r.c+':'+r.v.id;(bySrc[r.src]=bySrc[r.src]||{all:0,miss:{}}).all++;
    if(live[k]||r.del||r.v.deletedAt)return;bySrc[r.src].miss[k]=1;const cur=best[k];if(!cur||String(r.v.updatedAt||'')>String(cur.v.updatedAt||''))best[k]=r});
  RCV={names:sc.names,best,bySrc,snaps:snaps.map(x=>({k:x.k,at:x.at,reason:x.reason,ver:x.ver,n:x.n})),at:new Date().toISOString(),persisted:await Store.persist()};if(route().v==='recover'&&!F)render()}
VIEWS.recover=function(){if(!RCV){loadRecover();return '<div class="vh"><button class="btn sm ghost" data-go="#/more">رجوع</button><h2>استرجاع بيانات ضايعة</h2><span></span></div><div class="empty">بيدوّر في الجهاز…</div>'}
  const miss=Object.values(RCV.best);let h='<div class="vh"><button class="btn sm ghost" data-go="#/more">رجوع</button><h2>استرجاع بيانات ضايعة</h2><span></span></div>';
  h+='<section class="card"><div class="mut">فاتح البرنامج من: <b>'+ctxTxt()+'</b> · التخزين الدايم: <b>'+(RCV.persisted===true?'متفعل':RCV.persisted===false?'المتصفح لسه ما وافقش':'غير معروف')+'</b> · قواعد البيانات على الجهاز: '+RCV.names.length+'</div>'+
    '<div class="hint">على الآيفون، Safari وأيقونة الشاشة الرئيسية وأي متصفح جوه تطبيق تاني كل واحد ليه تخزين منفصل. لو البيانات مش هنا، افتح نفس الرابط من المكان التاني اللي كنت بتشتغل منه وادخل الصفحة دي.</div></section>';
  h+='<section class="card"><h2>تسجيلات مش موجودة دلوقتي: '+miss.length+'</h2>'+(miss.length?'<ul class="wl">'+miss.slice(0,60).map(r=>'<li>'+esc(rcvLabel(r.c,r.v))+' <small class="mut">('+esc(r.src)+')</small></li>').join('')+(miss.length>60?'<li>… و'+(miss.length-60)+' كمان</li>':'')+'</ul><button class="btn pri wide" data-act="rcvAll">رجّع الـ '+miss.length+' تسجيل (من غير ما ألمس الموجود)</button>':'<div class="mut">ملقتش أي تسجيل ناقص في تخزين الجهاز ده.</div>')+'</section>';
  h+='<section class="card"><h2>المصادر اللي اتفحصت</h2><ul class="wl">'+Object.keys(RCV.bySrc).map(k=>'<li>'+esc(k)+': '+RCV.bySrc[k].all+' تسجيل، منهم '+Object.keys(RCV.bySrc[k].miss).length+' مش موجود دلوقتي</li>').join('')+'</ul></section>';
  h+='<section class="card"><h2>النسخ التلقائية على الجهاز</h2>'+(RCV.snaps.length?'<ul class="wl">'+RCV.snaps.map(x=>'<li>'+E.dmy(E.cairoIso(new Date(x.at)))+' '+E.cairoTime(new Date(x.at))+' — '+esc(x.reason)+' — '+x.n+' تسجيل</li>').join('')+'</ul>':'<div class="mut">لسه مفيش (بتتعمل لوحدها قبل أي تحديث).</div>')+'</section>';
  return h+'<div class="quick"><button class="btn" data-act="rcvScan">دوّر تاني</button></div>'};
async function recoverAll(){if(!RCV)return;const L=Object.values(RCV.best);if(!L.length)return;if(!await ask('هرجّع '+L.length+' تسجيل مش موجودين دلوقتي. الموجود مش هيتلمس. تكمل؟',{ok:'رجّع'}))return;
  const t=new Date().toISOString();const n=await Store.addMissing(L.map(r=>[r.c,Object.assign({},r.v,{updatedAt:t})]),{act:'recover'});await reloadFromStore();if(window.SYNC)SYNC.kick(150);RCV=null;render();toast('رجع '+n+' تسجيل')}
const ARC_K={purchases:['purchase','فاتورة خام'],transports:['transport','نقل'],payments:['payment','دفعة / تحصيل'],supplyIn:['supplyIn','فاتورة مستلزمات'],transfers:['transfer','تحويل مستلزمات'],runs:['run','تشغيلة'],sales:['sale','بيع'],parties:['party','حساب'],factories:['factory','مصنع / مخزن'],varieties:['variety','صنف'],items:['item','صنف مستلزمات']};
let ARC=null;
async function loadArc(){const live={};E.COLLS.forEach(c=>D[c].forEach(v=>live[c+':'+v.id]=1));const t=await Store.tombs();ARC=t.filter(x=>ARC_K[x.c]&&!live[x.k]).sort((a,b)=>String(b.v.deletedAt||b.v.updatedAt||'').localeCompare(String(a.v.deletedAt||a.v.updatedAt||'')));if(route().v==='archive'&&!F)render()}
function arcLabel(x){const v=x.v,k=ARC_K[x.c][1];let s=k+(v.no!=null&&v.no!==''?' #'+v.no:'')+(v.name?' — '+v.name:'');
  if(v.supplierId||v.customerId||v.partyId||v.transporterId)s+=' — '+name('parties',v.supplierId||v.customerId||v.partyId||v.transporterId);if(v.date)s+=' — '+E.dmy(v.date);if(v.amount)s+=' — '+f2(n(v.amount))+(v.cur==='USD'?' $':' ج');return s}
VIEWS.archive=function(){let h='<div class="vh"><button class="btn sm ghost" data-go="#/more">رجوع</button><h2>الأرشيف</h2><span></span></div>';
  if(!ARC){loadArc();return h+empty('بيحمّل…')}
  h+='<div class="hint">أي حاجة بتتمسح بتتنقل هنا ببياناتها كاملة (ومع السحابة كمان)، ومفيش مسح نهائي من البرنامج خالص. «ترجيع» بيرجعها زي ما كانت، و«السجل» بيوريك كل نسخها القديمة.</div>';
  return h+(ARC.length?'<div class="list arc">'+ARC.map(x=>'<div class="row"><div><b>'+esc(arcLabel(x))+'</b><div class="mut sm">اتمسح '+(x.v.deletedAt?E.dmy(E.cairoIso(new Date(x.v.deletedAt)))+' '+E.cairoTime(new Date(x.v.deletedAt)):'')+'</div></div><div class="rb"><button class="btn sm ghost" data-go="#/hist/'+esc(x.c)+'/'+encodeURIComponent(x.v.id)+'">السجل</button> <button class="btn sm" data-act="unarc" data-id="'+esc(x.k)+'">ترجيع</button></div></div>').join('')+'</div>':empty('الأرشيف فاضي.'))};
async function unArchive(k){const x=(ARC||[]).find(a=>a.k===k);if(!x)return;const v=JSON.parse(JSON.stringify(x.v));delete v.deletedAt;
  if(get(x.c,v.id)){toast('موجود بالفعل');return}
  if(D[x.c].some(o=>o.no!=null&&o.no!==''&&String(o.no)===String(v.no))&&['purchases','transports','payments','supplyIn','transfers','runs','sales'].indexOf(x.c)>=0){v.no=nextNo(x.c);toast('الرقم كان مستخدم — اتغير لـ '+v.no)}
  const im=freeInv(x.c,v);
  if(!await ask('ترجّع «'+arcLabel(x)+'»؟'+(im?'\n'+im:'')))return;await Store.untomb(k);ARC=null;await upsert(x.c,v);loadArc();toast(im||'اترجّع من الأرشيف')}

/* ===== سجل التعديلات (v1.2.8): كل النسخ القديمة لتسجيل واحد — من الجهاز ومن السحابة — وترجيع أي نسخة (الحالية بتتحفظ في السجل برضه) ===== */
let HIST=null;
const hTime=iso=>{const d=new Date(iso);return isFinite(d)?E.dmy(E.cairoIso(d))+' '+E.cairoTime(d):'—'};
const HACT={edit:'اتعدلت',delete:'اتمسحت (اتنقلت للأرشيف)',restore:'اترجعت',remote:'اتغطت بنسخة من جهاز تاني'};
async function loadHist(c,id){const key=c+':'+id;HIST={key,c,id,loading:true,list:[]};
  let cur=get(c,id),gone=false;if(!cur){const t=(await Store.tombs()).find(x=>x.k===key);if(t){cur=t.v;gone=true}}
  const loc=await Store.history(c,id),cl=window.SYNC?await SYNC.history(c,id):null;
  const all=loc.map(h=>({v:h.v,del:h.del,act:h.act,at:h.at,dev:h.dev,src:'الجهاز'})).concat((cl||[]).map(r=>({v:r.data,del:r.deleted,act:r.action,at:r.at,dev:r.device,src:'السحابة'})));
  const seen={},curK=cur?JSON.stringify(cur):'';const list=[];
  all.forEach(x=>{if(!x.v||typeof x.v!=='object')return;const j=JSON.stringify(x.v),k=j+'|'+(x.del?1:0);if(j===curK&&!x.del)return;if(seen[k]){if(seen[k].src.indexOf(x.src)<0)seen[k].src+=' + '+x.src;return}seen[k]=x;list.push(x)});
  list.sort((a,b)=>String(b.v.updatedAt||'').localeCompare(String(a.v.updatedAt||''))||String(b.at||'').localeCompare(String(a.at||'')));
  if(!HIST||HIST.key!==key)return;HIST={key,c,id,cur,gone,list,cloud:cl!=null,loading:false};if(route().v==='hist'&&!F)render()}
function histTitle(c,v){if(c==='settings')return 'الإعدادات';const k=ARC_K[c];if(!k||!v)return 'تسجيل';let s=k[1]+(v.no!=null&&v.no!==''?' #'+v.no:'')+(v.name?' — '+v.name:'');
  const pid=v.supplierId||v.customerId||v.partyId||v.transporterId;if(pid)s+=' — '+name('parties',pid);if(v.date)s+=' — '+E.dmy(v.date);return s}
VIEWS.hist=function(r){const c=r.id,id=decodeURIComponent(r.x||''),key=c+':'+id;
  let h='<div class="vh"><button class="btn sm ghost" data-act="hback">رجوع</button><h2>سجل التعديلات</h2><span></span></div>';
  if(!HIST||HIST.key!==key){loadHist(c,id);return h+empty('بيحمّل…')}if(HIST.loading)return h+empty('بيحمّل…');
  const H=HIST;h+='<section class="card"><b>'+esc(histTitle(c,H.cur||(H.list[0]||{}).v))+'</b><div class="mut sm">'+(H.cur?(H.gone?'دلوقتي في الأرشيف (محذوف) — ':'النسخة الحالية — ')+'آخر تعديل '+N(hTime(H.cur.updatedAt)):'')+'</div>'+
    '<div class="hint">كل نسخة قديمة بتتحفظ كاملة بوقتها والجهاز'+(H.cloud?'، على الجهاز وعلى السحابة.':' على الجهاز (السحابة مش متاحة دلوقتي أو الجهاز مش مربوط).')+' «ترجيع» بيرجّع النسخة، والحالية بتتحفظ في السجل ومش بتضيع. الأوقات بتوقيت القاهرة.</div></section>';
  if(!H.list.length)return h+empty('مفيش نسخ قديمة لسه — التسجيل ده ما اتعدلش من ساعة ما اتعمل.');
  return h+'<div class="list arc hist">'+H.list.map((x,i)=>{const ch=H.cur?diffRec(x.v,H.cur):[];
    return '<div class="row"><div><b>نسخة '+N(hTime(x.v.updatedAt))+'</b>'+(x.del?' <span class="mut sm">(كانت محذوفة)</span>':'')+
      '<div class="mut sm">'+esc(HACT[x.act]||'اتعدلت')+(x.at?' '+N(hTime(x.at)):'')+(x.dev?' · الجهاز: <bdi>'+esc(x.dev)+'</bdi>':'')+' · محفوظة على '+esc(x.src)+'</div>'+
      (ch.length?'<div class="enote">الفرق عن الحالية: '+esc(ch.slice(0,8).join('، ')+(ch.length>8?' …(+'+(ch.length-8)+')':''))+'</div>':'')+
      '</div><button class="btn sm" data-act="hrest" data-i="'+i+'">ترجيع</button></div>'}).join('')+'</div>'};
async function restoreVer(i){const H=HIST;const x=H&&H.list&&H.list[i];if(!x)return;const c=H.c,v=JSON.parse(JSON.stringify(x.v));delete v.deletedAt;const lbl=hTime(x.v.updatedAt);
  if(!await ask('ترجّع نسخة '+lbl+'؟ النسخة الحالية هتتحفظ في سجل التعديلات ومش هتضيع.'))return;
  if(c!=='settings'&&!get(c,v.id)&&D[c].some(o=>o.no!=null&&o.no!==''&&String(o.no)===String(v.no))&&['purchases','transports','payments','supplyIn','transfers','runs','sales'].indexOf(c)>=0){v.no=nextNo(c);toast('الرقم كان مستخدم — اتغير لـ '+v.no)}
  const im=freeInv(c,v);if(im)toast(im);
  HIST=null;ARC=null;await upsert(c,v,false,'ترجيع نسخة '+lbl);if(!im)toast('اترجعت نسخة '+lbl)}
/* ===== محرك النماذج ===== */
function getP(o,p){return p.split('.').reduce((a,k)=>a==null?a:a[k],o)}
function setP(o,p,v){const ks=p.split('.');let a=o;for(let i=0;i<ks.length-1;i++){if(a[ks[i]]==null)a[ks[i]]=/^\d+$/.test(ks[i+1])?[]:{};a=a[ks[i]]}a[ks[ks.length-1]]=v}
function fi(label,p,o){o=o||{};const v=getP(F.d,p);let val=v==null?'':v;if(o.date)val=String(val).charAt(0)==='!'?String(val).slice(1):E.dmy(val);
  return '<div class="f'+(o.full?' full':'')+'"><label>'+label+'</label><div class="in'+(o.bad?' bad':'')+'"><input '+(o.date?'data-date="1" inputmode="numeric" placeholder="يوم/شهر/سنة" ':o.txt?'class="txt" ':'inputmode="decimal" ')+'data-p="'+p+'" value="'+esc(val)+'"'+(o.rr?' data-rr="1"':'')+(o.list?' list="'+o.list+'"':'')+'>'+(o.u?'<span class="u">'+o.u+'</span>':'')+'</div>'+(o.hint?'<div class="hint">'+o.hint+'</div>':'')+'</div>'}
function fs(label,p,opts,o){o=o||{};return '<div class="f'+(o.full?' full':'')+'"><label>'+label+'</label><select class="sel" data-p="'+p+'" data-rr="1"'+(o.newType?' data-new="'+o.newType+'"':'')+'>'+opt(opts,getP(F.d,p),o.ph==null?'— اختار —':o.ph)+(o.newType?'<option value="__new">+ جديد…</option>':'')+'</select>'+(o.hint?'<div class="hint">'+o.hint+'</div>':'')+'</div>'}
function fseg(label,p,opts,o){const v=getP(F.d,p);return '<div class="f'+((o||{}).half?'':' full')+'"><label>'+label+'</label><div class="seg in2">'+opts.map(x=>'<button type="button" data-fset="'+p+'" data-v="'+x[0]+'" class="'+(String(v)===String(x[0])?'on':'')+'">'+x[1]+'</button>').join('')+'</div></div>'}
function sec(t){return '<div class="sec">'+t+'</div>'}
function openForm(spec){F=spec;F.d=JSON.parse(JSON.stringify(spec.rec));F.isNew=!spec.rec.id;drawForm();$('#sheet').hidden=false;document.body.classList.add('modal');$('#sheet').scrollTop=0}
function closeForm(){const st=F&&F.staleRender;F=null;clearTimeout(DRAFT_T);Store.meta('draft',null).catch(()=>{});if(window.__needReload&&!window.__rl){window.__rl=1;setTimeout(()=>location.reload(),150)}if(st)setTimeout(render,0);$('#sheet').hidden=true;$('#sheet').innerHTML='';document.body.classList.remove('modal')}
function drawForm(){const sc=$('#sheet').scrollTop;$('#sheet').innerHTML='<div class="sh"><div class="shb"><button class="btn sm ghost" data-act="fclose">إلغاء</button><h2>'+F.title+'</h2><button class="btn sm pri" data-act="fsave">حفظ</button></div>'+
  '<div class="shc"><div class="grid">'+F.body(F.d)+(!F.isNew&&LOGC.indexOf(F.coll)>=0&&F.d.edits&&F.d.edits.length?'<div class="f full">'+enote(F.d)+'</div>':'')+'</div><div id="fsum">'+(F.summary?F.summary(F.d):'')+'</div><div id="ferr"></div>'+
  '<div class="actions a2"><button class="btn pri" data-act="fsave">حفظ</button>'+(!F.isNew&&F.del?'<button class="btn danger" data-act="fdel">حذف</button>':'<button class="btn ghost" data-act="fclose">إلغاء</button>')+'</div>'+(!F.isNew&&F.coll&&F.d.id?'<button class="btn ghost wide" data-act="fhist">سجل التعديلات</button>':'')+'</div></div>';$('#sheet').scrollTop=sc;if(F&&F.coll==='purchases')phStatus()}
function liveSum(){if(F&&F.live)F.live(F.d);if(F&&F.summary)$('#fsum').innerHTML=F.summary(F.d);$('#ferr').innerHTML=''}
function dateOk(v){return /^\d{4}-\d{2}-\d{2}$/.test(v||'')}
function lineBox(title,arrP,cols,tpl,addTxt){const L=getP(F.d,arrP)||[];return '<div class="f full lines"><label>'+title+'</label>'+L.map((l,i)=>'<div class="ln">'+cols(l,i,arrP+'.'+i)+'<button type="button" class="x" data-ldel="'+arrP+'.'+i+'" aria-label="حذف">×</button></div>').join('')+'<button type="button" class="btn ghost wide" data-ladd="'+arrP+'" data-tpl=\''+esc(JSON.stringify(tpl))+'\'>'+addTxt+'</button></div>'}
function lsel(p,opts,ph,o){return '<select class="sel" data-p="'+p+'" data-rr="1"'+(o&&o.newType?' data-new="'+o.newType+'"':'')+'>'+opt(opts,getP(F.d,p),ph||'— اختار —')+(o&&o.newType?'<option value="__new">+ جديد…</option>':'')+'</select>'}
function lin(p,ph,o){o=o||{};let v=getP(F.d,p);if(o.date)v=v==null||v===''?'':String(v).charAt(0)==='!'?String(v).slice(1):E.dmy(v);return '<label class="li"><span>'+ph+'</span><input '+(o.date?'data-date="1" inputmode="numeric" placeholder="يوم/شهر/سنة" ':o.ltr?'class="txt ltr" dir="ltr" autocapitalize="characters" autocomplete="off" ':o.txt?'class="txt" ':'inputmode="decimal" ')+'data-p="'+p+'" value="'+esc(v==null?'':v)+'"'+(o.list?' list="'+o.list+'"':'')+(o.rr?' data-rr="1"':'')+'></label>'}
function sumBox(rows){return '<div class="fsum">'+rows.filter(Boolean).map(r=>'<div class="'+(r[2]||'')+'"><span>'+r[0]+'</span><b class="num">'+r[1]+'</b></div>').join('')+'</div>'}
function tmpCompute(c,rec){const D2={};E.COLLS.forEach(k=>D2[k]=D[k]);D2[c]=D[c].filter(x=>x.id!==rec.id).concat([Object.assign({},rec,{id:rec.id||'__draft',createdAt:rec.createdAt||'9999'})]);return{C:E.compute(D2),id:rec.id||'__draft'}}

/* ----- النماذج ----- */
const FORMS={};
/* ===== v1.4.0: نوع الشراء (خام جاهز بالشكاير / فراولة فريش للتصنيع) وصور كارتة الميزان ===== */
const isFreshP=id=>{const p=get('purchases',id);return !!(p&&p.ptype==='fresh')};
const freshRun=d=>{const L=(d.inputs||[]).filter(i=>i.purchaseId);return L.length>0&&L.every(i=>isFreshP(i.purchaseId))};
function photosBox(d){const L=d.photos||[],act=L.filter(x=>!x.arch),arch=L.filter(x=>x.arch);
  const one=(x,back)=>'<span class="ph'+(x.arch?' arch':'')+'"><button type="button" class="phb" data-ph="open" data-pid="'+esc(x.id)+'"><img src="'+esc(x.th)+'" alt="كارتة الميزان"></button>'+(back?'<button type="button" class="phx" data-ph="back" data-pid="'+esc(x.id)+'" aria-label="رجّع">↺</button>':'<button type="button" class="phx" data-ph="hide" data-pid="'+esc(x.id)+'" aria-label="إخفاء">×</button>')+'<small data-phst="'+esc(x.id)+'"></small></span>';
  return '<div class="f full phbox"><label>صور كارتة الميزان</label><div class="phs">'+(act.length?act.map(x=>one(x)).join(''):'<span class="mut sm">لسه مفيش صور</span>')+'</div>'+
    (L.length<ATT.MAXN?'<div class="quick q2"><button type="button" class="btn" data-ph="cam">📷 تصوير الكارتة</button><button type="button" class="btn" data-ph="pick">🖼 من المعرض</button></div>':'<div class="hint">وصلت للحد الأقصى ('+ATT.MAXN+' صورة)</div>')+
    '<input type="file" id="phCam" accept="image/*" capture="environment" hidden><input type="file" id="phPick" accept="image/*" multiple hidden>'+
    (arch.length?'<div class="hint">'+arch.length+' صورة مخفية (محفوظة في سجل التعديلات وعلى السحابة) <button type="button" class="btn sm ghost" data-ph="arch">'+(F&&F.showArch?'إخفاء':'إظهار')+'</button></div>'+(F&&F.showArch?'<div class="phs">'+arch.map(x=>one(x,true)).join('')+'</div>':''):'')+
    '<div class="hint">الصور بتترفع على السحابة (خاصة، من غير رابط عام) وبتتضغط الأول. مش بتظهر في أي مستند للعميل أو المورد.</div></div>'}
function phStatus(){if(!F||!window.ATT)return;document.querySelectorAll('[data-phst]').forEach(async el=>{const q=await ATT.isQueued(el.dataset.phst);el.textContent=q?(SYNC&&SYNC.enabled?'مستنية رفع':'على الجهاز بس'):'✓'})}
function phViewer(id){const x=((F&&F.d.photos)||[]).find(y=>y.id===id);if(!x)return;let w=document.getElementById('phv');if(!w){w=document.createElement('div');w.id='phv';document.body.appendChild(w)}
  w.innerHTML='<div class="phvb"><button type="button" class="btn sm" data-ph="close">إغلاق</button><span class="mut" id="phvm">بيحمّل الصورة كاملة…</span></div><img id="phvi" alt="كارتة الميزان" src="'+esc(x.th)+'">';w.hidden=false;
  ATT.url(id).then(u=>{const i=document.getElementById('phvi');if(i){i.src=u;document.getElementById('phvm').textContent=(x.w||'')+'×'+(x.h||'')+' · '+(x.bytes?Math.round(x.bytes/1024)+' ك.ب':'')}}).catch(e=>{const m=document.getElementById('phvm');if(m)m.textContent=(e&&e.message||'تعذر فتح الصورة')+' — دي الصورة المصغرة'})}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-ph]');if(!b)return;const a=b.dataset.ph;
  if(a==='cam'){document.getElementById('phCam').click();return}if(a==='pick'){document.getElementById('phPick').click();return}
  if(a==='close'){const w=document.getElementById('phv');if(w){w.hidden=true;w.innerHTML=''}return}
  if(!F)return;if(a==='open'){phViewer(b.dataset.pid);return}
  if(a==='arch'){F.showArch=!F.showArch;drawForm();return}
  if(a==='hide'){if(!await ask('تخفي الصورة دي من الفاتورة؟ مش بتتمسح: بتفضل محفوظة في سجل التعديلات وعلى السحابة وتقدر تظهرها تاني.'))return;const x=(F.d.photos||[]).find(y=>y.id===b.dataset.pid);if(x){x.arch=true;x.archAt=new Date().toISOString();drawForm()}return}
  if(a==='back'){const x=(F.d.photos||[]).find(y=>y.id===b.dataset.pid);if(x){delete x.arch;delete x.archAt;drawForm()}}});
document.addEventListener('change',async e=>{const el=e.target;if(el.id!=='phCam'&&el.id!=='phPick')return;const fl=Array.from(el.files||[]);el.value='';if(!F||F.coll!=='purchases'||!fl.length)return;
  F.d.photos=F.d.photos||[];let k=0;for(const f of fl){if(F.d.photos.length>=ATT.MAXN){toast('وصلت للحد الأقصى للصور');break}
    toast('بيضغط الصورة…');try{const ref=await ATT.add(f,{coll:'purchases',rec:F.d.id||''});F.d.photos.push(ref);k++}catch(err){toast('الصورة دي مش اتقرت — جرّب تاني')}}
  if(k){drawForm();toast('اتضافت '+k+' صورة — هتتحفظ مع الفاتورة')}});
FORMS.purchase=function(rec){const s=S();rec=rec||{date:today(),no:nextNo('purchases'),varietyId:(D.varieties[0]||{}).id,factoryId:(D.factories[0]||{}).id,sackKg:s.sackKg||25,disc:''};if(rec.ptype!=='fresh')rec=Object.assign({},rec,{ptype:''});
  return{title:rec.id?'فاتورة خام #'+rec.no:'فاتورة شراء خام',coll:'purchases',rec,del:true,
  prep:d=>{if(!d.ptype)delete d.ptype;if(d.ptype==='fresh'&&(d.sacks==null||String(d.sacks).trim()===''))delete d.sackKg;if(Array.isArray(d.photos)&&!d.photos.length)delete d.photos;return d},
  body:d=>fseg('نوع الشراء','ptype',[['','خام جاهز (بالشكاير)'],['fresh','فراولة فريش للتصنيع']])+fi('التاريخ','date',{date:1})+fi('رقم الفاتورة','no',{})+fs('المورد','supplierId',parties(['raw']).map(p=>[p.id,p.name]),{full:1,newType:'raw'})+fs('الصنف','varietyId',varOpts(),{newType:'variety'})+fs('المصنع (رايح فين)','factoryId',facOpts(),{newType:'factory'})+
    sec('ميزان البسكول')+fi('رقم العربية','plate',{txt:1})+fi('رقم تذكرة الميزان','ticketNo',{txt:1})+fi('الوزن الصافي (كجم)','net',{u:'كجم',hint:'صافي تذكرة الميزان — الخصم بيتحسب عليه'})+fi('خصم الميزان المتفق عليه','disc',{u:'%',hint:'الافتراضي من حساب المورد، وتقدر تغيره للفاتورة دي'})+fi('سعر الكيلو','price',{u:'ج/كجم'})+
    (d.ptype==='fresh'?sec('داخل التصنيع')+'<div class="hint full">فراولة فريش للتصنيع: مفيش عدد شكاير. وزن العربية الصافي على الميزان (بعد خصم الميزان المتفق عليه في الحساب) هو الخام الداخل للتشغيلة، والتشغيلة بتطلّع الصادر والفرزة والهالك بالكيلو وكنسبة منه.</div>':sec('الشكاير')+fi('عدد الشكاير','sacks',{})+fi('وزن الشيكارة','sackKg',{u:'كجم'}))+fi('رقم لوت المورد / الجودة','lotNo',{txt:1,hint:'مثلًا FS-2611-01 — للربط مع برنامج الجودة'})+fi('ملاحظات','notes',{txt:1})+photosBox(d),
  summary:d=>{const net=Math.max(n(d.net),0),dd=n(d.disc),pk=net*(1-dd/100),amt=pk*n(d.price);const x=d.id&&C.P[d.id];
    return sumBox([['الصافي على الميزان',f0(net)+' كجم'],dd?['خصم '+f2(dd)+'% = '+f1(net-pk)+' كجم','قيمته '+f2((net-pk)*n(d.price))+' ج']:null,['الوزن المحاسب عليه',f1(pk)+' كجم'],['قيمة الفاتورة',f2(amt)+' ج','big'],
      d.ptype==='fresh'?['داخل التصنيع (وزن الميزان)',f0(net)+' كجم']:n(d.sacks)?['متوسط الشيكارة',f2(net/n(d.sacks))+' كجم (المسجل '+f2(n(d.sackKg))+')']:null,x&&x.trans?['نقل محمّل على الفاتورة',f2(x.trans)+' ج']:null,x?['المستخدم في تشغيلات',f0(x.used)+' كجم — باقي '+f0(net-x.used)]:null])},
  validate:d=>{const e=[];if(!dateOk(d.date))e.push('التاريخ مكتوب غلط (يوم/شهر/سنة)');if(!d.supplierId)e.push('اختار المورد');if(!d.varietyId)e.push('اختار الصنف');if(!d.factoryId)e.push('اختار المصنع');
    const net=n(d.net);if(String(d.net==null?'':d.net).trim()===''||!(net>0))e.push('الوزن الصافي لازم أكبر من صفر');if(n(d.disc)<0||n(d.disc)>=100)e.push('خصم الميزان من 0 لأقل من 100%');if(!(n(d.price)>0))e.push('سعر الكيلو لازم أكبر من صفر');
    ['net','disc','price','sacks','sackKg'].forEach(k=>{if(String(d[k]==null?'':d[k]).trim()!==''&&!isFinite(E.parse(d[k])))e.push('رقم مكتوب غلط في خانة '+k)});
    if(d.id&&C.P[d.id]&&C.P[d.id].used>net+1e-6)e.push('الصافي أقل من المستخدم في التشغيلات ('+f0(C.P[d.id].used)+' كجم)');
    if(d.id&&C.P[d.id]&&C.P[d.id].uses.some(u=>{const r=get('runs',u.runId);return r&&r.varietyId!==d.varietyId}))e.push('الفاتورة داخلة في تشغيلة صنف تاني — مينفعش تغير الصنف');return e},
  onChange:(d,p)=>{if(p==='supplierId'){const sp=get('parties',d.supplierId);if(sp&&sp.disc!=null&&sp.disc!=='')d.disc=sp.disc}},
  after:rec=>{const x=C.P[rec.id];if(x&&x.remain>0.5){setNext({t:'فاتورة خام #'+rec.no+' اتسجلت — باقي '+f0(x.remain)+' كجم مستني تشغيل',b:'شغّلها دلوقتي',k:'run',pid:rec.id});render()}},
  canDel:d=>{const x=C.P[d.id];if(x&&x.used>0)return 'الفاتورة داخلة في تشغيلة، شيلها من التشغيلة الأول';if(D.transports.some(t=>(t.purchaseIds||[]).indexOf(d.id)>=0))return 'الفاتورة مربوطة بنقلة، عدّل النقلة الأول';return ''}}};
FORMS.transport=function(rec){rec=rec||{date:today(),no:nextNo('transports'),purchaseIds:[],mode:'p'};if(!rec.mode)rec.mode=rec.runId&&!(rec.purchaseIds||[]).length?'r':'p';
  return{title:rec.id?'نقل #'+rec.no:'نقلة جديدة',coll:'transports',rec,del:true,
  body:d=>{const sel=d.purchaseIds||[];const srt=D.purchases.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));const ps=srt.slice(0,60).concat(srt.slice(60).filter(p=>sel.indexOf(p.id)>=0));
    return fi('التاريخ','date',{date:1})+fi('رقم','no',{})+fs('مورد النقل','transporterId',parties(['transport']).map(p=>[p.id,p.name]),{full:1,newType:'transport'})+fi('المبلغ','amount',{u:'ج'})+fi('رقم العربية / السواق','plate',{txt:1})+
    fseg('النقلة دي تتحمل على','mode',[['p','فواتير خام'],['r','تشغيلة (تكلفة مشتركة)']])+
    (d.mode==='r'?fs('التشغيلة','runId',D.runs.map(r=>[r.id,runLabel(r)]),{full:1}):'<div class="f full"><label>الفواتير (المبلغ بيتوزع على صافي وزنها)</label><div class="checks">'+(ps.length?ps.map(p=>'<label class="chk"><input type="checkbox" data-chk="purchaseIds" value="'+p.id+'"'+((d.purchaseIds||[]).indexOf(p.id)>=0?' checked':'')+'> '+esc(purchLabel(p))+'</label>').join(''):'<div class="mut">مفيش فواتير خام.</div>')+'</div></div>')+fi('ملاحظات','notes',{txt:1,full:1})},
  summary:d=>{if(d.mode==='r')return sumBox([['تكلفة مشتركة على التشغيلة',f2(n(d.amount))+' ج']]);const ids=d.purchaseIds||[];const tot=ids.reduce((a,id)=>a+((C.P[id]||{}).net||0),0);
    return sumBox(ids.map(id=>{const p=get('purchases',id),x=C.P[id];return p?['#'+p.no+' '+name('parties',p.supplierId),f2(tot?n(d.amount)*x.net/tot:0)+' ج = '+f3(tot?n(d.amount)/tot:0)+' ج/كجم']:null}))},
  validate:d=>{const e=[];if(!dateOk(d.date))e.push('التاريخ مكتوب غلط');if(!d.transporterId)e.push('اختار مورد النقل');if(!(n(d.amount)>0))e.push('المبلغ لازم أكبر من صفر');
    if(d.mode==='r'&&!d.runId)e.push('اختار التشغيلة');if(d.mode!=='r'&&!(d.purchaseIds||[]).length)e.push('اختار فاتورة خام واحدة على الأقل');return e},
  prep:d=>{if(d.mode==='r')d.purchaseIds=[];else d.runId='';return d}}};
function f3(x){return fm(x,3)}
FORMS.payment=function(rec,o){o=o||{};rec=rec||{date:today(),no:nextNo('payments'),dir:o.dir||'out',method:'transfer',cur:'EGP',rate:S().usdRate,partyId:o.party||''};
  return{title:rec.id?(rec.dir==='in'?'تحصيل #':'دفعة #')+rec.no:'دفعة / تحصيل',coll:'payments',rec,del:true,
  body:d=>{const L=d.dir==='in'?parties(CUST).concat(parties(SUPT)):parties(SUPT).concat(parties(CUST));
    return fseg('النوع','dir',[['out','دفعة لمورد'],['in','تحصيل من عميل']])+fi('التاريخ','date',{date:1})+fi('رقم','no',{})+fs(d.dir==='in'?'العميل':'المورد','partyId',L.map(p=>[p.id,E.PTYPES[p.type]+': '+p.name]),{full:1})+
    fseg('طريقة الدفع','method',[['transfer','تحويل بنكي'],['cash','كاش']])+fseg('العملة','cur',[['EGP','جنيه'],['USD','دولار']],{half:1})+(d.cur==='USD'?fi('سعر الدولار','rate',{u:'ج'}):'')+fi('المبلغ','amount',{u:d.cur==='USD'?'$':'ج'})+fi('رقم التحويل / المرجع','ref',{txt:1})+fi('ملاحظات','notes',{txt:1,full:1})},
  summary:d=>{if(!d.partyId)return '';const b=(C.BAL[d.partyId]||{bal:0}).bal;let old=0;if(d.id){const x=get('payments',d.id);if(x)old=(x.dir==='in'?1:-1)*n(x.amount)*(x.cur==='USD'?n(x.rate):1)}
    const before=b+old,a=n(d.amount)*(d.cur==='USD'?n(d.rate):1),after=before+(d.dir==='in'?-a:a);
    return sumBox([d.cur==='USD'?['بالجنيه',f2(a)+' ج']:null,['الرصيد قبل',balTxt(before)],['الرصيد بعد',balTxt(after),'big']])},
  validate:d=>{const e=[];if(!dateOk(d.date))e.push('التاريخ مكتوب غلط');if(!d.partyId)e.push('اختار الحساب');if(!(n(d.amount)>0))e.push('المبلغ لازم أكبر من صفر');if(d.cur==='USD'&&!(n(d.rate)>0))e.push('اكتب سعر الدولار');return e}}};
FORMS.supplyIn=function(rec){rec=rec||{date:today(),no:nextNo('supplyIn'),locId:(D.factories[0]||{}).id,lines:[{itemId:'',qty:'',price:''}]};
  return{title:rec.id?'فاتورة مستلزمات #'+rec.no:'شراء مستلزمات',coll:'supplyIn',rec,del:true,
  body:d=>fi('التاريخ','date',{date:1})+fi('رقم','no',{})+fs('مورد المستلزمات','supplierId',parties(['supply']).map(p=>[p.id,p.name]),{full:1,newType:'supply'})+fs('المخزن (المكان)','locId',facOpts(),{newType:'factory'})+fi('رقم فاتورة المورد','invNo',{txt:1})+
    lineBox('الأصناف','lines',(l,i,p)=>lsel(p+'.itemId',itemOpts(),'الصنف',{newType:'item'})+lin(p+'.qty','الكمية')+lin(p+'.price','سعر الوحدة')+'<span class="lt num">'+f2(n(l.qty)*n(l.price))+'</span>',{itemId:'',qty:'',price:''},'+ صنف')+fi('ملاحظات','notes',{txt:1,full:1}),
  summary:d=>sumBox([['إجمالي الفاتورة',f2((d.lines||[]).reduce((a,l)=>a+n(l.qty)*n(l.price),0))+' ج','big']]),
  validate:d=>{const e=[];if(!dateOk(d.date))e.push('التاريخ مكتوب غلط');if(!d.supplierId)e.push('اختار المورد');if(!d.locId)e.push('اختار المخزن');if(!(d.lines||[]).length)e.push('ضيف صنف');
    (d.lines||[]).forEach((l,i)=>{if(!l.itemId)e.push('سطر '+(i+1)+': اختار الصنف');if(!(n(l.qty)>0))e.push('سطر '+(i+1)+': الكمية');if(!(n(l.price)>=0)||String(l.price).trim()==='')e.push('سطر '+(i+1)+': السعر')});return e}}};
FORMS.transfer=function(rec){rec=rec||{date:today(),no:nextNo('transfers'),lines:[{itemId:'',qty:''}]};
  return{title:rec.id?'تحويل #'+rec.no:'تحويل مستلزمات',coll:'transfers',rec,del:true,
  body:d=>fi('التاريخ','date',{date:1})+fi('رقم','no',{})+fs('من مخزن','fromId',facOpts(),{newType:'factory'})+fs('إلى مخزن','toId',facOpts(),{newType:'factory'})+
    lineBox('الأصناف','lines',(l,i,p)=>lsel(p+'.itemId',itemOpts(),'الصنف',{newType:'item'})+lin(p+'.qty','الكمية')+'<span class="lt">الرصيد '+N(f0(l.itemId&&d.fromId?(C.SUP[l.itemId].loc[d.fromId]||0):0))+'</span>',{itemId:'',qty:''},'+ صنف'),
  validate:d=>{const e=[];if(!dateOk(d.date))e.push('التاريخ مكتوب غلط');if(!d.fromId||!d.toId)e.push('اختار المخزنين');if(d.fromId&&d.fromId===d.toId)e.push('المخزنين لازم يختلفوا');
    (d.lines||[]).forEach((l,i)=>{if(!l.itemId)e.push('سطر '+(i+1)+': اختار الصنف');if(!(n(l.qty)>0))e.push('سطر '+(i+1)+': الكمية')});return e},
  confirm:d=>{const t=tmpCompute('transfers',d);const w=t.C.warns.filter(x=>x.type==='transfer'&&x.id===t.id);return w.length?'الرصيد مش كفاية في مخزن '+name('factories',d.fromId)+':\n'+w.map(x=>'• '+name('items',x.item)+': محتاج '+f0(x.need)+' والموجود '+f0(x.have)).join('\n')+'\nتحفظ برضه؟ (هيظهر في «محتاج مراجعة»)':''}}};
function estFields(pre){const v=getP(F.d,pre)||{};const L=esc(v.sizeLabel||'الفرزة');
  return sec('أرقام التقدير (من تكلفة المجمدات)')+fi('سعر كيلو الخام','%.inputs.price'.replace('%',pre),{u:'ج/كجم'})+fi('نسبة الهالك',pre+'.inputs.waste',{u:'%'})+fi('اسم الحجم/الفرزة',pre+'.sizeLabel',{txt:1})+fi('نسبة '+L,pre+'.inputs.over',{u:'%'})+fi('سعر كيلو '+L,pre+'.inputs.overPrice',{u:'ج/كجم'})+
  fi('صافي الحاوية',pre+'.inputs.tons',{u:'طن'})+fi('وزن الكرتونة',pre+'.inputs.carton',{u:'كجم'})+fi('حمولة النقلة',pre+'.inputs.truckLoad',{u:'طن'})+fi('سعر النقلة',pre+'.inputs.truckPrice',{u:'ج'})+fi('سعر الدولار',pre+'.inputs.usd',{u:'ج'})+
  lineBox('مستلزمات وبنود التقدير (ج للطن الصادر)',pre+'.supplies',(l,i,p)=>lin(p+'.name','البند',{txt:1})+lin(p+'.v','ج/طن'),{name:'',v:''},'+ بند')}
/* صرف المستلزمات وخدمات الحاوية تلقائي من الكراتين حسب مكونات التعبئة (BOM) في الإعدادات:
   لكل كرتونة × N + لكل باليت × N/120 + لكل حاوية × N/2400 (كسور بالتناسب)، من مخزن مصنع التشغيلة */
const BOMRAW=()=>{const b=E.bomOf(S());b.services=b.services.filter(v=>!isAgK(v.k));return b},BOM=()=>{const b=BOMRAW();b.services=b.services.concat(agentSvcs());return b},bomOn=()=>S().bomOn!==false;
function runCartons(d){return d.yieldBySupplier?(d.inputs||[]).reduce((a,l)=>a+n(l.cartons),0):n(d.cartons)}
function bomLines(){return BOM().lines.filter(l=>l.stage==='run'&&l.itemId&&get('items',l.itemId)&&n(l.qty)>0)}
function bomLine(k){return BOM().lines.find(l=>l.k===k)}
function bomSvcOf(k){return BOM().services.find(s=>s.k===k)}
function svcSkip(d,sv){let re=null;try{re=sv.match?new RegExp(sv.match):null}catch(x){}
  const m=(d.costs||[]).find(c=>!c.auto&&re&&re.test(String(c.name||'')));if(m)return 'متسجل يدوي في بند «'+m.name+'»';
  if(sv.itemId&&(d.supplies||[]).some(l=>!l.auto&&l.itemId===sv.itemId))return 'متصرف من المخزن كمستلزم يدوي';return ''}
function facParty(d){const f=name('factories',d.factoryId);if(!f)return '';const p=D.parties.find(x=>x.type==='service'&&String(x.name).indexOf(f)>=0);return p?p.id:''}
function syncAuto(d){if(!d.autoSup)return;const b=BOM(),ct=runCartons(d);d.bomSrc=b.src;
  const L=d.supplies||(d.supplies=[]),BL=bomLines();
  BL.forEach(bl=>{const q=E.bomQty(bl,ct,b);let l=L.find(x=>x.auto&&x.bk===bl.k);if(!l){l={itemId:bl.itemId,qty:0,locId:d.factoryId||'',auto:true,bk:bl.k};L.splice(L.filter(x=>x.auto).length,0,l)}if(!l.ovr){l.itemId=bl.itemId;l.qty=q;l.locId=d.factoryId||''}});
  for(let i=L.length-1;i>=0;i--){const l=L[i];if(l.auto&&!l.ovr&&!BL.some(x=>x.k===l.bk))L.splice(i,1)}
  const K=d.costs||(d.costs=[]),SV=b.services.filter(sv=>sv.stage==='run'&&n(sv.amount)>0);
  SV.forEach(sv=>{let c=K.find(x=>x.auto&&x.bk===sv.k);if(svcSkip(d,sv)){if(c&&!c.ovr)K.splice(K.indexOf(c),1);return}
    if(!c){c={name:sv.name,amount:0,partyId:sv.partyId||(sv.toFactory?facParty(d):''),auto:true,bk:sv.k};K.splice(K.filter(x=>x.auto).length,0,c)}
    if(!c.ovr){c.name=sv.name;c.amount=E.bomSvc(sv,ct,b);if(sv.toFactory&&!sv.partyId&&!c.pset)c.partyId=facParty(d)}});
  for(let i=K.length-1;i>=0;i--){const c=K[i];if(c.auto&&!c.ovr&&!SV.some(x=>x.k===c.bk&&!svcSkip(d,x)))K.splice(i,1)}}
function supAvail(d,itemId,loc){const s=C.SUP[itemId];let a=s?(s.loc[loc]||0):0;const o=d.id&&get('runs',d.id);if(o)(o.supplies||[]).forEach(l=>{if(l.itemId===itemId&&(l.locId||o.factoryId)===loc)a+=n(l.qty)});return a}
const q3=v=>N(fm(v,(String(+(+v).toFixed(3)).split('.')[1]||'').length));
function baseTxt(base,b,ct){const pp=n(b.perPal)||120,pc=n(b.perCont)||2400;return base==='pal'?['لكل باليت ('+pp+' كرتونة)',q3(ct/pp)+' باليت']:base==='cont'?['لكل حاوية ('+N(f0(pc))+' كرتونة)',q3(ct/pc)+' حاوية']:['لكل كرتونة',N(f0(ct))+' كرتونة']}
function supAutoTxt(d,l){const it=get('items',l.itemId)||{},bl=bomLine(l.bk)||{},b=BOM(),ct=runCartons(d),loc=l.locId||d.factoryId,av=supAvail(d,l.itemId,loc),q=n(l.qty),short=q>av+1e-9,bt=baseTxt(bl.base,b,ct);
  return '<span class="ab">تلقائي'+(l.ovr?' — متعدل يدوي':'')+'</span> <b>'+esc(it.name||'—')+'</b>'+(bl.note?' <span class="mut sm">'+esc(bl.note)+'</span>':'')+'<div class="sm">'+q3(n(bl.qty))+' '+esc(it.unit||'')+' '+bt[0]+' × '+bt[1]+' = <b>'+q3(q)+' '+esc(it.unit||'')+'</b> · من '+esc(name('factories',loc))+' · المتاح '+q3(av)+'</div>'+(short?'<div class="short">⚠ ناقص '+q3(q-av)+' '+esc(it.unit||'')+' — سجل فاتورة مستلزمات أو تحويل للمخزن ده</div>':'')}
function costAutoTxt(d,c){const sv=bomSvcOf(c.bk)||{},b=BOM(),ct=runCartons(d),bt=baseTxt(sv.base,b,ct);
  return '<span class="ab">تلقائي</span> <b>'+esc(c.name)+'</b>'+(c.partyId?' <span class="mut sm">على حساب '+esc(name('parties',c.partyId))+'</span>':'')+'<div class="sm">'+N(fm(n(sv.amount),n(sv.amount)%1?2:0))+' ج '+bt[0]+' × '+bt[1]+' = <b>'+N(f2(n(c.amount)))+' ج</b></div>'}
function bomHint(d){const b=BOM();return '<div class="hint">مستلزمات التشغيل بتتحسب لوحدها من عدد الكراتين حسب مكونات التعبئة ('+esc(b.src||'')+') — الباليتات والزوايا والستيكر الكبير والداتا لوجر والاسترتش بتتصرف عند التحميل للعميل؛ من مخزن '+esc(name('factories',d.factoryId)||'المصنع')+'. <button type="button" class="btn sm ghost" data-act="bomEdit">مكونات التعبئة</button></div>'}
function supBox(d){const L=d.supplies||[];let h='<div class="f full lines sups"><label>المستلزمات المصروفة من المخزن</label>';
  if(d.autoSup)h+=bomHint(d);
  else h+='<div class="hint">التشغيلة دي مسجلة يدوي. <button type="button" class="btn sm ghost" data-act="supAutoOn">احسبها تلقائي من الكراتين</button></div>';
  h+=L.map((l,i)=>{const p='supplies.'+i;
    if(l.auto&&!l.ovr)return '<div class="ln auto" data-sa="'+i+'"><div class="lt at">'+supAutoTxt(d,l)+'</div><button type="button" class="btn sm ghost" data-act="supOvr" data-i="'+i+'">تعديل يدوي</button></div>';
    const loc=l.locId||d.factoryId,av=l.itemId?supAvail(d,l.itemId,loc):0;
    return '<div class="ln'+(l.auto?' auto ovr':'')+'">'+(l.auto?'<span class="lt"><span class="ab">تلقائي — متعدل يدوي</span> <button type="button" class="btn sm ghost" data-act="supAuto" data-i="'+i+'">رجّعه تلقائي</button></span><span class="lt"><b>'+esc(name('items',l.itemId))+'</b></span>':lsel(p+'.itemId',itemOpts(),'الصنف',{newType:'item'}))+lin(p+'.qty','الكمية')+lsel(p+'.locId',facOpts(),'المخزن',{newType:'factory'})+
      '<span class="lt">المتاح '+q3(av)+' · '+N(f2(l.itemId?C.SUP[l.itemId].avg:0))+' ج'+(l.itemId&&n(l.qty)>av+1e-9?' <span class="short">⚠ ناقص '+q3(n(l.qty)-av)+'</span>':'')+'</span>'+(l.auto?'':'<button type="button" class="x" data-ldel="'+p+'" aria-label="حذف">×</button>')+'</div>'}).join('');
  return h+'<button type="button" class="btn ghost wide" data-ladd="supplies" data-tpl=\''+esc(JSON.stringify({itemId:'',qty:'',locId:d.factoryId||''}))+'\'>+ مستلزم</button></div>'}
function costBox(d){const K=d.costs||[],pp=parties(['service','transport','supply','raw']).map(x=>[x.id,x.name]);let h='<div class="f full lines costs">';
  if(d.autoSup){const sk=BOM().services.filter(sv=>sv.stage==='run'&&n(sv.amount)>0).map(sv=>[sv,svcSkip(d,sv)]).filter(x=>x[1]);
    h+='<div class="hint">خدمات التشغيل (لزق + رسم تعبئة المصنع) بتتحسب على الكرتونة تلقائي (تقدر تعدلها). خدمات الحاوية بتتحسب عند التحميل في فاتورة البيع.'+(sk.length?'<br>'+sk.map(x=>'• '+esc(x[0].name)+': '+esc(x[1])+' — مش هيتحسب تاني').join('<br>'):'')+'</div>'}
  h+=K.map((c,i)=>{const p='costs.'+i;
    if(c.auto&&!c.ovr)return '<div class="ln auto" data-ca="'+i+'"><div class="lt at">'+costAutoTxt(d,c)+'</div><button type="button" class="btn sm ghost" data-act="costOvr" data-i="'+i+'">تعديل يدوي</button></div>';
    return '<div class="ln'+(c.auto?' auto ovr':'')+'">'+(c.auto?'<span class="lt"><span class="ab">تلقائي — متعدل يدوي</span> <b>'+esc(c.name)+'</b> <button type="button" class="btn sm ghost" data-act="costAuto" data-i="'+i+'">رجّعه تلقائي</button></span>':lin(p+'.name','البند',{txt:1,list:'costCats'}))+lin(p+'.amount','المبلغ ج')+lsel(p+'.partyId',pp,'على حساب (اختياري)',{newType:'service'})+(c.auto?'':'<button type="button" class="x" data-ldel="'+p+'" aria-label="حذف">×</button>')+'</div>'}).join('');
  return h+'<button type="button" class="btn ghost wide" data-ladd="costs" data-tpl=\''+esc(JSON.stringify({name:'',amount:'',partyId:''}))+'\'>+ بند تكلفة</button></div>'}
/* ===== v1.2.5: مستلزمات وخدمات التحميل لكل حاوية (وحدات كاملة) — من مخزن مصنع التحميل ===== */
const loadLines=()=>BOM().lines.filter(l=>l.stage==='load'&&l.itemId&&get('items',l.itemId)&&n(l.qty)>0);
const loadSvcs=()=>BOM().services.filter(v=>v.stage==='load'&&n(v.amount)>0);
function lineCtn(l){const r=get('runs',l.runId);const ck=n(r&&r.cartonKg)||n(S().cartonKg)||10;return Math.round(n(l.tons)*1000/ck*1000)/1000}
function loadSkip(d,l,sv){if(sv.agent){const e=(d.expenses||[]).find(e=>e.partyId===sv.partyId&&/عمول/.test(String(e.name||'')));return e?'متسجلة يدوي في مصروف البيع «'+e.name+'»':''}let re=null;try{re=sv.match?new RegExp(sv.match):null}catch(x){}
  const m=(d.expenses||[]).find(e=>re&&re.test(String(e.name||'')));if(m)return 'متسجل يدوي في مصروف البيع «'+m.name+'»';
  const r=get('runs',l.runId);if(r&&re){const c=(r.costs||[]).find(c=>!c.auto&&re.test(String(c.name||'')));if(c)return 'متسجل يدوي في تكاليف تشغيلة #'+r.no+' «'+c.name+'»'}return ''}
function loadSupSkip(l,bl){const r=get('runs',l.runId);if(r&&(r.supplies||[]).some(x=>!x.auto&&x.itemId===bl.itemId))return 'متصرف يدوي في تشغيلة #'+r.no;return ''}
function syncLoad(d){if(d.kind==='farz'||!d.cont)return;const b=BOM(),full=!!d.autoLoad,saved=!!(d.id&&get('sales',d.id));
  if(!full&&saved&&!(d.lines||[]).some(l=>l.ld&&l.ld.ag))return;/* فاتورة قديمة من غير تحميل: مابتتغيرش لوحدها */
  const LL=full?loadLines():[],SV=full?loadSvcs():loadSvcs().filter(v=>v.agent);
  (d.lines||[]).forEach(l=>{const ld=l.ld||(l.ld={locId:'',sup:[],svc:[]});ld.sup=ld.sup||[];ld.svc=ld.svc||[];const r=get('runs',l.runId);
    if(!ld.locSet)ld.locId=r?r.factoryId:'';const N=lineCtn(l);
    LL.forEach(bl=>{let x=ld.sup.find(z=>z.auto&&z.k===bl.k);if(loadSupSkip(l,bl)){if(x&&!x.ovr)ld.sup.splice(ld.sup.indexOf(x),1);return}
      if(!x){x={k:bl.k,itemId:bl.itemId,qty:0,auto:true};ld.sup.splice(ld.sup.filter(z=>z.auto).length,0,x)}if(!x.ovr){x.itemId=bl.itemId;x.qty=E.bomLoadQty(bl,N,b)}});
    for(let i=ld.sup.length-1;i>=0;i--){const x=ld.sup[i];if(x.auto&&!x.ovr&&!LL.some(bl=>bl.k===x.k&&!loadSupSkip(l,bl)))ld.sup.splice(i,1)}
    const frozen=ld.ag;SV.forEach(sv=>{if(sv.agent&&frozen)return;let c=ld.svc.find(z=>z.auto&&z.k===sv.k);if(loadSkip(d,l,sv)){if(c&&!c.ovr)ld.svc.splice(ld.svc.indexOf(c),1);return}
      if(!c){c={k:sv.k,name:sv.name,amount:0,partyId:sv.partyId||'',auto:true};ld.svc.splice(ld.svc.filter(z=>z.auto).length,0,c)}if(!c.ovr){c.name=sv.name;c.amount=E.bomLoadSvc(sv,N,b)}});
    for(let i=ld.svc.length-1;i>=0;i--){const c=ld.svc[i];if(frozen&&String(c.k).indexOf('ag:')===0)continue;if(c.auto&&!c.ovr&&!SV.some(sv=>sv.k===c.k&&!loadSkip(d,l,sv)))ld.svc.splice(i,1)}})}
function loadAvail(d,li,itemId,loc){const s=C.SUP[itemId];let a=s?(s.loc[loc]||0):0;const o=d.id&&get('sales',d.id);
  if(o)(o.lines||[]).forEach(l=>{const ld=l.ld;if(!ld)return;const r=get('runs',l.runId)||{};if((ld.locId||r.factoryId)!==loc)return;(ld.sup||[]).forEach(x=>{if(x.itemId===itemId)a+=n(x.qty)})});
  (d.lines||[]).slice(0,li).forEach(l=>{const ld=l.ld;if(!ld)return;const r=get('runs',l.runId)||{};if((ld.locId||r.factoryId)!==loc)return;(ld.sup||[]).forEach(x=>{if(x.itemId===itemId)a-=n(x.qty)})});return a}
function loadSupTxt(d,li,j){const l=d.lines[li],x=l.ld.sup[j],it=get('items',x.itemId)||{},bl=BOM().lines.find(z=>z.k===x.k)||{},b=BOM(),N=lineCtn(l),loc=l.ld.locId,av=loadAvail(d,li,x.itemId,loc),q=n(x.qty),short=q>av+1e-9;
  const how=bl.base==='pal'?(n(bl.qty)!==1?q3(n(bl.qty))+' × ':'')+'⌈'+q3(N)+' كرتونة ÷ '+(n(b.perPal)||120)+'⌉ = '+E.loadPal(N,b)+' باليت':bl.base==='ctn'?q3(n(bl.qty))+' لكل كرتونة × '+q3(N):'لكل حاوية';
  return '<span class="ab">تلقائي'+(x.ovr?' — متعدل يدوي':'')+'</span> <b>'+esc(it.name||'—')+'</b> = <b>'+q3(q)+' '+esc(it.unit||'')+'</b><div class="sm">'+how+' · المتاح '+q3(av)+'</div>'+(short?'<div class="short">⚠ ناقص '+q3(q-av)+' '+esc(it.unit||'')+'</div>':'')}
function loadSvcTxt(d,li,j){const l=d.lines[li],c=l.ld.svc[j],sv=BOM().services.find(z=>z.k===c.k)||{};if(isAgK(c.k))return '<span class="ab">عمولة تلقائية</span> <b>'+esc(c.name)+'</b> = <b>'+N(f2(n(c.amount)))+' ج</b><div class="sm">للحاوية دي — بتنزل في حساب '+esc(name('parties',c.partyId))+' مع حفظ الفاتورة</div>';
  return '<span class="ab">تلقائي</span> <b>'+esc(c.name)+'</b> = <b>'+N(f2(n(c.amount)))+' ج</b>'+(c.partyId?' <span class="mut sm">على حساب '+esc(name('parties',c.partyId))+'</span>':'')+'<div class="sm">'+(sv.base==='pal'?N(f2(n(sv.amount)))+' ج لكل باليت':sv.base==='ctn'?N(f2(n(sv.amount)))+' ج لكل كرتونة':'لكل حاوية')+'</div>'}
function loadBox(d,li){const l=d.lines[li],ld=l.ld;if(!ld)return '';const p='lines.'+li+'.ld',SVk=loadSvcs().map(v=>[v,loadSkip(d,l,v)]).filter(x=>x[1]),SPk=loadLines().map(v=>[v,loadSupSkip(l,v)]).filter(x=>x[1]);
  let h='<div class="ldb"><div class="ldh">التحميل (داخلي — مش بيظهر للعميل) · '+lsel(p+'.locId',facOpts(),'مخزن التحميل',{newType:'factory'})+'</div>';
  h+=(ld.sup||[]).map((x,j)=>{const q=p+'.sup.'+j;if(x.auto&&!x.ovr)return '<div class="ln auto" data-ls="'+li+'.'+j+'"><div class="lt at">'+loadSupTxt(d,li,j)+'</div><button type="button" class="btn sm ghost" data-act="ldOvr" data-li="'+li+'" data-t="sup" data-j="'+j+'">تعديل يدوي</button></div>';
    return '<div class="ln auto ovr"><span class="lt"><span class="ab">تلقائي — متعدل يدوي</span> <b>'+esc(name('items',x.itemId))+'</b> <button type="button" class="btn sm ghost" data-act="ldAuto" data-li="'+li+'" data-t="sup" data-j="'+j+'">رجّعه تلقائي</button></span>'+lin(q+'.qty','الكمية')+'<span class="lt">المتاح '+q3(loadAvail(d,li,x.itemId,ld.locId))+'</span></div>'}).join('');
  h+=(ld.svc||[]).map((c,j)=>{const q=p+'.svc.'+j;if(c.auto&&!c.ovr)return '<div class="ln auto" data-lv="'+li+'.'+j+'"><div class="lt at">'+loadSvcTxt(d,li,j)+'</div><button type="button" class="btn sm ghost" data-act="ldOvr" data-li="'+li+'" data-t="svc" data-j="'+j+'">تعديل يدوي</button></div>';
    return '<div class="ln auto ovr"><span class="lt"><span class="ab">تلقائي — متعدل يدوي</span> <b>'+esc(c.name)+'</b> <button type="button" class="btn sm ghost" data-act="ldAuto" data-li="'+li+'" data-t="svc" data-j="'+j+'">رجّعه تلقائي</button></span>'+lin(q+'.amount','المبلغ ج')+lsel(q+'.partyId',parties(['agent','service','transport','supply']).map(x=>[x.id,x.name]),'على حساب (اختياري)',{newType:'service'})+'</div>'}).join('');
  if(SVk.length||SPk.length)h+='<div class="hint">'+SPk.concat(SVk).map(x=>'• '+esc(x[0].name||name('items',x[0].itemId))+': '+esc(x[1])+' — مش هيتحسب تاني').join('<br>')+'</div>';
  return h+'</div>'}
/* مكونات التعبئة (BOM) — بتتعدل من الإعدادات */
function bomCalc(b){const pc=n(b.perCont)||2400,tonC=1000/(n(S().cartonKg)||10),perT=pc/tonC;const up=l=>{const s=C.SUP[l.itemId];return n(l.price)||(s?s.avg:0)};
  const R={run:{rows:[],sup:0,svc:0},load:{rows:[],sup:0,svc:0}};
  b.lines.forEach(l=>{const it=get('items',l.itemId)||{name:'(صنف مش موجود)',unit:''},u=up(l),st=l.stage==='load'?'load':'run',qc=st==='load'?E.bomLoadQty(l,pc,b):E.bomQty(l,pc,b),v=qc*u;R[st].sup+=v;R[st].rows.push({t:'sup',l,name:it.name,unit:it.unit,u,qc,v,vt:v/perT})});
  b.services.forEach(sv=>{const st=sv.stage==='load'?'load':'run',v=st==='load'?E.bomLoadSvc(sv,pc,b):E.bomSvc(sv,pc,b);R[st].svc+=v;R[st].rows.push({t:'svc',l:sv,name:sv.name,v,vt:v/perT})});return{R,pc,perT,tonC}}
function bomTable(b){const {R,pc,perT,tonC}=bomCalc(b);const BL={ctn:'لكل كرتونة',pal:'لكل باليت',cont:'لكل حاوية'};
  const tb=(st,title,note)=>{const g=R[st];return '<h3 class="bomh">'+title+'</h3><div class="tw"><table class="t bom bom-'+st+'"><tr><th>البند</th><th>الأساس</th><th>الكمية / المبلغ</th><th>سعر الوحدة</th><th>للحاوية</th><th>قيمة الحاوية</th><th>للطن</th></tr>'+
    g.rows.map(z=>z.t==='sup'?'<tr><td>'+esc(z.name)+(z.l.note?' <span class="mut sm">'+esc(z.l.note)+'</span>':'')+'</td><td>'+BL[z.l.base]+'</td><td class="v">'+q3(n(z.l.qty))+' '+esc(z.unit)+'</td><td class="v">'+(z.u?f2(z.u):'-')+'</td><td class="v">'+q3(z.qc)+'</td><td class="v">'+f2(z.v)+'</td><td class="v">'+f2(z.vt)+'</td></tr>'
      :'<tr><td>'+esc(z.name)+(z.l.src?'<div class="mut sm">'+esc(z.l.src)+'</div>':'')+'</td><td>'+BL[z.l.base||'cont']+'</td><td class="v">'+f2(n(z.l.amount))+' ج</td><td></td><td></td><td class="v">'+f2(z.v)+'</td><td class="v">'+f2(z.vt)+'</td></tr>').join('')+
    '<tr class="tt"><td>الإجمالي</td><td></td><td></td><td></td><td></td><td class="v">'+f2(g.sup+g.svc)+'</td><td class="v">'+f2((g.sup+g.svc)/perT)+'</td></tr></table></div><div class="hint">'+note+'</div>'};
  const T=R.run.sup+R.run.svc+R.load.sup+R.load.svc;
  return tb('run','عند التشغيل (على تكلفة الكرتونة)','بيتصرف من مخزن مصنع التشغيلة بالتناسب مع عدد الكراتين.')+tb('load','عند التحميل للعميل (لكل حاوية — وحدات كاملة)','بيتصرف لكل حاوية في فاتورة البيع من مخزن مصنع التحميل: الباليتات = ⌈الكراتين ÷ '+(n(b.perPal)||120)+'⌉، الزوايا لكل باليت، والباقي لكل حاوية. بيدخل تكلفة التحميل وربحية البيع، مش تكلفة التشغيلة.')+
    '<div class="hint">الحاوية = '+N(f0(pc))+' كرتونة، والطن = '+f0(tonC)+' كرتونة. سعر الوحدة = سعر مكتوب في المكونات وإلا متوسط سعر المخزن. الإجمالي للحاوية: <b>'+N(f2(T))+' ج</b> · للطن: <b>'+N(f2(T/perT))+' ج</b></div>'}
function grpBox(arrP,stage,cols,tpl,addTxt){const L=getP(F.d,arrP)||[];return '<div class="f full lines">'+L.map((l,i)=>l.stage!==stage?'':'<div class="ln">'+cols(l,i,arrP+'.'+i)+'<button type="button" class="x" data-ldel="'+arrP+'.'+i+'" aria-label="حذف">×</button></div>').join('')+'<button type="button" class="btn ghost wide" data-ladd="'+arrP+'" data-tpl=\''+esc(JSON.stringify(tpl))+'\'>'+addTxt+'</button></div>'}
FORMS.bom=function(){const s=JSON.parse(JSON.stringify(S()));s.bom=BOMRAW();const BO=[['ctn','لكل كرتونة'],['pal','لكل باليت'],['cont','لكل حاوية']];
  const supC=(l,i,p)=>lsel(p+'.itemId',itemOpts(),'الصنف',{newType:'item'})+lsel(p+'.base',BO,'الأساس')+lin(p+'.qty','الكمية')+lin(p+'.price','سعر الوحدة ج (اختياري)')+lin(p+'.note','ملاحظة',{txt:1})+lsel(p+'.stage',[['run','عند التشغيل'],['load','عند التحميل']],'المرحلة');
  const svcC=(l,i,p)=>lin(p+'.name','البند',{txt:1})+lsel(p+'.base',BO,'الأساس')+lin(p+'.amount','المبلغ ج')+lsel(p+'.partyId',parties(['service','transport','supply','raw']).map(x=>[x.id,x.name]),l.toFactory?'على حساب (فاضي = حساب المصنع)':'على حساب (اختياري)',{newType:'service'})+lsel(p+'.stage',[['run','عند التشغيل'],['load','عند التحميل']],'المرحلة');
  return{title:'مكونات التعبئة (BOM)',coll:'settings',rec:s,
  body:d=>fi('المصدر','bom.src',{txt:1,full:1})+fi('كراتين الباليت','bom.perPal',{u:'كرتونة'})+fi('كراتين الحاوية','bom.perCont',{u:'كرتونة'})+
    sec('عند التشغيل — مستلزمات (من مخزن مصنع التشغيلة، بالتناسب)')+grpBox('bom.lines','run',supC,{k:'',stage:'run',itemId:'',base:'ctn',qty:'',price:''},'+ مستلزم تشغيل')+
    sec('عند التشغيل — خدمات (على تكلفة التشغيلة)')+grpBox('bom.services','run',svcC,{k:'',stage:'run',name:'',base:'ctn',amount:''},'+ خدمة تشغيل')+
    sec('عند التحميل — مستلزمات لكل حاوية (وحدات كاملة)')+grpBox('bom.lines','load',supC,{k:'',stage:'load',itemId:'',base:'cont',qty:'',price:''},'+ مستلزم تحميل')+
    sec('عند التحميل — خدمات لكل حاوية (على ربحية البيع)')+grpBox('bom.services','load',svcC,{k:'',stage:'load',name:'',base:'cont',amount:''},'+ خدمة تحميل')+'<div class="hint full">عمولات شراء المناديب (محمد شوقي، محمد عبد الحكم…) من شاشة «العمولات»، مش من هنا.</div>'+
    '<div class="f full">'+bomTable(d.bom)+'</div>',
  validate:d=>{const e=[],b=d.bom;if(!(n(b.perPal)>0))e.push('كراتين الباليت');if(!(n(b.perCont)>0))e.push('كراتين الحاوية');
    (b.lines||[]).forEach((l,i)=>{if(!l.itemId)e.push('مستلزم '+(i+1)+': اختار الصنف');if(!(n(l.qty)>0))e.push('مستلزم '+(i+1)+': الكمية');if(String(l.price==null?'':l.price).trim()!==''&&!(n(l.price)>=0))e.push('مستلزم '+(i+1)+': السعر غلط')});
    (b.services||[]).forEach((l,i)=>{if(!String(l.name||'').trim())e.push('خدمة '+(i+1)+': اسم البند');if(!(n(l.amount)>=0)||String(l.amount==null?'':l.amount).trim()==='')e.push('خدمة '+(i+1)+': المبلغ')});return e},
  live:d=>{},prep:d=>{(d.bom.lines||[]).forEach(l=>{if(!l.k)l.k=E.uid()});(d.bom.services||[]).forEach(l=>{if(!l.k)l.k=E.uid()});return d},after:()=>{toast('اتحفظت مكونات التعبئة — بتتطبق على التشغيلات الجديدة وأي تشغيلة تفتحها')}}};
function estSum(v){if(!v)return null;const r=E.fcCalc(v);return ['التكلفة المقدرة للطن',f0(r.total)+' ج','big']}
FORMS.run=function(rec){const s=S();if(!rec){const v=D.varieties[0];rec={date:today(),no:nextNo('runs'),factoryId:(D.factories[0]||{}).id,varietyId:v&&v.id,inputs:[{purchaseId:'',kg:''}],cartonKg:s.cartonKg||10,farzSackKg:s.sackKg||25,
    farzTemp:'',supplies:[],autoSup:bomOn(),costs:[],est:v?JSON.parse(JSON.stringify(v.est)):null}}
  if(rec.autoSup)syncAuto(rec);
  return{title:rec.id?'تشغيلة #'+rec.no:'تشغيلة جديدة',coll:'runs',rec,del:true,
  body:d=>{const avail=D.purchases.filter(p=>(C.P[p.id].remain>0.5||(d.inputs||[]).some(i=>i.purchaseId===p.id))&&(!d.varietyId||p.varietyId===d.varietyId)).map(p=>[p.id,purchLabel(p)+' — باقي '+f0(C.P[p.id].remain+((get('runs',d.id)||{inputs:[]}).inputs||[]).filter(i=>i.purchaseId===p.id).reduce((a,i)=>a+n(i.kg),0))]);
    const by=!!d.yieldBySupplier;const FR=!by&&freshRun(d)&&!n(d.farzSacks);if(F)F.lastFac=d.factoryId;if(d.autoSup)syncAuto(d);
    return fi('التاريخ','date',{date:1})+fi('رقم التشغيلة','no',{})+fs('المصنع','factoryId',facOpts(),{newType:'factory'})+fs('الصنف','varietyId',varOpts(),{newType:'variety'})+
    sec('الخام الداخل (من فواتير الشراء)')+'<label class="chk full"><input type="checkbox" data-bool="yieldBySupplier"'+(by?' checked':'')+'> الإنتاج متسجل لكل مورد لوحده (كراتين وشكاير فرزة لكل سطر)</label>'+
    lineBox('','inputs',(l,i,p)=>lsel(p+'.purchaseId',avail,'الفاتورة')+lin(p+'.kg','كجم خام')+(by?lin(p+'.cartons','كراتين')+lin(p+'.farzSacks','شكاير فرزة'):''),{purchaseId:'',kg:''},'+ سطر خام')+
    sec('الإنتاج')+(FR?'<div class="hint full">خام فريش للتصنيع: الخام الداخل = وزن العربية على الميزان. اكتب الكراتين والفرزة بالكيلو، والهالك بيطلع لوحده (وزن العربية − النهائي − الفرزة) مع النسبة من وزن العربية.</div>':'')+(by?'':fi('عدد الكراتين','cartons',{}))+fi('وزن الكرتونة الصافي','cartonKg',{u:'كجم'})+(by||FR?'':fi('شكاير الفرزة','farzSacks',{}))+(FR?'':fi('وزن شيكارة الفرزة','farzSackKg',{u:'كجم'}))+(by?'':fi(FR?'الفرزة (كجم)':'فرزة سايبة (مش في شكاير)','farzExtraKg',{u:'كجم'}))+
    fi('سعر فرزة مؤقت (اختياري)','farzTemp',{u:'ج/كجم',hint:S().farzMethod==='joint'?'مش محتاجه بطريقة التوزيع بالوزن':farzHint(d)})+
    sec('المستلزمات المصروفة من المخزن')+supBox(d)+
    sec('تكاليف التشغيل')+costBox(d)+
    '<details class="full est"'+(F.openEst?' open':'')+'><summary data-act="toggleEst">التكلفة المقدرة للتشغيلة دي (تتعدل) — '+(d.est?f0(E.fcCalc(d.est).total)+' ج/طن':'')+'</summary><div class="grid">'+(d.est?estFields('est'):'')+'<button type="button" class="btn ghost wide full" data-act="estReset">رجّع تقدير الصنف</button></div></details>'+
    fi('ملاحظات','notes',{txt:1,full:1})},
  summary:d=>{const t=tmpCompute('runs',d),x=t.C.R[t.id];if(!x)return '';
    const fr=freshRun(d);return sumBox([[fr?'خام داخل (وزن العربية)':'خام داخل',f0(x.rawKg)+' كجم'],[fr?'صادر (نهائي)':'نهائي',f0(x.fin)+' كجم ('+f1(x.yieldFin)+'%'+(fr?' من وزن العربية':'')+')'],['فرزة',f0(x.farz)+' كجم ('+f1(x.yieldFarz)+'%)'],['هالك (الفرق)',f0(x.waste)+' كجم ('+f1(x.yieldWaste)+'%)'],['إجمالي التكلفة',f0(x.total)+' ج'],
      ['تكلفة الطن الصادر',x.fin>0?f0(x.perTon)+' ج':'—','big']].concat(x.rows.map(s=>['• '+esc(s.name),f0(s.perTon)+' ج/طن'])).concat([x.cmp?['المقدر / الفرق',f0(x.cmp.eT)+' / '+(x.cmp.v>0?'+':'')+f0(x.cmp.v)]:null]))},
  validate:d=>{const e=[];if(!dateOk(d.date))e.push('التاريخ مكتوب غلط');if(!d.factoryId)e.push('اختار المصنع');if(!d.varietyId)e.push('اختار الصنف');
    const use={};(d.inputs||[]).forEach((l,i)=>{if(!l.purchaseId)e.push('سطر خام '+(i+1)+': اختار الفاتورة');if(!(n(l.kg)>0))e.push('سطر خام '+(i+1)+': الكمية');use[l.purchaseId]=(use[l.purchaseId]||0)+n(l.kg)});
    if(!(d.inputs||[]).length)e.push('ضيف الخام الداخل');
    const old={};const orec=d.id&&get('runs',d.id);if(orec)(orec.inputs||[]).forEach(i=>old[i.purchaseId]=(old[i.purchaseId]||0)+n(i.kg));
    Object.keys(use).forEach(pid=>{const x=C.P[pid];if(!x)return;const av=x.remain+(old[pid]||0);if(use[pid]>av+1e-6)e.push('فاتورة #'+get('purchases',pid).no+': المتاح '+f0(av)+' كجم بس')});
    (d.supplies||[]).forEach((l,i)=>{if(l.auto&&!l.ovr)return;if(!l.itemId)e.push('مستلزم '+(i+1)+': اختار الصنف');if(!(n(l.qty)>0))e.push('مستلزم '+(i+1)+(l.auto?' ('+name('items',l.itemId)+' — متعدل يدوي)':'')+': الكمية')});
    (d.costs||[]).forEach((l,i)=>{if(l.auto&&!l.ovr)return;if(!(n(l.amount)>0))e.push('بند تكلفة '+(i+1)+(l.auto?' ('+l.name+' — متعدل يدوي)':'')+': المبلغ')});
    if(!(n(d.cartonKg)>0))e.push('وزن الكرتونة لازم أكبر من صفر');if(!(n(d.farzSackKg)>0))e.push('وزن شيكارة الفرزة لازم أكبر من صفر');
    const t=tmpCompute('runs',d),x=t.C.R[t.id];x.errs.forEach(m=>{if(!/الفاتورة مش موجودة|الكمية لازم/.test(m))e.push(m)});
    if(d.id&&C.R[d.id]){const o=C.R[d.id];if(x.fin+1e-6<o.soldFin)e.push('الإنتاج النهائي ('+f0(x.fin)+' كجم) أقل من المباع منه ('+f0(o.soldFin)+' كجم) — عدّل المبيعات الأول');if(x.farz+1e-6<o.soldFarz)e.push('الفرزة ('+f0(x.farz)+' كجم) أقل من المباع منها ('+f0(o.soldFarz)+' كجم)')}if(String(d.farzTemp==null?'':d.farzTemp).trim()!==''&&!(E.parse(d.farzTemp)>=0))e.push('السعر المؤقت مكتوب غلط');return e},
  confirm:d=>{const t=tmpCompute('runs',d);const w=t.C.warns.filter(x=>x.type==='issue'&&x.run===t.id);return w.length?'المستلزمات المصروفة أكتر من الرصيد:\n'+w.map(x=>'• '+name('items',x.item)+' من '+name('factories',x.loc)+': محتاج '+f0(x.need)+' والموجود '+f0(x.have)).join('\n')+'\nتحفظ برضه؟ (هيظهر في «محتاج مراجعة» لحد ما تسجل فاتورة الشراء أو التحويل)':''},
  onChange:(d,p)=>{{const m=/^inputs\.(\d+)\.purchaseId$/.exec(p);const l=m&&d.inputs[+m[1]];if(l&&l.purchaseId&&isFreshP(l.purchaseId)&&(l.kg===''||l.kg==null)){const x=C.P[l.purchaseId];const mine=((get('runs',d.id)||{inputs:[]}).inputs||[]).filter(i=>i.purchaseId===l.purchaseId).reduce((a,i)=>a+n(i.kg),0);const other=(d.inputs||[]).filter(i=>i!==l&&i.purchaseId===l.purchaseId).reduce((a,i)=>a+n(i.kg),0);const av=x?Math.round((x.remain+mine-other)*100)/100:0;if(av>0)l.kg=av}}
    if(p==='varietyId'){const v=get('varieties',d.varietyId);if(v)ask('تحط التكلفة المقدرة بتاعة '+v.name+'؟').then(ok=>{if(ok&&F&&F.d===d&&d.varietyId===v.id){d.est=JSON.parse(JSON.stringify(v.est));drawForm()}})}
    if(p==='factoryId'){(d.supplies||[]).forEach(l=>{if((!l.auto||l.ovr)&&(!l.locId||l.locId===(F&&F.lastFac)))l.locId=d.factoryId});if(F)F.lastFac=d.factoryId}
    {const m=/^costs\.(\d+)\.partyId$/.exec(p);if(m&&d.costs[+m[1]])d.costs[+m[1]].pset=true}
    if(d.autoSup&&(p==='factoryId'||p==='cartons'||p==='yieldBySupplier'||/^inputs\.\d+\.cartons$/.test(p)||/^supplies\.\d+\.itemId$/.test(p)))syncAuto(d)},
  live:d=>{if(!d.autoSup)return;document.querySelectorAll('#sheet [data-sa]').forEach(e=>{const l=(d.supplies||[])[+e.dataset.sa];if(l)e.querySelector('.at').innerHTML=supAutoTxt(d,l)});document.querySelectorAll('#sheet [data-ca]').forEach(e=>{const c=(d.costs||[])[+e.dataset.ca];if(c)e.querySelector('.at').innerHTML=costAutoTxt(d,c)})},
  onCommit:(d,p)=>{if(d.autoSup&&/^costs\.\d+\.name$/.test(p))setTimeout(()=>{if(!F||F.d!==d)return;const b=JSON.stringify(d.costs);syncAuto(d);if(JSON.stringify(d.costs)!==b)drawForm()},0)},
  prep:d=>{if(d.autoSup)syncAuto(d);d.supplies=(d.supplies||[]).filter(l=>!(l.auto&&!(n(l.qty)>0)));d.costs=(d.costs||[]).filter(c=>!(c.auto&&!(n(c.amount)>0)));return d},
  canDel:d=>{if(D.sales.some(s=>(s.lines||[]).some(l=>l.runId===d.id||(l.alloc||[]).some(a=>a.runId===d.id))))return 'فيه مبيعات من التشغيلة دي، امسحها الأول';if(D.transports.some(t=>t.runId===d.id&&!(t.purchaseIds||[]).length))return 'فيه نقلة مربوطة بالتشغيلة';return ''},
  after:rec=>{if(C.R[rec.id]&&C.R[rec.id].stockFin>0.5)setNext({t:'تشغيلة #'+rec.no+' طلّعت '+f3(C.R[rec.id].fin/1000)+' طن — الخطوة الجاية فاتورة البيع',b:'اعمل فاتورة بيع',k:'sale',kind:'export'});location.hash='#/run/'+rec.id;render()}}};
function farzHint(d){if(!d.id)return 'الفرزة بتتخصم من التكلفة بسعر البيع الفعلي لعملاء الفرزة. لحد ما تتباع، تقدر تكتب هنا سعر مؤقت (التكلفة هتفضل «مبدئي»)، أو تسيبه فاضي.';const x=C.R[d.id];if(!x)return '';
  return 'اتباع '+f0(x.farzSoldKg)+' كجم من '+f0(x.farz)+(x.farzSoldKg>0.005?' بمتوسط صافي '+f2(x.farzAvg)+' ج/كجم':'')+'. السعر المؤقت بيتطبق بس على الباقي ('+f0(x.farzUnsold)+' كجم)، وبيتجاهل لما الفرزة كلها تتباع.'}
/* فاتورة التصدير بالحاويات: كل سطر = حاوية (رقم الحاوية، البوليصة، الكمية بالطن، السعر للكيلو) — رقم الفاتورة تلقائي FR27001… */
const INV0=27001;
function nextInv(exceptId){const m=D.sales.reduce((a,x)=>{if(x.id===exceptId)return a;const r=/^FR(\d+)$/i.exec(String(x.invNo||'').trim());return r?Math.max(a,+r[1]):a},INV0-1);return 'FR'+(m+1)}
const cKey=v=>String(v||'').replace(/\s+/g,'').toUpperCase();
/* v1.3.3: ترجيع فاتورة من الأرشيف أو من سجل التعديلات ما يعملش رقم فاتورة مكرر — لو الرقم اتاخد بعد الأرشفة بياخد الرقم الجاي (FR…) ويتسجل في سجل التعديل */
function freeInv(c,v){if(c!=='sales')return '';const inv=String(v.invNo||'').trim();const used=t=>D.sales.some(x=>x.id!==v.id&&cKey(x.invNo)===cKey(t));if(!inv||!used(inv))return '';
  let nw;if(v.cont||/^FR\d+$/i.test(inv))nw=nextInv(v.id);else{let i=2;while(used(inv+'-'+i))i++;nw=inv+'-'+i}
  v.invNo=nw;const txt='رقم الفاتورة '+inv+' كان مستخدم في فاتورة تانية — اتغير لـ '+nw;v.edits=(v.edits||[]).concat([{at:new Date().toISOString(),ch:[txt],txt}]);return txt}
function contHead(d,i){const l=(d.lines||[])[i]||{},val=n(l.tons)*1000*n(l.price);return '<b>حاوية '+(i+1)+'</b>'+(n(l.price)>0?' — سعر الطن <span class="num">'+(d.cur==='USD'?'$':'')+f2(n(l.price)*1000)+(d.cur==='USD'?'':' ج')+'</span>':'')+(val>0?' — <span class="num">'+(d.cur==='USD'?'$':'')+f2(val)+(d.cur==='USD'?'':' ج')+'</span>':'')}
function contTpl(d){const L=d.lines||[],l=L[L.length-1]||{};return {runId:l.runId||'',cont:'',bl:l.bl||'',tons:'',price:l.price==null?'':l.price}}
function saleRuns(d,ex){return D.runs.filter(r=>{const x=C.R[r.id];return (ex?x.stockFin:x.stockFarz)>0.005||(d.lines||[]).some(l=>l.runId===r.id||(l.alloc||[]).some(z=>z.runId===r.id))}).map(r=>{const x=C.R[r.id];return [r.id,runLabel(r)+' — متاح '+(ex?(d.cont?f3(x.stockFin/1000)+' طن':f0(x.stockFin/x.cartonKg)+' كرتونة'):f0(x.stockFarz)+' كجم')]})}
async function askContainers(o,addTo){const runs=saleRuns({lines:[],cont:true},true);const tp=addTo?contTpl(addTo):{};
  const v=await dlg({kind:'count',title:addTo?'تضيف كام حاوية؟':'عدد الحاويات في الفاتورة؟',ok:addTo?'إضافة':'متابعة',fields:[{k:'n',label:'عدد الحاويات',num:1,int:1,val:addTo?'1':'',ph:'مثلاً 3'},
    {k:'runId',label:'التشغيلة',opts:[['','تلقائي — من كل التشغيلات (الأقدم الأول)']].concat(runs),val:tp.runId||''},{k:'price',label:'السعر للكيلو لكل الحاويات (اختياري)',num:1,val:tp.price==null?'':tp.price}],
    check:x=>{const q=String(x.n||'').trim();if(!/^\d+$/.test(q)||+q<1)return 'اكتب عدد صحيح من 1 وطالع';if(String(x.price||'').trim()&&!(E.parse(x.price)>0))return 'السعر مكتوب غلط';return ''}});
  if(!v)return null;const k=parseInt(v.n,10);const t={runId:v.runId||'',cont:'',bl:'',tons:'',price:String(v.price||'').trim()?E.parse(v.price):''};return Array.from({length:k},()=>Object.assign({},t))}
/* ===== v1.2.8: البيع بيسحب من كل التشغيلات المتاحة — الأقدم الأول (FIFO)، وكل جزء بتكلفة تشغيلته. التوزيع بيتعدل يدوي لو عايز ===== */
const hasAlloc=l=>Array.isArray(l.alloc)&&l.alloc.length>0;
function allocQty(d,l){const ex=d.kind!=='farz';return ex&&d.cont?n(l.tons)*1000:!ex?n(l.kg):0}
function allocAble(d){return d.kind==='farz'||!!d.cont}
function runAvail(d){const ex=d.kind!=='farz',av={};D.runs.forEach(r=>{const x=C.R[r.id];if(x)av[r.id]=Math.max(0,ex?x.stockFin:x.stockFarz)});
  const o=d.id&&get('sales',d.id),x=o&&C.SL[o.id];if(x&&(o.kind!=='farz')===ex)x.lines.forEach(l=>l.parts.forEach(q=>{if(av[q.runId]!=null)av[q.runId]+=q.kg}));return av}
const runOrder=()=>D.runs.slice().sort((a,b)=>(a.date||'').localeCompare(b.date||'')||n(a.no)-n(b.no)||String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
const allocSig=d=>JSON.stringify([d.kind,!!d.cont,(d.lines||[]).map(l=>allocQty(d,l))]);
/* التوزيع التلقائي: بيتحسب تاني بس لما الكميات تتغير — فتح بيع محفوظ ما بيغيرش توزيعه */
function allocSale(d,force){if(!d||!d.autoAlloc||!allocAble(d))return;const sig=allocSig(d);
  if(!force){if(d._asig===sig)return;if(d._asig==null&&d.id&&get('sales',d.id)&&(d.lines||[]).length&&(d.lines||[]).every(hasAlloc)){d._asig=sig;return}}
  d._asig=sig;const av=runAvail(d),ord=runOrder();
  (d.lines||[]).forEach(l=>{let need=allocQty(d,l);const A=[];for(const r of ord){if(need<=1e-6)break;const a=av[r.id]||0;if(a<=1e-6)continue;const k=Math.min(a,need);A.push({runId:r.id,kg:Math.round(k*1000)/1000});av[r.id]=a-k;need-=k}
    l.alloc=A;l.runId=A.length?A[0].runId:''})}
function allocTxt(d,i){const l=(d.lines||[])[i]||{},q=allocQty(d,l);if(!(q>0))return '<span class="mut">من كل التشغيلات (الأقدم الأول) — اكتب الكمية</span>';const A=l.alloc||[],got=A.reduce((a,x)=>a+n(x.kg),0);
  return 'من: '+(A.length?A.map(x=>{const r=get('runs',x.runId)||{};return 'تشغيلة <b>#'+esc(r.no||'?')+'</b> '+N(f0(n(x.kg)))+' كجم'}).join(' + '):'—')+(q-got>0.01?' <span class="short">⚠ ناقص '+N(f0(q-got))+' كجم في المخزون</span>':'')}
function commOf(x){return x.lines.reduce((a,l)=>a+l.loadSvcs.filter(v=>String(v.k||'').indexOf('ag:')===0).reduce((b,v)=>b+v.amount,0),0)}
function allocBreak(x){const m={},ord=[];x.lines.forEach(l=>(l.parts||[]).forEach(q=>{if(!q.runId)return;if(!m[q.runId]){m[q.runId]={kg:0,cogs:0,kc:q.kgCost};ord.push(q.runId)}m[q.runId].kg+=q.kg;m[q.runId].cogs+=q.cogs}));
  if(!ord.length)return '';let tk=0,tc=0;
  return '<div class="albk"><div class="lbl">توزيع الكمية على التشغيلات'+(x.lines.some(l=>l.alloc)?'':' (محفوظ زي ما هو)')+'</div><div class="tw"><table class="t"><tr><th>التشغيلة</th><th>كجم</th><th>تكلفة الكيلو ج</th><th>التكلفة ج</th></tr>'+
    ord.map(id=>{const r=get('runs',id)||{},a=m[id];tk+=a.kg;tc+=a.cogs;return '<tr><td>#'+esc(r.no||'?')+' — '+E.dmy(r.date)+'</td><td class="v">'+f0(a.kg)+'</td><td class="v">'+f2(a.kc)+'</td><td class="v">'+f2(a.cogs)+'</td></tr>'}).join('')+
    '<tr class="tt"><td>تكلفة البضاعة</td><td class="v">'+f0(tk)+'</td><td class="v">'+(tk?f2(tc/tk):'-')+'</td><td class="v"><b>'+f2(tc)+'</b></td></tr></table></div></div>'}
function allocEd(d,i,p,runs){const l=d.lines[i];return '<div class="aled">'+(l.alloc||[]).map((a,j)=>'<div class="alr">'+lsel(p+'.alloc.'+j+'.runId',runs,'التشغيلة')+lin(p+'.alloc.'+j+'.kg','كجم')+'<button type="button" class="x" data-ldel="'+p+'.alloc.'+j+'" aria-label="حذف">×</button></div>').join('')+
  '<button type="button" class="btn sm ghost" data-ladd="'+p+'.alloc" data-tpl=\'{"runId":"","kg":""}\'>+ تشغيلة</button></div>'}
function allocBar(d){if(!allocAble(d))return '';return '<div class="f full alb">'+(d.autoAlloc?'<div class="hint">الكمية بتتسحب تلقائي من كل التشغيلات اللي فيها مخزون، الأقدم الأول، وكل جزء بتكلفة تشغيلته. <button type="button" class="btn sm ghost" data-act="allocManual">تعديل التوزيع يدوي</button></div>':
  '<div class="hint">التوزيع على التشغيلات يدوي. <button type="button" class="btn sm ghost" data-act="allocAuto">وزّع تلقائي من كل التشغيلات (الأقدم الأول)</button></div>')+'</div>'}
function runCell(d,l,i,p,runs){if(!allocAble(d))return lsel(p+'.runId',runs,'التشغيلة');if(d.autoAlloc)return '<span class="lt al" data-al="'+i+'">'+allocTxt(d,i)+'</span>';return hasAlloc(l)?allocEd(d,i,p,runs):lsel(p+'.runId',runs,'التشغيلة')}
FORMS.sale=function(rec,o){o=o||{};const k0=o.kind||'export';rec=rec||{date:today(),no:nextNo('sales'),kind:k0,autoAlloc:!(o.lines&&o.lines.some(l=>l.runId)),cont:k0==='export',autoLoad:k0==='export'&&bomOn(),invNo:k0==='export'?nextInv():'',cur:k0==='export'?'USD':'EGP',rate:S().usdRate,customerId:k0==='export'?((parties(['export'])[0]||{}).id||''):'',lines:o.lines||[k0==='export'?{runId:'',cont:'',bl:'',tons:'',price:''}:{runId:'',cartons:'',kg:'',price:''}],expenses:[]};
  return{title:rec.id?'بيع #'+rec.no+(rec.cont&&rec.invNo?' — '+esc(rec.invNo):''):'بيع جديد',coll:'sales',rec,del:true,
  body:d=>{const ex=d.kind!=='farz',ct=ex&&d.cont;allocSale(d);if(ct)syncLoad(d);const cs=parties([ex?'export':'farz']);const runs=saleRuns(d,ex);const cu=d.cur==='USD'?'$':'ج';
    const lines=ct?'<div class="f full lines conts"><label>الحاويات ('+(d.lines||[]).length+')</label>'+(d.lines||[]).map((l,i)=>{const p='lines.'+i;return '<div class="ln"><span class="lt cn" data-cn="'+i+'">'+contHead(d,i)+'</span>'+
        runCell(d,l,i,p,runs)+lin(p+'.cont','رقم الحاوية',{ltr:1})+lin(p+'.bl','رقم البوليصة',{ltr:1})+lin(p+'.tons','الكمية (طن)')+lin(p+'.price','السعر/كجم ('+cu+')')+'<button type="button" class="x" data-ldel="'+p+'" aria-label="حذف">×</button>'+(d.autoLoad||(l.ld&&(l.ld.svc||[]).length)?loadBox(d,i):'')+'</div>'}).join('')+(d.autoLoad||!(d.lines||[]).length?'':'<div class="hint">الفاتورة دي من غير مستلزمات/خدمات تحميل. <button type="button" class="btn sm ghost" data-act="loadAutoOn">احسب التحميل تلقائي</button></div>')+
        '<div class="quick q2"><button type="button" class="btn ghost" data-ladd="lines" data-tpl=\''+esc(JSON.stringify(contTpl(d)))+'\'>+ حاوية</button><button type="button" class="btn ghost" data-act="addConts">+ عدد حاويات…</button></div></div>'
      :lineBox(ex?'الكميات (كراتين من تشغيلة)':'الكميات (كيلو فرزة من تشغيلة)','lines',(l,i,p)=>runCell(d,l,i,p,runs)+(ex?lin(p+'.cartons','كراتين'):lin(p+'.kg','كجم'))+lin(p+'.price',ex?'السعر/طن ('+cu+')':'السعر/كجم ('+cu+')'),{runId:'',cartons:'',kg:'',price:''},'+ سطر');
    return fseg('نوع البيع','kind',[['export','تصدير (إنتاج نهائي)'],['farz','فرزة']])+fi('التاريخ','date',{date:1})+fi('رقم','no',{})+fs('العميل','customerId',cs.map(p=>[p.id,p.name]),{full:1,newType:ex?'export':'farz'})+
    fi(ct?'رقم الفاتورة':'رقم الفاتورة / الحاوية','invNo',{txt:1,hint:ct?'تلقائي (FR27001، FR27002…) وتقدر تعدله — مايتكررش':''})+
    fseg('العملة','cur',[['EGP','جنيه'],['USD','دولار']],{half:1})+(d.cur==='USD'?fi('سعر الدولار','rate',{u:'ج'}):'')+fi('ميعاد التحصيل (اختياري)','dueDate',{date:1})+allocBar(d)+lines+
    lineBox('مصروفات على البيع ده (نولون، تخليص، نقل…) بالجنيه','expenses',(l,i,p)=>lin(p+'.name','البند',{txt:1})+lin(p+'.amount','المبلغ ج')+lsel(p+'.partyId',parties(['transport','service','supply']).map(x=>[x.id,x.name]),'على حساب (اختياري)',{newType:'service'}),{name:'',amount:'',partyId:''},'+ مصروف')+fi('ملاحظات','notes',{txt:1,full:1})+
    (d.id&&get('sales',d.id)?'<div class="f full"><button type="button" class="btn wide" data-act="report" data-k="inv" data-id="'+d.id+'">فاتورة البيع PDF / طباعة</button><div class="hint">من آخر نسخة محفوظة</div></div>':'')},
  live:d=>{if(d.autoAlloc&&allocAble(d)){allocSale(d);document.querySelectorAll('#sheet [data-al]').forEach(e=>{e.innerHTML=allocTxt(d,+e.dataset.al)})}if(d.kind!=='farz'&&d.cont){document.querySelectorAll('#sheet [data-cn]').forEach(e=>{e.innerHTML=contHead(d,+e.dataset.cn)});{document.querySelectorAll('#sheet [data-ls]').forEach(e=>{const [a,j]=e.dataset.ls.split('.').map(Number);if(d.lines[a]&&d.lines[a].ld&&d.lines[a].ld.sup[j])e.querySelector('.at').innerHTML=loadSupTxt(d,a,j)});document.querySelectorAll('#sheet [data-lv]').forEach(e=>{const [a,j]=e.dataset.lv.split('.').map(Number);if(d.lines[a]&&d.lines[a].ld&&d.lines[a].ld.svc[j])e.querySelector('.at').innerHTML=loadSvcTxt(d,a,j)})}}},
  onCommit:(d,p)=>{if(d.cont&&d.kind!=='farz'&&/^expenses\.\d+\.name$/.test(p))setTimeout(()=>{if(!F||F.d!==d)return;const b=JSON.stringify(d.lines);syncLoad(d);if(JSON.stringify(d.lines)!==b)drawForm()},0)},
  prep:d=>{allocSale(d);(d.lines||[]).forEach(l=>{if(!allocAble(d)){delete l.alloc;return}if(hasAlloc(l)){l.alloc=l.alloc.filter(a=>a.runId&&n(a.kg)>0).map(a=>({runId:a.runId,kg:n(a.kg)}));l.runId=l.alloc.length?l.alloc[0].runId:''}});if(!d.autoAlloc)delete d.autoAlloc;syncLoad(d);(d.lines||[]).forEach(l=>{if(!l.ld)return;l.ld.ag=1;l.ld.sup=(l.ld.sup||[]).filter(x=>n(x.qty)>0);l.ld.svc=(l.ld.svc||[]).filter(c=>n(c.amount)>0);if(!d.cont||d.kind==='farz')delete l.ld});return d},
  summary:d=>{allocSale(d);const t=tmpCompute('sales',d),x=t.C.SL[t.id];if(!x)return '';
    return allocBreak(x)+sumBox([x.cont?['عدد الحاويات',String(x.nCont)]:null,['الكمية',x.cont?f3(x.tons)+' طن ('+f0(x.kg)+' كجم)':f0(x.kg)+' كجم'+(x.kind==='export'?' = '+f3(x.kg/1000)+' طن':'')],x.cur==='USD'?['القيمة بالدولار','$'+f2(x.amount)]:null,['الإيراد بالجنيه',f2(x.rev)+' ج'],['تكلفة البضاعة (من تكلفة التشغيلة)',f2(x.cogs)+' ج'],x.exp?['مصروفات البيع',f2(x.exp)+' ج']:null,commOf(x)>0?['منها عمولات شراء المناديب',f2(commOf(x))+' ج']:null,x.load?['تكلفة التحميل (مستلزمات '+f2(x.loadSup)+' + خدمات '+f2(x.loadSvc)+')',f2(x.load)+' ج']:null,['صافي الربح',f2(x.profit)+' ج ('+f1(x.margin)+'%)','big']])},
  validate:d=>{const e=[];if(!dateOk(d.date))e.push('التاريخ مكتوب غلط');if(!d.customerId)e.push('اختار العميل');if(d.cur==='USD'&&!(n(d.rate)>0))e.push('اكتب سعر الدولار');if(String(d.dueDate||'').charAt(0)==='!')e.push('ميعاد التحصيل مكتوب غلط (يوم/شهر/سنة)');const ex=d.kind!=='farz',ct=ex&&d.cont,use={},seen={};if(!(d.lines||[]).length)e.push(ct?'ضيف حاوية':'ضيف سطر');
    const inv=String(d.invNo||'').trim();
    if(ct&&!inv)e.push('اكتب رقم الفاتورة (المقترح '+nextInv(d.id)+')');
    if(inv&&D.sales.some(x=>x.id!==d.id&&cKey(x.invNo)===cKey(inv)))e.push('رقم الفاتورة '+inv+' متسجل قبل كده (المقترح '+nextInv(d.id)+')');
    allocSale(d);const auto=d.autoAlloc&&allocAble(d);let need=0;
    (d.lines||[]).forEach((l,i)=>{const w=ct?'حاوية '+(i+1):'سطر '+(i+1);if(!auto&&!hasAlloc(l)&&!l.runId)e.push(w+': اختار التشغيلة');
      if(!auto&&hasAlloc(l)){let sm=0;l.alloc.forEach((a,j)=>{if(!a.runId)e.push(w+': اختار تشغيلة التوزيع '+(j+1));if(!(n(a.kg)>0))e.push(w+': كمية التوزيع '+(j+1));sm+=n(a.kg)});const q0=allocQty(d,l);if(q0>0&&Math.abs(sm-q0)>0.01)e.push(w+': التوزيع على التشغيلات '+f0(sm)+' كجم والكمية '+f0(q0)+' كجم — لازم يبقوا زي بعض')}
      if(ct){const c=cKey(l.cont);if(!c)e.push(w+': اكتب رقم الحاوية');else if(seen[c])e.push('رقم الحاوية '+String(l.cont).trim()+' متكرر في الفاتورة (حاوية '+seen[c]+' وحاوية '+(i+1)+')');else seen[c]=i+1}
      const q=ct?n(l.tons):ex?n(l.cartons):n(l.kg);if(!(q>0))e.push(w+': الكمية');if(!(n(l.price)>0))e.push(w+': السعر');
      need+=ct?q*1000:ex?0:q;
      if(hasAlloc(l))l.alloc.forEach(a=>{if(C.R[a.runId])use[a.runId]=(use[a.runId]||0)+n(a.kg)});else{const r=C.R[l.runId];if(r)use[l.runId]=(use[l.runId]||0)+(ct?q*1000:ex?q*r.cartonKg:q)}});
    const old={};const o2=d.id&&get('sales',d.id);if(o2&&(o2.kind!=='farz')===ex)(C.SL[o2.id].lines).forEach(l=>l.parts.forEach(q=>old[q.runId]=(old[q.runId]||0)+q.kg));
    if(auto){const av=runAvail(d),tot=Object.values(av).reduce((a,v)=>a+v,0);if(need>tot+0.01)e.push('المتاح في كل التشغيلات '+f0(tot)+' كجم'+(ct?' ('+f3(tot/1000)+' طن)':'')+' بس، والمطلوب '+f0(need)+' كجم'+(ct?' ('+f3(need/1000)+' طن)':''))}
    else Object.keys(use).forEach(id=>{const r=C.R[id];const av=(ex?r.stockFin:r.stockFarz)+(old[id]||0);if(use[id]>av+1e-6)e.push('تشغيلة #'+r.no+': المتاح '+f0(av)+' كجم'+(ct?' ('+f3(av/1000)+' طن)':'')+' بس، والمطلوب '+f0(use[id])+' كجم')});
    (d.expenses||[]).forEach((l,i)=>{if(!(n(l.amount)>0))e.push('مصروف '+(i+1)+': المبلغ')});
    if(ct)(d.lines||[]).forEach((l,i)=>{const ld=l.ld;if(!ld)return;(ld.sup||[]).forEach(x=>{if(x.ovr&&(String(x.qty).trim()===''||!(n(x.qty)>=0)))e.push('حاوية '+(i+1)+': كمية '+name('items',x.itemId)+' في التحميل')});(ld.svc||[]).forEach(c=>{if(c.ovr&&(String(c.amount).trim()===''||!(n(c.amount)>=0)))e.push('حاوية '+(i+1)+': مبلغ '+c.name+' في التحميل')})});return e},
  confirm:d=>{if(!(d.kind!=='farz'&&d.cont))return '';const other={};D.sales.forEach(x=>{if(x.id===d.id)return;(x.lines||[]).forEach(l=>{const c=cKey(l.cont);if(c)(other[c]=other[c]||[]).push(x.invNo||('#'+x.no))})});
    const dup=(d.lines||[]).filter(l=>other[cKey(l.cont)]).map(l=>'• '+String(l.cont).trim()+' — في فاتورة '+[...new Set(other[cKey(l.cont)])].join('، '));
    const t=tmpCompute('sales',d),w=t.C.warns.filter(x=>x.type==='load'&&x.sale===t.id);const lw=w.length?'مستلزمات التحميل أكتر من الرصيد:\n'+w.map(x=>'• حاوية '+(x.li+1)+': '+name('items',x.item)+' من '+name('factories',x.loc)+' محتاج '+fm(x.need,x.need%1?3:0)+' والموجود '+fm(x.have,x.have%1?3:0)).join('\n'):'';
    const m=[dup.length?'أرقام حاويات موجودة في فواتير تانية:\n'+dup.join('\n'):'',lw].filter(Boolean).join('\n\n');return m?m+'\nتحفظ برضه؟':''},
  after:rec=>{uploadAgents();const x=C.SL[rec.id],m={};if(!x||!x.cont)return;x.lines.forEach(l=>l.loadSvcs.forEach(v=>{if(String(v.k).indexOf('ag:')===0)m[v.partyId]=(m[v.partyId]||0)+v.amount}));const L=Object.keys(m).map(id=>name('parties',id)+' '+f0(m[id])+' ج');
    setNext({t:'فاتورة '+(x.invNo||'#'+rec.no)+' اتحفظت.'+(L.length?' العمولات اللي نزلت: '+L.join(' · '):' من غير عمولات'),b:'سجل متابعة الحاويات',go:'#/track'});render()},
  onChange:(d,p)=>{{const m=/^lines\.(\d+)\.ld\.locId$/.exec(p);if(m&&d.lines[+m[1]].ld)d.lines[+m[1]].ld.locSet=true}{const m=/^lines\.(\d+)\.ld\.svc\.(\d+)\.partyId$/.exec(p);if(m)d.lines[+m[1]].ld.svc[+m[2]].pset=true}
    allocSale(d);{const m=/^lines\.(\d+)\.alloc\.0\.runId$/.exec(p);if(m)d.lines[+m[1]].runId=d.lines[+m[1]].alloc[0].runId}
    if((/^lines\.\d+\.(tons|runId|alloc\.0\.runId)$/.test(p)))syncLoad(d);
    if(p==='kind'){d.customerId='';d.cur=d.kind==='farz'?'EGP':'USD';if(d.kind!=='farz'){d.customerId=(parties(['export'])[0]||{}).id||'';d.cont=true;d.autoLoad=bomOn();if(!String(d.invNo||'').trim())d.invNo=nextInv(d.id);d.lines=[{runId:'',cont:'',bl:'',tons:'',price:''}]}
    else{if(/^FR\d+$/i.test(String(d.invNo||'').trim())&&!d.id)d.invNo='';d.cont=false;d.lines=[{runId:'',cartons:'',kg:'',price:''}]}}}}};
FORMS.party=function(rec,o){o=o||{};rec=rec||{type:o.type||'raw',name:'',openSide:'d',openCur:'EGP'};
  return{title:rec.id?rec.name:'حساب جديد',coll:'parties',rec,del:true,
  body:d=>fs('النوع','type',Object.keys(E.PTYPES).map(k=>[k,E.PTYPES[k]]),{full:1,ph:''})+fi('الاسم','name',{txt:1,full:1})+fi('الاسم بالإنجليزي','nameEn',{txt:1})+fi('التليفون','phone',{txt:1})+(d.type==='raw'?fi('خصم الميزان الافتراضي','disc',{u:'%',hint:'بيتحط تلقائي في فواتير المورد ده'}):'')+
    fi('العنوان','address',{txt:1})+fi('سجل تجاري','cr',{txt:1})+fi('بطاقة ضريبية','tax',{txt:1})+sec('رصيد أول المدة (لو فيه)')+fseg('العملة','openCur',[['EGP','جنيه'],['USD','دولار']])+fi('المبلغ','open',{u:d.openCur==='USD'?'$':'ج'})+(d.openCur==='USD'?fi('سعر الدولار','openRate',{u:'ج',hint:'الكشف بالجنيه: المبلغ × السعر'}):'')+fi('تاريخ الرصيد','openDate',{date:1,hint:'لو فاضي بيعتبر قبل أي حركة'})+fseg('الرصيد','openSide',[['d','عليه (مستحق لنا)'],['c','له (مستحق علينا)']])+fi('ملاحظات','notes',{txt:1,full:1}),
  summary:d=>{const o=E.openInfo(d);return o?'<div class="hint">رصيد أول المدة: '+(o.usd?'$'+N(f2(o.amt))+' × '+N(f2(o.rate))+' = ':'')+N(f2(o.egp))+' ج — '+(o.side==='c'?'له (مستحق علينا)':'عليه (مستحق لنا)')+(o.date?' — بتاريخ '+E.dmy(o.date):' — قبل أي حركة')+'</div>':''},
  validate:d=>{const e=[];if(!String(d.name||'').trim())e.push('اكتب الاسم');if(String(d.open==null?'':d.open).trim()!==''&&!(n(d.open)>=0&&isFinite(E.parse(d.open))))e.push('مبلغ الرصيد الافتتاحي مكتوب غلط');if(n(d.open)>0&&d.openCur==='USD'&&!(n(d.openRate)>0))e.push('اكتب سعر الدولار للرصيد الافتتاحي');if(String(d.openDate||'').charAt(0)==='!')e.push('تاريخ الرصيد الافتتاحي مكتوب غلط (يوم/شهر/سنة)');if(d.type==='raw'&&(n(d.disc)<0||n(d.disc)>=100))e.push('الخصم من 0 لأقل من 100%');return e},
  canDel:d=>(C.L[d.id]||[]).some(e=>e.kind!=='open')?'الحساب عليه حركات، مينفعش يتمسح':isAgent(d.id)?'الحساب ده في قايمة العمولات — شيله من شاشة «العمولات» الأول':'',after:rec=>{if(F&&F.ret)return;}}};
FORMS.factory=function(rec){rec=rec||{name:''};return{title:rec.id?rec.name:'مصنع / مخزن جديد',coll:'factories',rec,del:true,
  body:d=>fi('الاسم','name',{txt:1,full:1})+fi('العنوان / ملاحظات','notes',{txt:1,full:1})+
    sec('رصيد الفرزة الافتتاحي (رصيد مرحل في الثلاجة)')+lineBox('','farzOpen',(l,i,p)=>lin(p+'.date','التاريخ',{date:1})+lsel(p+'.grade',[['1','درجة أولى'],['2','درجة تانية']],'الدرجة')+lin(p+'.sacks','عدد الجوالات')+lin(p+'.sackKg','وزن الجوال كجم')+'<span class="lt">'+N(f0(n(l.sacks)*(n(l.sackKg)||25)))+' كجم</span>',{date:'',grade:'1',sacks:'',sackKg:25},'+ رصيد فرزة افتتاحي')+'<div class="f full hint">رصيد فرزة مرحل لكل درجة بعدد الجوالات (25 كجم للجوال). بيظهر في المخزون وتقرير الإنتاج النهائي والفرزة. مش بيتباع من شاشة البيع ولا بيدخل في حساب التكلفة.</div>',
  validate:d=>{const e=String(d.name||'').trim()?[]:['اكتب الاسم'];const seen={};(d.farzOpen||[]).forEach((l,i)=>{const t='رصيد فرزة '+(i+1)+': ';if(!(n(l.sacks)>0))e.push(t+'عدد الجوالات');if(!(n(l.sackKg)>0))e.push(t+'وزن الجوال');if(String(l.date||'').charAt(0)==='!')e.push(t+'التاريخ غلط (يوم/شهر/سنة)');const k=(l.grade||'1')+'|'+(l.date||'');if(seen[k])e.push(t+'متكرر لنفس الدرجة والتاريخ');seen[k]=1});return e},
  prep:d=>{if(Array.isArray(d.farzOpen)&&!d.farzOpen.length)delete d.farzOpen;return d},
  canDel:d=>(d.farzOpen||[]).length?'المكان عليه رصيد فرزة افتتاحي — شيل الرصيد الأول':[D.purchases.some(x=>x.factoryId===d.id),D.runs.some(x=>x.factoryId===d.id||(x.supplies||[]).some(l=>l.locId===d.id)),D.supplyIn.some(x=>x.locId===d.id),D.transfers.some(x=>x.fromId===d.id||x.toId===d.id)].some(Boolean)?'المكان مستخدم في حركات':''}};
FORMS.variety=function(rec){rec=rec||{name:'',est:(()=>{const e=E.fcDefaults('');delete e.name;return e})(),estNeeds:true};return{title:rec.id?rec.name:'صنف جديد',coll:'varieties',rec,del:true,
  body:d=>fi('اسم الصنف','name',{txt:1,full:1})+(d.estNeeds?'<div class="notice full">أرقام التقدير دي منسوخة من الفراولة كبداية — عدّلها بأرقام الصنف. <label class="chk"><input type="checkbox" data-bool="estOk"> الأرقام اتحدثت</label></div>':'')+estFields('est'),
  summary:d=>sumBox([estSum(d.est)]),validate:d=>String(d.name||'').trim()?[]:['اكتب الاسم'],prep:d=>{if(d.estOk){d.estNeeds=false}delete d.estOk;return d},
  canDel:d=>D.purchases.some(x=>x.varietyId===d.id)||D.runs.some(x=>x.varietyId===d.id)?'الصنف مستخدم':''}};
FORMS.item=function(rec){rec=rec||{name:'',unit:'وحدة',refPrice:''};return{title:rec.id?rec.name:'صنف مستلزمات جديد',coll:'items',rec,del:true,
  body:d=>fi('الاسم','name',{txt:1,full:1})+fi('الوحدة','unit',{txt:1})+fi('سعر مرجعي','refPrice',{u:'ج',hint:'بيستخدم بس لو اتصرف قبل أي فاتورة شراء'})+
    sec('المخزون الافتتاحي (رصيد أول المدة)')+lineBox('','openStock',(l,i,p)=>lsel(p+'.locId',facOpts(),'المخزن',{newType:'factory'})+lin(p+'.qty','الكمية')+lin(p+'.cost','تكلفة الوحدة ج')+lin(p+'.date','التاريخ',{date:1})+'<span class="lt">القيمة '+N(f2(n(l.qty)*n(l.cost)))+' ج</span>',{locId:(D.factories[0]||{}).id||'',qty:'',cost:'',date:''},'+ رصيد افتتاحي لمخزن')+'<div class="f full hint">بيدخل رصيد المخزن ومتوسط التكلفة اللي بيتصرف بيه على التشغيلات. التاريخ الفاضي = قبل أي حركة.</div>',
  validate:d=>{const e=String(d.name||'').trim()?[]:['اكتب الاسم'];const seen={};(d.openStock||[]).forEach((l,i)=>{const t='رصيد افتتاحي '+(i+1)+': ';if(!l.locId)e.push(t+'اختار المخزن');if(!(n(l.qty)>0))e.push(t+'الكمية');if(String(l.cost==null?'':l.cost).trim()!==''&&!(n(l.cost)>=0))e.push(t+'التكلفة غلط');if(String(l.date||'').charAt(0)==='!')e.push(t+'التاريخ غلط (يوم/شهر/سنة)');const k=l.locId+'|'+(l.date||'');if(l.locId&&seen[k])e.push(t+'متكرر لنفس المخزن والتاريخ');seen[k]=1});return e},
  confirm:d=>{const o=get('items',d.id);if(!o)return '';const t=tmpCompute('items',d);const w=t.C.warns.filter(x=>x.item===d.id&&!C.warns.some(y=>y.type===x.type&&y.item===x.item&&(y.run||y.id)===(x.run||x.id)));return w.length?'بعد التعديل ده الرصيد هيقل عن المصروف في '+w.length+' حركة (هتظهر في «محتاج مراجعة»). تحفظ برضه؟':''},
  canDel:d=>D.supplyIn.some(x=>(x.lines||[]).some(l=>l.itemId===d.id))||D.runs.some(x=>(x.supplies||[]).some(l=>l.itemId===d.id))||D.transfers.some(x=>(x.lines||[]).some(l=>l.itemId===d.id))?'الصنف عليه حركات':''}};
const KMAP={track:'sales',purchase:'purchases',transport:'transports',payment:'payments',supplyIn:'supplyIn',transfer:'transfers',run:'runs',sale:'sales',party:'parties',factory:'factories',variety:'varieties',item:'items'};
async function openK(k,id,o){o=o||{};if(k==='sale'&&!id&&(o.kind||'export')!=='farz'){const L=await askContainers(o);if(!L)return;o=Object.assign({},o,{kind:'export',lines:L})}
  const rec=id?JSON.parse(JSON.stringify(get(KMAP[k],id))):null;openForm(FORMS[k](rec,o));if(k==='run'&&!id&&o.pid&&get('purchases',o.pid)){const p=get('purchases',o.pid);F.d.varietyId=p.varietyId;F.d.factoryId=p.factoryId;const v=get('varieties',p.varietyId);if(v)F.d.est=JSON.parse(JSON.stringify(v.est));F.d.inputs=[{purchaseId:p.id,kg:Math.round(C.P[p.id].remain*100)/100}];if(F.d.autoSup)syncAuto(F.d);drawForm()}F.fk=k;F.fo=JSON.parse(JSON.stringify(o||{}));saveDraftNow()}
/* v1.2.9: مسودة تلقائية — أي حاجة بتتكتب في النموذج بتتحفظ على الجهاز فورًا، وبترجع لوحدها بعد reload أو تحديث */
let DRAFT_T=null;
function saveDraftNow(){clearTimeout(DRAFT_T);if(!F||!F.fk)return Promise.resolve();try{return Store.meta('draft',{at:new Date().toISOString(),fk:F.fk,fo:F.fo||{},title:F.title,d:JSON.parse(JSON.stringify(F.d))}).catch(()=>{})}catch(e){return Promise.resolve()}}
function draftSoon(){clearTimeout(DRAFT_T);DRAFT_T=setTimeout(saveDraftNow,200)}
['input','change','click'].forEach(ev=>document.addEventListener(ev,e=>{if(F&&F.fk&&e.target&&e.target.closest&&e.target.closest('#sheet'))draftSoon()}));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&F)saveDraftNow();
  /* v1.4.0: آيفون بيقفل اتصال IndexedDB لما التطبيق يروح للخلفية أحيانًا — نفحصه ونفتحه تاني من غير ما نلمس البيانات */
  if(document.visibilityState==='visible'){Store.health().then(async re=>{if(re&&!F)await reloadFromStore();paintBanner()}).catch(()=>{})}});
window.addEventListener('beforeunload',e=>{const st=window.SYNC&&SYNC.state;if(st&&st.pending>0&&!Store.ok){e.preventDefault();e.returnValue=''}});window.addEventListener('pagehide',()=>{if(F)saveDraftNow()});
async function restoreDraft(){let dr=null;try{dr=await Store.meta('draft')}catch(e){}if(!dr||!dr.fk||!FORMS[dr.fk]||!dr.d)return false;
  try{openForm(FORMS[dr.fk](JSON.parse(JSON.stringify(dr.d)),dr.fo||{}));F.d=JSON.parse(JSON.stringify(dr.d));F.fk=dr.fk;F.fo=dr.fo||{};drawForm();toast('رجعتلك اللي كنت بتكتبه في «'+(dr.title||'')+'» — لسه ماتحفظش');return true}catch(e){console.error(e);return false}}

const NUMBERED=['purchases','transports','payments','supplyIn','transfers','runs','sales'];
function commonErrs(d){const e=[];if(NUMBERED.indexOf(F.coll)>=0){const no=String(d.no==null?'':d.no).trim();if(!no)e.push('اكتب الرقم');else if(D[F.coll].some(x=>x.id!==d.id&&String(x.no==null?'':x.no).trim()===no))e.push('الرقم '+no+' متسجل قبل كده — كل رقم لازم يبقى مرة واحدة (الرقم المقترح '+nextNo(F.coll)+')')}
  const neg=[];(function walk(o,pth){if(Array.isArray(o))o.forEach((v,i)=>walk(v,pth+'.'+i));else if(o&&typeof o==='object')Object.keys(o).forEach(k=>{if(k==='est')return;walk(o[k],pth?pth+'.'+k:k)});else{const k=pth.split('.').pop();if(NUMK.indexOf(k)>=0&&String(o==null?'':o).trim()!==''){const v=E.parse(o);if(!isFinite(v))neg.push('رقم مكتوب غلط: «'+o+'»');else if(v<0)neg.push('مينفعش رقم بالسالب: «'+o+'»')}}})(d,'');
  return e.concat([...new Set(neg)])}
async function saveForm(){{const wb=writeBlock();if(wb){await say(WB_MSG[wb]);return}}let d=JSON.parse(JSON.stringify(F.d));const errs=commonErrs(d).concat(F.validate?F.validate(d):[]);
  if(errs.length){$('#ferr').innerHTML='<div class="err"><b>مينفعش يتحفظ لحد ما تصلح:</b><ul>'+errs.map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul></div>';$('#ferr').scrollIntoView({block:'center'});return}
  if(F.confirm){const m=F.confirm(d);if(m&&!await ask(m,{ok:'احفظ برضه',cancel:'رجوع'}))return}
  if(F.prep)d=F.prep(d);delete d.mode;const after=F.after,coll=F.coll;const rec=await upsert(coll,d,true);if(!rec){await say(WB_MSG[writeBlock()]||'مش قادر يحفظ');return}closeForm();render();toast('اتحفظ');if(after)after(rec);afterSave()}
async function delForm(){const why=F.canDel?F.canDel(F.d):'';if(why){await say(why);return}if(!await ask('تمسح «'+F.title+'»؟ هيتنقل للأرشيف (المزيد ← الأرشيف) وتقدر ترجّعه.'))return;const c=F.coll,id=F.d.id;closeForm();await remove(c,id);toast('اتمسح');afterSave('اتأرشف')}
/* ===== نوافذ داخل البرنامج (من غير prompt/confirm/alert — آيفون بيمنعهم أحياناً) ===== */
function dlg(o){if(typeof window.__dlgAuto==='function'){const r=window.__dlgAuto(o);if(r!==undefined)return Promise.resolve(r)}
  return new Promise(res=>{let w=document.getElementById('dlg');if(!w){w=document.createElement('div');w.id='dlg';document.body.appendChild(w)}
    const fl=o.fields||[],no=()=>o.kind==='confirm'?false:null;
    w.innerHTML='<div class="dlgb" role="dialog" aria-modal="true" data-kind="'+esc(o.kind||'')+'">'+(o.title?'<h3>'+esc(o.title)+'</h3>':'')+(o.msg?'<div class="dlgm">'+esc(o.msg).replace(/\n/g,'<br>')+'</div>':'')+
      fl.map(f=>'<label class="dlgf">'+(f.label?'<span>'+esc(f.label)+'</span>':'')+(f.opts?'<select data-dk="'+f.k+'">'+f.opts.map(x=>'<option value="'+esc(x[0])+'"'+(String(x[0])===String(f.val==null?'':f.val)?' selected':'')+'>'+esc(x[1])+'</option>').join('')+'</select>':
        '<input data-dk="'+f.k+'"'+(f.num?' inputmode="'+(f.int?'numeric':'decimal')+'" dir="ltr"':'')+(f.ro?' readonly':'')+(f.ph?' placeholder="'+esc(f.ph)+'"':'')+' value="'+esc(f.val==null?'':f.val)+'" autocomplete="off">')+(f.hint?'<small>'+esc(f.hint)+'</small>':'')+'</label>').join('')+
      '<div class="dlgerr"></div><div class="dlga">'+(o.cancel===false?'':'<button type="button" class="btn ghost" data-dlg="no">'+esc(o.cancel||'إلغاء')+'</button>')+'<button type="button" class="btn pri" data-dlg="ok">'+esc(o.ok||'تمام')+'</button></div></div>';
    w.hidden=false;document.body.classList.add('dlgon');
    const vals=()=>{const v={};w.querySelectorAll('[data-dk]').forEach(e=>v[e.dataset.dk]=e.value);return v};
    const done=r=>{w.hidden=true;w.innerHTML='';w.onclick=null;w.onkeydown=null;document.body.classList.remove('dlgon');res(r)};
    w.onclick=e=>{e.stopPropagation();const b=e.target.closest('[data-dlg]');if(!b){if(e.target===w&&o.cancel!==false)done(no());return}
      if(b.dataset.dlg==='no')return done(no());if(!fl.length)return done(true);const v=vals();const er=o.check?o.check(v):'';if(er){w.querySelector('.dlgerr').textContent=er;return}done(v)};
    w.onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();w.querySelector('[data-dlg="ok"]').click()}else if(e.key==='Escape'&&o.cancel!==false)done(no())};
    const f=w.querySelector('input:not([readonly]),select');if(f&&o.focus!==false)setTimeout(()=>{try{f.focus();if(f.select)f.select()}catch(x){}},30)})}
function ask(msg,o){return dlg(Object.assign({kind:'confirm',title:'تأكيد',msg,ok:'أيوه',cancel:'لأ'},o||{}))}
function say(msg){return dlg({kind:'alert',title:'تنبيه',msg,cancel:false,ok:'تمام'})}
function askText(title,def,o){o=o||{};return dlg(Object.assign({kind:'prompt',title,fields:[{k:'v',label:o.label||'',val:def,num:o.num,ro:o.ro,hint:o.hint}]},o)).then(r=>r==null||r===false?null:(typeof r==='string'?r:r.v))}
window.say=say;window.ask=ask;
const QN={factory:['factories','مصنع / مخزن جديد'],variety:['varieties','صنف جديد'],item:['items','صنف مستلزمات جديد']};
async function quickNew(type,sel){const path=sel.dataset.p;sel.value=getP(F.d,path)||'';const q=QN[type];const isP=!q;
  const coll=isP?'parties':q[0],title=isP?(E.PTYPES[type]||'حساب')+' جديد':q[1];
  const fields=[{k:'name',label:'الاسم'}].concat(isP?[{k:'phone',label:'التليفون (اختياري)',num:1}]:type==='item'?[{k:'unit',label:'الوحدة',val:'وحدة'},{k:'refPrice',label:'سعر مرجعي (اختياري)',num:1}]:[]);
  const v=await dlg({kind:'new',type,title,fields,ok:'حفظ واختيار',check:x=>{if(!String(x.name||'').trim())return 'اكتب الاسم';if(x.refPrice&&!(E.parse(x.refPrice)>=0))return 'السعر مكتوب غلط';return ''}});
  if(!v||!F)return;const nm=String(v.name).trim();
  const ex=D[coll].find(x=>String(x.name||'').trim()===nm&&(!isP||x.type===type));
  let id;if(ex){id=ex.id;toast('«'+nm+'» موجود قبل كده — اتختار')}else{let rec;
    if(isP)rec={type,name:nm,phone:String(v.phone||'').trim(),openSide:'d'};
    else if(type==='variety'){const e=E.fcDefaults('');delete e.name;rec={name:nm,est:e,estNeeds:true}}
    else if(type==='item')rec={name:nm,unit:String(v.unit||'').trim()||'وحدة',refPrice:v.refPrice||''};else rec={name:nm,notes:''};
    id=(await upsert(coll,rec,true)).id;toast('اتضاف «'+nm+'» واتختار')}
  if(!F)return;setP(F.d,path,id);if(F.onChange)F.onChange(F.d,path);drawForm()}

/* ===== النسخة الاحتياطية ===== */
async function doBackup(){const s=S();const at=new Date().toISOString();const data={};E.COLLS.forEach(c=>data[c]=D[c]);
  const out={app:'alrashed-strawberry-erp',version:VER,exportedAt:at,data:JSON.parse(JSON.stringify(data))};out.data.settings[0].lastBackup=at;out.data.settings[0].changedSince=false;
  const blob=new Blob([JSON.stringify(out,null,1)],{type:'application/json'}),nm='alrashed-erp-backup-'+E.dmy(E.cairoIso()).replace(/\//g,'-')+'.json';
  const file=(()=>{try{return new File([blob],nm,{type:'application/json'})}catch(e){return null}})();
  s.lastBackup=at;s.changedSince=false;await upsert('settings',s,true);render();window.__lastBackup={name:nm,size:blob.size};
  if(file&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:nm});return}catch(e){if(e&&e.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nm;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);toast('النسخة اتحفظت: '+nm)}
async function doRestore(file){let j;try{j=JSON.parse(await file.text())}catch(e){await say('الملف مش نسخة صالحة');return}
  if(!j||j.app!=='alrashed-strawberry-erp'||!j.data||!Array.isArray(j.data.settings)){await say('الملف ده مش نسخة من البرنامج ده');return}
  if(!await ask('البيانات الحالية هتتحط مكانها نسخة '+E.dmy(E.cairoIso(new Date(j.exportedAt)))+' (الحالي بيتأرشف ومش بيتمسح نهائي). تكمل؟'))return;
  try{await Store.snapshot('قبل استرجاع ملف '+E.dmy(E.cairoIso(new Date(j.exportedAt))),VER)}catch(e){}/* v1.3.3: نسخة كاملة على الجهاز قبل الاسترجاع */
  const t=new Date().toISOString(),keep={};E.COLLS.forEach(c=>(Array.isArray(j.data[c])?j.data[c]:[]).forEach(v=>keep[c+':'+v.id]=1));
  for(const c of E.COLLS)for(const v of D[c].slice())if(!keep[c+':'+v.id])await Store.del(c,v);
  const list=[];E.COLLS.forEach(c=>(Array.isArray(j.data[c])?j.data[c]:[]).forEach(v=>list.push([c,Object.assign({},v,{updatedAt:t})])));
  if(!list.some(x=>x[0]==='settings'))list.push(['settings',Object.assign(E.seed().settings[0],{updatedAt:t})]);
  await Store.putMany(list);await reloadFromStore();if(window.SYNC)SYNC.kick(200);toast('اتسترجعت النسخة')}
async function reloadFromStore(){ARC=null;D=(!Store.ok&&window.SYNC&&SYNC.state.okAt)?await memSeed():await Store.loadAll(E.COLLS);if(!D.settings.length){const sd=E.seed();D.settings=sd.settings}await migrateFussgaTax();recompute();await migrate125();await migrate126();if(F){F.staleRender=true;return}render()}

/* ===== v2.0: عمولات الشراء ===== */
/* كل حركات العمولة من الفواتير نفسها (خدمات الحاوية بمفتاح ag:) — المستحق والمدفوع والرصيد من دفتر الحساب */
function commData(o){o=o||{};const inP=d=>(!o.from||(d||'')>=o.from)&&(!o.to||(d||'')<=o.to);const rows=[],ids={};agentsRaw().forEach(x=>ids[x.partyId]=1);
  D.sales.slice().sort((a,b)=>(a.date||'').localeCompare(b.date||'')||n(a.no)-n(b.no)).forEach(s=>{const x=C.SL[s.id];if(!x||!x.cont||!inP(s.date))return;x.lines.forEach((l,li)=>{const by={};l.loadSvcs.forEach(v=>{if(String(v.k||'').indexOf('ag:')===0&&v.partyId){by[v.partyId]=(by[v.partyId]||0)+v.amount;ids[v.partyId]=1}});rows.push({saleId:s.id,date:s.date,inv:x.invNo||'#'+s.no,cont:l.cont||'حاوية '+(li+1),by,sum:Object.values(by).reduce((a,v)=>a+v,0)})})});
  const pays=D.payments.filter(p=>ids[p.partyId]&&inP(p.date)).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
  const agents=Object.keys(ids).filter(id=>get('parties',id)).map(id=>{const a=agentsRaw().find(x=>x.partyId===id),paid=pays.filter(p=>p.partyId===id).reduce((t,p)=>t+(p.dir==='in'?-1:1)*n(p.amount)*(p.cur==='USD'?n(p.rate):1),0),R=rows.filter(r=>r.by[id]>0);
    return{id,name:name('parties',id),rate:a?n(a.amount):0,on:!!a&&a.on!==false,listed:!!a,conts:R.length,earned:R.reduce((t,r)=>t+r.by[id],0),paid,bal:-((C.BAL[id]||{}).bal||0)}});
  return{rows,agents,pays}}
async function saveAgents(L,txt){const wb=writeBlock();if(wb){await say(WB_MSG[wb]);return}const s=JSON.parse(JSON.stringify(S())),t=new Date().toISOString();s.agents=L;s.edits=(s.edits||[]).concat([{at:t,ch:[txt],txt}]);await upsert('settings',s);await uploadAgents();afterSave('اتحفظ')}
VIEWS.comm=function(){const fl=UI.flt.rep||{},c=commData({from:fl.from,to:fl.to}),T=k=>c.agents.reduce((a,x)=>a+x[k],0);
  let h='<div class="vh"><button class="btn sm ghost" data-go="#/more">رجوع</button><h2>عمولات الشراء</h2><button class="btn sm" data-act="report" data-k="comm">PDF</button></div>';
  h+='<section class="card sum"><div class="kpis">'+kpi('الباقي للمناديب',N(f0(T('bal')))+' ج')+kpi('إجمالي العمولات',N(f0(T('earned')))+' ج',E.contN(c.rows.filter(r=>r.sum>0).length))+kpi('المدفوع',N(f0(T('paid')))+' ج')+'</div></section>';
  h+='<div class="two">'+c.agents.map(a=>'<section class="card ag'+(a.on?'':' off')+'"><div class="agh"><h2>'+esc(a.name)+'</h2>'+(a.listed?'<label class="sw"><input type="checkbox" data-agon="'+a.id+'"'+(a.on?' checked':'')+'><span>'+(a.on?'شغالة':'واقفة')+'</span></label>':'<span class="mut sm">مش في القايمة</span>')+'</div>'+
    '<div class="agr"><span>العمولة لكل حاوية</span><b><span class="num">'+f0(a.rate)+'</span> ج</b>'+(a.listed?'<button class="btn sm" data-act="agRate" data-id="'+a.id+'">غيّر القيمة</button>':'')+'</div>'+
    '<div class="kpis">'+kpi('حاويات',N(f0(a.conts)))+kpi('اتحسب له',N(f0(a.earned)))+kpi('الباقي له',N(f0(a.bal)))+'</div>'+
    '<div class="quick q2"><button class="btn pri" data-act="new" data-k="payment" data-party="'+a.id+'" data-dir="out">+ صرف دفعة</button><button class="btn" data-go="#/party/'+a.id+'">كشف الحساب</button></div></section>').join('')+'</div>';
  h+='<button class="btn ghost wide" data-act="agAdd">+ مندوب جديد</button><div class="hint">العمولة بتنزل لوحدها في حساب كل مندوب أول ما فاتورة بيع بالحاويات تتحفظ، وبتدخل في تكلفة الحاوية وربحيتها. لو غيّرت القيمة، التغيير بيمشي على الفواتير الجديدة بس. ولو حاوية معينة ليها اتفاق مختلف، عدّلها من جوه الفاتورة.</div>';
  h+='<div class="flt">'+fltIn('rep','from','من',fl.from)+fltIn('rep','to','إلى',fl.to)+'</div>';
  const A=c.agents;h+=c.rows.length?'<section class="card"><h2>العمولات لكل حاوية</h2><div class="tw"><table class="t"><tr><th>الفاتورة</th><th>الحاوية</th>'+A.map(a=>'<th>'+esc(a.name)+'</th>').join('')+'<th>الإجمالي</th></tr>'+c.rows.slice().reverse().map(r=>'<tr class="ck" data-act="edit" data-k="sale" data-id="'+r.saleId+'"><td><b class="num">'+esc(r.inv)+'</b><div class="mut sm">'+E.dmy(r.date)+'</div></td><td><span class="num">'+esc(r.cont)+'</span></td>'+A.map(a=>'<td class="v">'+(r.by[a.id]?f0(r.by[a.id]):'—')+'</td>').join('')+'<td class="v b">'+f0(r.sum)+'</td></tr>').join('')+'<tr class="tt"><td>الإجمالي</td><td>'+E.contN(c.rows.length)+'</td>'+A.map(a=>'<td class="v">'+f0(a.earned)+'</td>').join('')+'<td class="v">'+f0(T('earned'))+'</td></tr></table></div></section>':empty('لسه مفيش فواتير بيع بالحاويات في الفترة دي.');
  const ed=(S().edits||[]).filter(x=>/عمول/.test(x.txt||'')).slice(-5);if(ed.length)h+='<div class="enote">'+ed.map(x=>esc(editTxt(x))).join('<br>')+'</div>';
  return h};
function fltIn(k,f,l,v){return '<label>'+l+' <input data-flt="'+k+'.'+f+'" value="'+esc(v?E.dmy(v):'')+'" placeholder="يوم/شهر/سنة" inputmode="numeric"></label>'}
async function agRate(id){const a=agentsRaw().find(x=>x.partyId===id);if(!a)return;const nm=name('parties',id);const v=await askText('عمولة '+nm,a.amount,{label:'لكل حاوية (ج) — للفواتير الجديدة',num:1,ok:'حفظ',check:x=>E.parse(x.v)>=0?'':'الرقم مش مظبوط'});if(v===null)return;const q=E.parse(v);if(q===n(a.amount))return;
  await saveAgents(agentsRaw().map(x=>x.partyId===id?Object.assign({},x,{amount:q}):x),'عمولة '+nm+' لكل حاوية '+f0(n(a.amount))+' ← '+f0(q)+' ج')}
async function agAdd(){const v=await dlg({kind:'agent',title:'مندوب جديد',ok:'إضافة',fields:[{k:'name',label:'الاسم'},{k:'amount',label:'العمولة لكل حاوية (ج)',num:1,val:'10000'}],check:x=>!String(x.name||'').trim()?'اكتب الاسم':!(E.parse(x.amount)>0)?'العمولة مكتوبة غلط':agentsRaw().some(z=>name('parties',z.partyId)===String(x.name).trim())?'المندوب ده موجود':''});if(!v)return;
  const nm=String(v.name).trim();let p=D.parties.find(x=>x.type==='agent'&&x.name===nm);if(!p)p=await upsert('parties',{type:'agent',name:nm,openSide:'d'},true);if(!p)return;const q=E.parse(v.amount);await saveAgents(agentsRaw().concat([{partyId:p.id,amount:q,on:true}]),'عمولات: اتضاف '+nm+' — '+f0(q)+' ج للحاوية')}

/* ===== v2.0: متابعة الحاويات (بتتحفظ جوه سطر الحاوية في فاتورة البيع: trk) ===== */
const STG={load:'اتحملت',port:'في المينا',sail:'أبحرت',arr:'وصلت',done:'اتسلمت'},STO=['','load','port','sail','arr','done'];
const TRK_F={st:['الحالة','s'],line:['الخط الملاحي','t'],book:['رقم الحجز','t'],vessel:['الباخرة','t'],pod:['ميناء الوصول','t'],loadD:['تاريخ التحميل','d'],etd:['تاريخ الإبحار','d'],eta:['الوصول المتوقع','d'],docs:['إرسال أصول المستندات','d'],awb:['رقم بوليصة البريد','t'],note:['ملاحظات المتابعة','t']};
function days(a,b){return Math.round((Date.parse(b)-Date.parse(a))/864e5)}
function trackRows(){const L=[];D.sales.forEach(s=>{if(s.kind==='farz'||!s.cont)return;const x=C.SL[s.id];(s.lines||[]).forEach((l,i)=>{const t=l.trk||{};L.push({saleId:s.id,li:i,date:s.date,no:n(s.no),inv:x.invNo||'#'+s.no,cust:name('parties',s.customerId),cont:l.cont||'حاوية '+(i+1),bl:l.bl||'',tons:x.lines[i].tons,t,st:t.st||''})})});return L.sort((a,b)=>b.date.localeCompare(a.date)||b.no-a.no||a.li-b.li)}
function trkFlag(z){const t=z.t,td=today();if(z.st!=='arr'&&z.st!=='done'&&t.eta&&t.eta<td)return 'ميعاد الوصول عدّى من '+days(t.eta,td)+' يوم';if((z.st==='sail'||z.st==='arr')&&!t.docs)return 'أصول المستندات لسه ما اتبعتتش';return ''}
function trackWarn(L){return L.map(z=>[z,trkFlag(z)]).filter(x=>x[1]).slice(0,8).map(([z,f])=>'حاوية '+N(esc(z.cont))+' ('+N(esc(z.inv))+'): '+f+' · <a href="#/track">افتح</a>')}
/* التحصيل: دفعات العميل بتقفل أقدم مستحق الأول (الرصيد الافتتاحي وبعده الفواتير بالتاريخ) */
function duesRows(){const out=[],td=today();parties(CUST).forEach(p=>{const L=C.L[p.id]||[];let cr=L.reduce((a,e)=>a+e.cr,0);L.filter(e=>e.dr>0).forEach(e=>{const paid=Math.min(cr,e.dr);cr-=paid;const s=e.kind==='sale'?get('sales',e.ref):null,x=s&&C.SL[s.id],due=s&&s.dueDate||'';out.push({pid:p.id,cust:p.name,saleId:s?s.id:'',inv:s?(x.invNo||(x.kind==='farz'?'فرزة #':'#')+s.no):e.doc,date:e.date||'',due,amt:e.dr,paid,rest:e.dr-paid,usd:x&&x.cur==='USD'&&x.rate?(e.dr-paid)/x.rate:0,age:e.date?days(e.date,td):0,late:due&&e.dr-paid>0.5&&due<td?days(due,td):0})})});return out}
VIEWS.track=function(){const t=UI.trkTab||'cont';let h='<div class="vh"><button class="btn sm ghost" data-go="#/more">رجوع</button><h2>المتابعة</h2><button class="btn sm" data-act="report" data-k="'+(t==='cont'?'track':'dues')+'">PDF</button></div>'+seg('trkTab',[['cont','الحاويات'],['dues','التحصيل']],t);
  if(t==='cont'){const L=trackRows(),f=UI.trkSt||'open';const cnt=k=>L.filter(z=>z.st===k).length,show=f==='all'?L:f==='open'?L.filter(z=>z.st!=='done'):L.filter(z=>(z.st||'new')===f);
    h+='<div class="chips">'+[['open','الشغالة',L.length-cnt('done')],['new','لسه ما اتسجلتش',cnt('')]].concat(Object.keys(STG).map(k=>[k,STG[k],cnt(k)])).concat([['all','الكل',L.length]]).map(c=>'<button data-act="ui" data-k="trkSt" data-v="'+c[0]+'" class="'+(f===c[0]?'on':'')+'">'+c[1]+' <b class="num">'+c[2]+'</b></button>').join('')+'</div>';
    h+=show.length?'<div class="list tks">'+show.map(z=>{const i=STO.indexOf(z.st),fl=trkFlag(z),q=z.t;return '<button class="row tk" data-act="track" data-id="'+z.saleId+'" data-li="'+z.li+'"><div><div class="tkh"><b class="num">'+esc(z.cont)+'</b><span class="sts s-'+(z.st||'new')+'">'+(STG[z.st]||'لسه ما اتسجلتش')+'</span></div><div class="mut sm">'+N(esc(z.inv))+' · '+esc(z.cust)+' · '+N(f3(z.tons))+' طن</div><div class="bar" aria-hidden="true">'+[1,2,3,4,5].map(k=>'<i class="'+(k<=i?'f':'')+'"></i>').join('')+'</div>'+
      ([q.line,q.vessel,q.pod].filter(Boolean).length||q.eta?'<div class="sm">'+[q.line,q.vessel,q.pod].filter(Boolean).map(esc).join(' · ')+(q.eta?' · الوصول '+N(E.dmy(q.eta)):'')+'</div>':'')+(fl?'<div class="red sm">'+fl+'</div>':'')+'</div></button>'}).join('')+'</div>':empty(L.length?'مفيش حاويات في الحالة دي.':'الحاويات بتظهر هنا لوحدها أول ما تعمل فاتورة بيع.');return h}
  const R=duesRows(),op=R.filter(z=>z.rest>0.5),sum=(L,k)=>L.reduce((a,z)=>a+z[k],0);
  h+='<section class="card sum"><div class="kpis">'+kpi('لسه ما اتحصلش',N(f0(sum(op,'rest')))+' ج',op.length+' مستند')+kpi('متأخر عن ميعاده',N(f0(sum(op.filter(z=>z.late>0),'rest')))+' ج',op.filter(z=>z.late>0).length+' فاتورة')+kpi('اتحصل',N(f0(sum(R,'paid')))+' ج')+'</div></section>';
  h+=op.length?'<div class="list">'+op.sort((a,b)=>b.late-a.late||b.age-a.age).map(z=>'<button class="row" '+(z.saleId?'data-act="edit" data-k="sale" data-id="'+z.saleId+'"':'data-go="#/party/'+z.pid+'"')+'><div><b class="num">'+esc(z.inv)+'</b> <span class="mut">'+E.dmy(z.date)+'</span><div class="mut sm">'+esc(z.cust)+(z.paid>0.5?' · اتدفع منها '+N(f0(z.paid))+' ج':'')+(z.due?' · الميعاد '+N(E.dmy(z.due)):' · عمرها '+z.age+' يوم')+'</div>'+(z.late?'<div class="red sm">متأخرة '+z.late+' يوم</div>':'')+'</div><div class="amt">'+(z.usd?N('$'+f0(z.usd)):N(f0(z.rest))+'<small>ج</small>')+(z.usd?'<div class="mut sm">'+N(f0(z.rest))+' ج</div>':'')+'</div></button>').join('')+'</div>':empty('مفيش مستحقات على العملاء.');
  return h+'<div class="hint">التحصيلات بتقفل أقدم فاتورة الأول. الميعاد بيتكتب في فاتورة البيع (اختياري).</div>'};
FORMS.track=function(rec,o){const i=+(o&&o.li)||0,p='lines.'+i+'.trk',l=rec.lines[i]||{};if(!l.trk)l.trk={st:'load',loadD:rec.date};
  return{title:'متابعة '+esc(l.cont||'حاوية '+(i+1)),coll:'sales',rec,
  body:d=>'<div class="f full"><label>الحالة</label><div class="seg in2 stg">'+Object.keys(STG).map(k=>'<button type="button" data-fset="'+p+'.st" data-v="'+k+'" class="'+(getP(d,p+'.st')===k?'on':'')+'">'+STG[k]+'</button>').join('')+'</div></div>'+Object.keys(TRK_F).filter(k=>k!=='st').map(k=>fi(TRK_F[k][0],p+'.'+k,TRK_F[k][1]==='d'?{date:1}:{txt:1,full:k==='note'})).join(''),
  summary:d=>sumBox([['الفاتورة',esc(d.invNo||'#'+d.no)],['العميل',esc(name('parties',d.customerId))],['الكمية',f3(n(d.lines[i].tons))+' طن']]),
  validate:d=>{const e=[];Object.keys(TRK_F).forEach(k=>{if(TRK_F[k][1]==='d'&&String(getP(d,p+'.'+k)||'').charAt(0)==='!')e.push(TRK_F[k][0]+' مكتوب غلط (يوم/شهر/سنة)')});const t=d.lines[i].trk;if(!e.length&&t.etd&&t.eta&&t.eta<t.etd)e.push('الوصول المتوقع قبل تاريخ الإبحار');return e}}};

/* ===== v2.0: بحث في كل البرنامج ===== */
function findRows(q){const k=s=>String(s==null?'':s).toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[\u0660-\u0669]/g,c=>c.charCodeAt(0)-0x660).replace(/\s+/g,' ').trim(),w=k(q).split(' ').filter(Boolean);if(!w.length)return [];const out=[];
  const add=(t,s,sub,attr,date)=>{const y=k(t+' '+s+' '+sub);if(w.every(x=>y.indexOf(x)>=0))out.push({t,sub,attr,date:date||''})};
  D.parties.forEach(p=>add(p.name,[p.nameEn,p.phone,p.cr,p.tax].join(' '),E.PTYPES[p.type]||'','data-go="#/party/'+p.id+'"','9'));
  D.sales.forEach(s=>add((s.invNo||'بيع #'+s.no),(s.lines||[]).map(l=>[l.cont,l.bl,l.trk&&[l.trk.book,l.trk.vessel,l.trk.line,l.trk.awb].join(' ')].join(' ')).join(' ')+' '+(s.notes||''),name('parties',s.customerId)+' · '+E.dmy(s.date)+' · '+(s.lines||[]).map(l=>l.cont).filter(Boolean).join('، '),'data-act="edit" data-k="sale" data-id="'+s.id+'"',s.date));
  D.runs.forEach(r=>add('تشغيلة #'+r.no,r.notes||'',E.dmy(r.date)+' · '+name('factories',r.factoryId),'data-go="#/run/'+r.id+'"',r.date));
  [['purchases','purchase','فاتورة خام','supplierId'],['transports','transport','نقل','transporterId'],['payments','payment','دفعة / تحصيل','partyId'],['supplyIn','supplyIn','مستلزمات','supplierId']].forEach(z=>D[z[0]].forEach(x=>add(z[2]+' #'+x.no,[x.plate,x.ticketNo,x.lotNo,x.ref,x.invNo,x.notes,x.amount].join(' '),name('parties',x[z[3]])+' · '+E.dmy(x.date),'data-act="edit" data-k="'+z[1]+'" data-id="'+x.id+'"',x.date)));
  return out.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,60)}
function findHtml(){const q=UI.find||'',L=findRows(q);return q.trim()?(L.length?'<div class="list">'+L.map(x=>'<button class="row" '+x.attr+'><div><b>'+esc(x.t)+'</b><div class="mut sm">'+esc(x.sub)+'</div></div><div class="amt">‹</div></button>').join('')+'</div>':empty('مفيش نتيجة لـ «'+esc(q)+'».')):empty('اكتب رقم فاتورة، حاوية، بوليصة، حجز، عربية، أو اسم مورد أو عميل.')}
VIEWS.find=function(){setTimeout(()=>{const e=$('#findq');if(e&&document.activeElement!==e&&!F)e.focus()},30);return '<div class="vh"><h2>بحث</h2></div><input id="findq" class="findq" type="search" placeholder="رقم فاتورة، حاوية، بوليصة، اسم…" value="'+esc(UI.find||'')+'" autocomplete="off"><div id="findr">'+findHtml()+'</div>'};
document.addEventListener('input',e=>{if(e.target.id==='findq'){UI.find=e.target.value;$('#findr').innerHTML=findHtml()}});
document.addEventListener('change',async e=>{const id=e.target.dataset&&e.target.dataset.agon;if(!id)return;const on=e.target.checked;await saveAgents(agentsRaw().map(x=>x.partyId===id?Object.assign({},x,{on}):x),'عمولة '+name('parties',id)+(on?' اتشغلت':' اتوقفت')+' للفواتير الجديدة')});
document.addEventListener('click',e=>{const t=e.target.closest('[data-act]');if(!t)return;const a=t.dataset.act;
  if(a==='agRate')agRate(t.dataset.id);else if(a==='agAdd')agAdd();else if(a==='track')openK('track',t.dataset.id,{li:t.dataset.li});
  else if(a==='nextX'){NEXT=null;render()}else if(a==='nextGo'){const x=NEXT;NEXT=null;if(!x)return;if(x.go){if(location.hash===x.go)render();else location.hash=x.go}else{render();openK(x.k,null,{kind:x.kind,pid:x.pid})}}});

/* ===== الأحداث ===== */
document.addEventListener('click',async e=>{const t=e.target.closest('[data-go],[data-act],[data-fset],[data-ladd],[data-ldel]');if(!t)return;
  if(t.dataset.go){location.hash=t.dataset.go;return}
  if(t.dataset.fset){setP(F.d,t.dataset.fset,t.dataset.v);if(F.onChange)F.onChange(F.d,t.dataset.fset);drawForm();return}
  if(t.dataset.ladd){const a=getP(F.d,t.dataset.ladd)||[];a.push(JSON.parse(t.dataset.tpl));setP(F.d,t.dataset.ladd,a);drawForm();return}
  if(t.dataset.ldel){const p=t.dataset.ldel.split('.'),i=+p.pop(),a=getP(F.d,p.join('.'));a.splice(i,1);drawForm();return}
  const a=t.dataset.act;
  if(a==='ui'){UI[t.dataset.k]=t.dataset.v;render()}
  else if(a==='new')openK(t.dataset.k,null,{dir:t.dataset.dir,party:t.dataset.party,type:t.dataset.type,kind:t.dataset.kind,pid:t.dataset.pid});
  else if(a==='edit')openK(t.dataset.k,t.dataset.id);
  else if(a==='bomEdit'){if(F&&F.coll==='runs'){if(!await ask('تفتح مكونات التعبئة؟ التشغيلة اللي مفتوحة هتتقفل من غير حفظ.',{ok:'افتح',cancel:'رجوع'}))return;closeForm()}openForm(FORMS.bom())}
  else if(a==='ldOvr'||a==='ldAuto'){if(!F)return;const l=F.d.lines[+t.dataset.li],x=l&&l.ld&&l.ld[t.dataset.t][+t.dataset.j];if(!x)return;if(a==='ldOvr')x.ovr=true;else{delete x.ovr;syncLoad(F.d)}drawForm()}
  else if(a==='loadAutoOn'){if(!F)return;if(!await ask('مستلزمات التحميل (باليتات، زوايا، ستيكر كبير، داتا لوجر، استرتش) وخدمات الحاوية (عمولات المناديب، أوراق، إكراميات) هتتحسب لكل حاوية في الفاتورة دي بوحدات كاملة، وهتدخل في ربحيتها. البنود اليدوية المطابقة مش هتتحسب مرتين. تكمل؟'))return;F.d.autoLoad=true;syncLoad(F.d);drawForm()}
  else if(a==='costOvr'){if(!F)return;const c=F.d.costs[+t.dataset.i];if(c){c.ovr=true;drawForm()}}
  else if(a==='costAuto'){if(!F)return;const c=F.d.costs[+t.dataset.i];if(c){delete c.ovr;syncAuto(F.d);drawForm()}}
  else if(a==='supOvr'){if(!F)return;const l=F.d.supplies[+t.dataset.i];if(l){l.ovr=true;drawForm()}}
  else if(a==='supAuto'){if(!F)return;const l=F.d.supplies[+t.dataset.i];if(l){delete l.ovr;syncAuto(F.d);drawForm()}}
  else if(a==='supAutoOn'){if(!F)return;const ids=bomLines().map(l=>l.itemId),had=(F.d.supplies||[]).filter(l=>!l.auto&&ids.indexOf(l.itemId)>=0).length;if(!await ask((had?'هيتشال '+had+' سطر مستلزمات يدوي لأصناف موجودة في مكونات التعبئة، و':'')+'المستلزمات وخدمات الحاوية هتتحسب من الكراتين حسب مكونات التعبئة (بنود التكلفة اليدوية المطابقة مش هتتحسب مرتين). تكمل؟'))return;F.d.supplies=(F.d.supplies||[]).filter(l=>l.auto||ids.indexOf(l.itemId)<0);F.d.autoSup=true;syncAuto(F.d);drawForm()}
  else if(a==='allocManual'){if(!F)return;F.d.autoAlloc=false;(F.d.lines||[]).forEach(l=>{if(!hasAlloc(l)&&l.runId)l.alloc=[{runId:l.runId,kg:allocQty(F.d,l)}]});drawForm()}
  else if(a==='allocAuto'){if(!F)return;F.d.autoAlloc=true;allocSale(F.d,true);if(F.d.autoLoad)syncLoad(F.d);drawForm()}
  else if(a==='addConts'){if(!F)return;const L=await askContainers({},F.d);if(L&&F){F.d.lines=(F.d.lines||[]).concat(L);drawForm();toast('اتضاف '+L.length+' حاوية')}}
  else if(a==='rcvAll')recoverAll();else if(a==='rcvScan'){RCV=null;render()}
  else if(a==='fclose')closeForm();else if(a==='fsave')saveForm();else if(a==='fdel')delForm();else if(a==='fhist'){const c=F.coll,id=F.d.id;closeForm();location.hash='#/hist/'+c+'/'+encodeURIComponent(id)}
  else if(a==='toggleEst'){F.openEst=!F.openEst}
  else if(a==='estReset'){const v=get('varieties',F.d.varietyId);if(v){F.d.est=JSON.parse(JSON.stringify(v.est));F.openEst=true;drawForm()}}
  else if(a==='farzTemp'){const r=get('runs',t.dataset.id);if(!r)return;const v=await askText('سعر الفرزة المؤقت',r.farzTemp==null?'':r.farzTemp,{label:'للكيلو (ج) — للكمية اللي لسه ما اتباعتش. سيبه فاضي عشان تشيله',num:1,ok:'حفظ',check:x=>{const q=String(x.v==null?'':x.v).trim();return q!==''&&!(E.parse(q)>=0)?'الرقم مش مظبوط':''}});if(v===null)return;const p=E.parse(v);const nr=JSON.parse(JSON.stringify(r));nr.farzTemp=v.trim()===''?'':p;await upsert('runs',nr);toast(v.trim()===''?'اتشال السعر المؤقت':'اتحفظ السعر المؤقت')}
  else if(a==='syncNow'){SYNC.run()}
  else if(a==='syncLink'){const l=SYNC.link();if(!l)return;try{if(navigator.share){await navigator.share({title:'ربط جهاز — تكاليف الفراولة',text:l});return}}catch(x){if(x&&x.name==='AbortError')return}try{await navigator.clipboard.writeText(l);toast('الرابط اتنسخ')}catch(x){askText('انسخ الرابط ده',l,{ro:1,cancel:false,ok:'تمام'})}}
  else if(a==='syncJoin'){const v=$('#joinCode').value;const ok=await SYNC.join(v);if(ok){toast('الجهاز اتربط');render()}else render()}
  else if(a==='syncUnlink'){if(await ask('تفصل الجهاز ده عن السحابة؟ البيانات هتفضل على الجهاز بس مش هتتزامن.')){await SYNC.unlink();render()}}
  else if(a==='unarc')unArchive(t.dataset.id);
  if(a==='hrest')restoreVer(+t.dataset.i);
  if(a==='hback'){if(history.length>1)history.back();else location.hash='#/home'}
  else if(a==='backup')doBackup();else if(a==='restore')$('#restoreFile').click();
  else if(a==='fltclear'){delete UI.flt[t.dataset.id];render()}
  else if(a==='openref'){const k={loadSvc:'sale',open:'party',purchase:'purchase',transport:'transport',supplyIn:'supplyIn',payment:'payment',sale:'sale',saleExp:'sale'}[t.dataset.kind];if(k&&t.dataset.id)openK(k,t.dataset.id);else if(t.dataset.kind==='runCost')location.hash='#/run/'+t.dataset.id}
  else if(a==='report'){let id=t.dataset.id;if(t.dataset.from)id=$('#'+t.dataset.from).value;const fl=UI.flt.rep||{};
    if(t.dataset.k==='stmt'||t.dataset.k==='stmtUsd'){const pf=UI.flt[id]||{};RPT.open(t.dataset.k,{id,from:pf.from||fl.from,to:pf.to||fl.to})}else RPT.open(t.dataset.k,{id,from:fl.from,to:fl.to,asof:fl.asof})}
});
document.addEventListener('input',e=>{const el=e.target;
  if(el.dataset.flt){const [k,f]=el.dataset.flt.split('.');const v=E.parseDmy(el.value);UI.flt[k]=UI.flt[k]||{};if(v||el.value.trim()===''){UI.flt[k][f]=v||'';if(!el.closest('#sheet')){const pos=el.selectionStart,sel='[data-flt="'+el.dataset.flt+'"]';render();const ne=$(sel);if(ne){ne.focus();try{ne.setSelectionRange(pos,pos)}catch(x){}}}}return}
  if(el.dataset.sset){const v=E.parse(el.value);if(isFinite(v)&&v>0){S()[el.dataset.sset]=v;upsert('settings',S(),true)}return}
  if(!F||!el.dataset.p||el.tagName==='SELECT')return;
  if(el.dataset.date){const v=E.parseDmy(el.value);setP(F.d,el.dataset.p,v||('!'+el.value))}else setP(F.d,el.dataset.p,el.value);
  if(F.onChange)F.onChange(F.d,el.dataset.p);if(el.dataset.rr)drawForm();else liveSum()});
document.addEventListener('change',async e=>{const el=e.target;
  if(el.id==='costSel'){UI.costSel=el.value;render();window.scrollTo(0,0);return}if(el.id==='repSel'){UI.repSel=el.value;return}
  if(F&&F.onCommit&&el.dataset.p&&el.tagName==='INPUT'&&el.closest('#sheet'))F.onCommit(F.d,el.dataset.p);
  if(el.dataset.sflag){S()[el.dataset.sflag]=el.checked;await upsert('settings',S());render();toast(el.checked?'الصرف التلقائي شغال':'الصرف التلقائي واقف');return}
  if(el.id==='restoreFile'&&el.files[0]){await doRestore(el.files[0]);el.value='';return}
  if(el.dataset.actSel==='osItem'){const id=el.value;el.value='';if(!id)return;await openK('item',id);if(F&&F.coll==='items'){if(!(F.d.openStock||[]).length){F.d.openStock=[{locId:(D.factories[0]||{}).id||'',qty:'',cost:'',date:''}];drawForm()}const ln=$('#sheet .lines');if(ln){ln.scrollIntoView({block:'start'});$('#sheet').scrollTop-=60}}return}
  if(el.dataset.set){S()[el.dataset.set]=el.value;await upsert('settings',S());toast('اتغيرت طريقة الفرزة');return}
  if(!F)return;
  if(el.tagName==='SELECT'&&el.dataset.p){if(el.value==='__new'){quickNew(el.dataset.new,el);return}setP(F.d,el.dataset.p,el.value);if(F.onChange)F.onChange(F.d,el.dataset.p);drawForm();return}
  if(el.dataset.chk){const a=getP(F.d,el.dataset.chk)||[];const i=a.indexOf(el.value);if(el.checked&&i<0)a.push(el.value);if(!el.checked&&i>=0)a.splice(i,1);setP(F.d,el.dataset.chk,a);liveSum();return}
  if(el.dataset.bool){setP(F.d,el.dataset.bool,el.checked);drawForm()}});
document.addEventListener('toggle',e=>{if(F&&e.target.classList&&e.target.classList.contains('est'))F.openEst=e.target.open},true);
window.addEventListener('hashchange',()=>{window.scrollTo(0,0);if(route().v==='archive')ARC=null;render()});

/* v1.2.5: التشغيلات اللي اتصرفت تلقائي في 1.2.4 بمستلزمات/خدمات الحاوية — بتتشال منها (بتتصرف دلوقتي عند التحميل). المتعدل يدوي بيفضل كسطر يدوي. بيتسجل في سجل التعديل */
let MIG125=false;async function migrate125(){if(MIG125)return 0;MIG125=true;let k=0;try{const b=BOM(),LK=new Set(b.lines.filter(l=>l.stage==='load').map(l=>l.k)),SK=new Set(b.services.filter(v=>v.stage==='load').map(v=>v.k));
  for(const r of D.runs.slice()){if(!r.autoSup)continue;if(!(r.supplies||[]).some(l=>l.auto&&LK.has(l.bk))&&!(r.costs||[]).some(c=>c.auto&&SK.has(c.bk)))continue;
    const x=JSON.parse(JSON.stringify(r));const fix=(arr,K)=>(arr||[]).filter(l=>!(l.auto&&K.has(l.bk)&&!l.ovr)).map(l=>{if(l.auto&&K.has(l.bk)){delete l.auto;delete l.ovr;delete l.bk}return l});
    x.supplies=fix(x.supplies,LK);x.costs=fix(x.costs,SK);await upsert('runs',x,true,'ترحيل 1.2.5: مستلزمات وخدمات الحاوية اتنقلت للتحميل في فاتورة البيع');k++}}finally{MIG125=false}
  if(k){recompute();if(!F)render()}return k}
/* v1.2.6: أسعار الزوايا 20 ج والداتا لوجر 240 ج في المكونات المحفوظة لو فاضي/صفر، مع ملاحظة خفيفة. السعر اللي المستخدم كتبه لو مختلف ما بيتلمسش. */
let MIG126=false;async function migrate126(){if(MIG126)return 0;MIG126=true;let k=0;try{const r=E.patchBom126(S());if(r.changed){const x=r.s,t=new Date().toISOString();x.edits=(x.edits||[]).slice();x.edits.push({at:t,ch:[r.note],txt:r.note});await upsert('settings',x,true);k=1}}finally{MIG126=false}
  if(k){recompute();if(!F)render()}return k}
/* تصحيح رقم التسجيل الضريبي لفوسجا: 448-166-970 ← 448-166-670، والسجل الموجود مش بيتكتب فوقه من الـ seed */
let MIGTAX=false;async function migrateFussgaTax(){if(MIGTAX)return 0;MIGTAX=true;let k=0;try{for(const p of (D.parties||[]).slice()){if(p.tax!=='448-166-970'&&p.tax!=='448166970')continue;const x=Object.assign({},p,{tax:'448-166-670'});await upsert('parties',x,true,'تصحيح رقم التسجيل الضريبي');k++}}finally{MIGTAX=false}
  if(k){recompute();if(!F)render()}return k}
/* ===== البداية ===== */
/* v1.4.0: شغالين من الذاكرة (التخزين واقف) وبياناتنا جاية من السحابة: نكمّل البذور الناقصة (مصانع/أصناف/مستلزمات…) في الذاكرة بس ومن غير رفع — إعدادات السحابة هي اللي بتكسب */
async function memSeed(){const sd=E.seed();const have=await Store.loadAll(E.COLLS);const list=[];E.COLLS.forEach(c=>{if(c==='settings'&&have.settings.length)return;sd[c].forEach(v=>list.push([c,v]))});if(list.length)await Store.addMissing(list,{noOut:true,act:'seed'});return Store.loadAll(E.COLLS)}
async function start(){await Store.init();
  if(window.SYNC){try{await SYNC.boot()}catch(e){}}
  let d=await Store.loadAll(E.COLLS),pulled=false;
  /* الجهاز مربوط وفيه تخزين واقف أو فاضي (آيفون مسح تخزين الموقع مثلًا): نفتح البيانات من السحابة الأول قبل أي بذور (عشان إعدادات السحابة ما تتغطاش بإعدادات افتراضية أحدث) */
  if(window.SYNC&&SYNC.enabled&&!SYNC.state.okAt&&(!Store.ok||!d.settings.length)){const m=$('#main');if(m)m.innerHTML='<div class="empty">بيفتح بياناتك من السحابة…</div>';try{await Promise.race([SYNC.run(),new Promise(r=>setTimeout(r,15000))])}catch(e){}d=await Store.loadAll(E.COLLS);pulled=!!(SYNC.state.okAt&&d.settings.length)}
  /* v1.2.9: نسخة كاملة على الجهاز قبل أي ترحيل بعد كل تحديث للبرنامج */
  let pv;try{pv=await Store.meta('appVer')}catch(e){}if(pv!==VER){try{await Store.snapshot(pv?'قبل التحديث من '+pv+' لـ '+VER:'أول فتح بالنسخة '+VER,VER)}catch(e){}}
  /* البيانات الأساسية بتتضاف بس لو مش موجودة — عمرها ما بتغطي تسجيل موجود */
  const cloudOk=!!(window.SYNC&&SYNC.state.okAt);
  if(!Store.ok&&!cloudOk){const sd=E.seed();E.COLLS.forEach(c=>{if(!d[c].length)d[c]=sd[c]})}/* عرض بس — مفيش أي كتابة في الذاكرة ولا السحابة */
  else if(pulled||!Store.ok){d=await memSeed()}
  else if(!d.settings.length){const sd=E.seed();const list=[];E.COLLS.forEach(c=>sd[c].forEach(v=>list.push([c,v])));await Store.addMissing(list,{noOut:true,act:'seed'});d=await Store.loadAll(E.COLLS);if(!d.settings.length)d.settings=sd.settings}
  D=d;await migrateFussgaTax();recompute();await migrate125();await migrate126();try{await Store.meta('appVer',VER)}catch(e){}render();await restoreDraft();document.body.classList.add('ready');window.__ready=true;
  if(window.SYNC&&!start.done){start.done=1;SYNC.on(()=>{syncPill();paintBanner();if(route().v==='cloud'&&!F&&!(document.activeElement&&document.activeElement.id==='joinCode'))render()});await SYNC.init(window.APP)}}
window.APP={commData,agentsRaw,trackRows,duesRows,STG,agentSvcs,farzOpenRows,FGR,get F(){return F},editNotes,refRec,stmtNotes,reloadFromStore,get D(){return D},get C(){return C},S,get,name,statement,partyLabel,runLabel,balTxt,VER,esc,f0,f2,f1,f3,N,reload:start,upsert};
start();
})();
