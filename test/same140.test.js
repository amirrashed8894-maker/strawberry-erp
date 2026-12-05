// v1.4.0: الحسابات زي 1.3.3 بالظبط على كل السيناريوهات (core.js ما اتغيرش)، ونوع الشراء «فريش للتصنيع» وعدد الشكاير مالهمش أي تأثير على compute
const fs=require('fs'),cp=require('child_process'),path=require('path'),crypto=require('crypto');
const root=path.join(__dirname,'..');
const oldSrc=cp.execSync('git show b66ae63:core.js',{cwd:root});const old=path.join(require('os').tmpdir(),'core133.js');fs.writeFileSync(old,oldSrc);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
if(sha(oldSrc)!==sha(fs.readFileSync(path.join(root,'core.js')))){console.log('FAIL core.js changed');process.exit(1)}
console.log('core.js identical to 1.3.3 (sha256 '+sha(oldSrc).slice(0,12)+')');
const bk=path.join(root,'supabase/functions/serp-backup/core.js');
const A=require(old),B=require('../core.js');let k=0,fr=0,runs=0;
for(const f of fs.readdirSync(__dirname).filter(f=>/^scenario.*\.json$/.test(f))){const j=fs.readFileSync(__dirname+'/'+f,'utf8');
  const base=JSON.stringify(A.compute(JSON.parse(j).data));
  if(base!==JSON.stringify(B.compute(JSON.parse(j).data))){console.log('FAIL',f);process.exit(1)}k++;
  /* كل الفواتير فريش وبدون شكاير */
  const d=JSON.parse(j).data;d.purchases.forEach(p=>{p.ptype='fresh';delete p.sacks;delete p.sackKg});
  const c=B.compute(d);const strip=x=>JSON.stringify(x,(kk,v)=>kk==='rec'?undefined:v);
  const a2=JSON.parse(base);const cmp=o=>{const r=JSON.parse(JSON.stringify(o));Object.values(r.P||{}).forEach(p=>{delete p.rec;delete p.sacks;delete p.sackKg});return JSON.stringify(r)};
  if(cmp(A.compute(JSON.parse(j).data))!==cmp(c)){console.log('FAIL fresh variant differs',f);process.exit(1)}fr++;runs+=Object.keys(c.R).length;
  /* أعداد شكاير عشوائية */
  const d3=JSON.parse(j).data;d3.purchases.forEach((p,i)=>{p.sacks=100+i*37;p.sackKg=17+i});
  if(cmp(A.compute(JSON.parse(j).data))!==cmp(B.compute(d3))){console.log('FAIL sacks affect compute',f);process.exit(1)}}
console.log('compute identical to 1.3.3 on',k,'scenarios; fresh variant identical on',fr,'(',runs,'runs); sack counts never feed compute');
