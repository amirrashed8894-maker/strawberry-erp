/* صور كارتة الميزان (v1.4.0) — ضغط على الجهاز، طابور رفع (يشتغل أوفلاين)، تخزين خاص في السحابة (Storage bucket خاص بدون رابط عام).
   الصورة المرفوعة مبتتمسحش من السحابة أبدًا؛ «إخفاء» صورة من الفاتورة = علامة arch على المرجع داخل الفاتورة (والنسخة القديمة محفوظة في سجل التعديلات).
   الوصول بدالة serp-attach ومعاها رمز ربط الجهاز (نفس رمز المزامنة) — من غيره مفيش قراءة ولا رفع. */
(function(g){
'use strict';
const CFG=g.ERP_CLOUD||{},URL_=(CFG.url||'')+'/functions/v1/serp-attach',MAXSIDE=1600,Q=0.75,THS=120,THQ=0.55,MAXN=12,MAXB=3*1024*1024;
const PRE='att:',cache={};let busy=null;
const uid=()=>'ph'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function loadImg(file){return new Promise((res,rej)=>{
  if(g.createImageBitmap){g.createImageBitmap(file,{imageOrientation:'from-image'}).then(res,()=>fallback())}else fallback();
  function fallback(){const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{res(im);setTimeout(()=>URL.revokeObjectURL(u),3000)};im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('bad-image'))};im.src=u}})}
function draw(img,side,q){const w0=img.width||img.naturalWidth,h0=img.height||img.naturalHeight,k=Math.min(1,side/Math.max(w0,h0)),w=Math.max(1,Math.round(w0*k)),h=Math.max(1,Math.round(h0*k));
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);return{c,w,h,q}}
const toBlob=(c,q)=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('toBlob')),'image/jpeg',q));
const toBuf=b=>new Promise((res,rej)=>{if(b.arrayBuffer)return b.arrayBuffer().then(res,rej);const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsArrayBuffer(b)});
/* ضغط: الضلع الأطول 1600px وJPEG ~0.75 + صورة مصغرة 120px بتتحفظ جوه الفاتورة نفسها (عشان تظهر فورًا وأوفلاين) */
async function compress(file){const img=await loadImg(file);const a=draw(img,MAXSIDE,Q);let blob=await toBlob(a.c,Q);let q=Q;while(blob.size>MAXB&&q>0.4){q-=0.1;blob=await toBlob(a.c,q)}
  const t=draw(a.c,THS,THQ);const th=t.c.toDataURL('image/jpeg',THQ);if(img.close)try{img.close()}catch(e){}
  return{buf:await toBuf(blob),w:a.w,h:a.h,bytes:blob.size,th}}
async function add(file,ctx){const z=await compress(file);const id=uid();const ref={id,at:new Date().toISOString(),w:z.w,h:z.h,bytes:z.bytes,th:z.th};
  await Store.meta(PRE+id,{id,buf:z.buf,type:'image/jpeg',coll:ctx&&ctx.coll||'purchases',rec:ctx&&ctx.rec||'',w:z.w,h:z.h,tries:0,at:ref.at});cache[id]=URL.createObjectURL(new Blob([z.buf],{type:'image/jpeg'}));
  if(g.SYNC)g.SYNC.kick(200);return ref}
async function queued(){const L=await Store.all('meta');return L.filter(m=>String(m.k).indexOf(PRE)===0).map(m=>m.v).filter(v=>v&&v.buf)}
async function pending(){try{return (await queued()).length}catch(e){return 0}}
async function isQueued(id){try{return !!(await Store.meta(PRE+id))}catch(e){return false}}
function hdr(extra){const k=g.SYNC&&SYNC.getKey();return Object.assign({'apikey':CFG.key,'Authorization':'Bearer '+CFG.key,'x-erp-key':k||'','x-erp-device':encodeURIComponent((g.SYNC&&SYNC.getDevice())||'')},extra||{})}
async function upOne(a){const r=await fetch(URL_,{method:'POST',headers:hdr({'Content-Type':'image/jpeg','x-att-op':'put','x-att-id':a.id,'x-att-meta':JSON.stringify({coll:a.coll,rec:a.rec,w:a.w,h:a.h})}),body:a.buf});
  const j=await r.json().catch(()=>null);if(!r.ok||!j||!j.ok){const e=new Error((j&&j.error)||('HTTP '+r.status));e.status=r.status;throw e}return j}
/* رفع كل الصور المستنية — بيتنادى من المزامنة. الصورة بتتشال من الجهاز بعد ما السيرفر يأكد وصولها بس */
async function flush(){if(busy)return busy;busy=(async()=>{let n=0;try{if(!g.SYNC||!SYNC.getKey()||!navigator.onLine)return 0;
  for(const a of await queued()){try{await upOne(a);await Store.metaDel(PRE+a.id);n++}catch(e){a.tries=(a.tries||0)+1;a.err=String(e.message||e).slice(0,80);try{await Store.meta(PRE+a.id,a)}catch(x){}
    if(e.status===401||e.status===403||e.status===404||e.status===0||/Failed to fetch|Load failed|NetworkError/i.test(String(e.message)))break}}}finally{busy=null}return n})();return busy}
/* عرض الصورة كاملة: من الجهاز لو لسه مستنية رفع، وإلا من السحابة (بالرمز). بيرجّع blob URL */
async function url(id){if(cache[id])return cache[id];
  const q=await Store.meta(PRE+id).catch(()=>null);if(q&&q.buf){return cache[id]=URL.createObjectURL(new Blob([q.buf],{type:'image/jpeg'}))}
  if(!g.SYNC||!SYNC.getKey())throw new Error('الجهاز مش مربوط بالسحابة');if(!navigator.onLine)throw new Error('مفيش نت دلوقتي');
  const r=await fetch(URL_,{method:'POST',headers:hdr({'x-att-op':'get','x-att-id':id})});if(!r.ok)throw new Error(r.status===404?'الصورة لسه ما وصلتش السحابة':'تعذر فتح الصورة ('+r.status+')');
  return cache[id]=URL.createObjectURL(await r.blob())}
g.ATT={add,flush,pending,isQueued,url,compress,MAXN,uid};
})(window);
