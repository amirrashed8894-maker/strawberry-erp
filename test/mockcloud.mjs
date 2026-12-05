// سحابة مزيفة بالكامل (من غير أي اتصال حقيقي): نفس منطق serp_push/serp_pull/serp_check + serp_push_hist/serp_history + دالة serp-attach
export class MockCloud{
  constructor(key,name='ws-test'){this.key=key;this.name=name;this.recs=new Map();this.seq=1000;this.hist=[];this.atts=new Map();this.log=[];this.down=false;this.pushCount=0;this.deleteOps=0}
  ok(k){return k===this.key}
  push(rows){let n=0;for(const x of rows){if(!x.data||typeof x.data!=='object'||!Object.keys(x.data).length||!x.id)continue;const k=x.coll+':'+x.id,cur=this.recs.get(k),ts=Date.parse(x.updated_at);
    if(cur&&Date.parse(cur.updated_at)>ts)continue;if(cur&&JSON.stringify(cur.data)===JSON.stringify(x.data)&&!!cur.deleted===!!x.deleted)continue;
    this.recs.set(k,{coll:x.coll,id:x.id,data:x.data,updated_at:x.updated_at,deleted:!!x.deleted,seq:++this.seq});n++}this.pushCount+=n;return{ok:true,written:n,skipped:0}}
  pull(since,limit){const L=[...this.recs.values()].filter(r=>r.seq>(since||0)).sort((a,b)=>a.seq-b.seq).slice(0,Math.min(limit||1000,2000));return{ok:true,rows:L}}
  live(c){return [...this.recs.values()].filter(r=>r.coll===c&&!r.deleted)}
  async install(ctx){
    const H={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, content-type, x-erp-key, x-erp-device, x-att-op, x-att-id, x-att-meta','access-control-allow-methods':'POST,OPTIONS'};
    await ctx.route(/supabase\.co/,async r=>{const q=r.request(),u=new URL(q.url());
      if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:H});
      if(this.down)return r.abort('connectionrefused');
      const fn=u.pathname.split('/').pop();
      if(u.pathname.includes('/functions/v1/serp-attach')){const h=q.headers();const k=h['x-erp-key'],op=h['x-att-op'],id=h['x-att-id'];this.log.push({fn:'attach:'+op,id,authed:this.ok(k)});
        if(!this.ok(k))return r.fulfill({status:401,headers:H,contentType:'application/json',body:JSON.stringify({ok:false,error:'bad key'})});
        if(op==='put'){const b=q.postDataBuffer();if(!b||b[0]!==0xff||b[1]!==0xd8)return r.fulfill({status:415,headers:H,contentType:'application/json',body:JSON.stringify({ok:false,error:'not jpeg'})});
          if(this.atts.has(id))return r.fulfill({status:200,headers:H,contentType:'application/json',body:JSON.stringify({ok:true,id,existed:true})});
          this.atts.set(id,{buf:b,meta:JSON.parse(h['x-att-meta']||'{}')});return r.fulfill({status:200,headers:H,contentType:'application/json',body:JSON.stringify({ok:true,id,bytes:b.length})})}
        if(op==='get'){const a=this.atts.get(id);if(!a)return r.fulfill({status:404,headers:H,contentType:'application/json',body:'{"ok":false}'});return r.fulfill({status:200,headers:H,contentType:'image/jpeg',body:a.buf})}
        return r.fulfill({status:400,headers:H,body:'{}'})}
      let b={};try{b=JSON.parse(q.postData()||'{}')}catch(e){}this.log.push({fn,authed:this.ok(b.p_key)});
      const bad=()=>r.fulfill({status:401,headers:H,contentType:'application/json',body:JSON.stringify({code:'28000',message:'serp: bad key'})});
      const js=o=>r.fulfill({status:200,headers:H,contentType:'application/json',body:JSON.stringify(o)});
      if(fn==='serp_check')return js(this.ok(b.p_key)?{ok:true,name:this.name,records:this.recs.size,deleted:0,max_seq:this.seq,last_backup:null}:{ok:false});
      if(!this.ok(b.p_key))return bad();
      if(fn==='serp_push')return js(this.push(b.p_rows||[]));
      if(fn==='serp_pull')return js(this.pull(b.p_since,b.p_limit));
      if(fn==='serp_push_hist'){(b.p_rows||[]).forEach(x=>this.hist.push(x));return js({ok:true,written:(b.p_rows||[]).length})}
      if(fn==='serp_history')return js({ok:true,rows:this.hist.filter(h=>h.coll===b.p_coll&&h.id===b.p_id)});
      return r.fulfill({status:404,headers:H,body:'{}'})})}
}
