// صور كارتة الميزان — رفع وقراية بدون bucket عام. نشر الدالة: supabase functions deploy serp-attach --no-verify-jwt  (التحقق برمز ربط الجهاز، مش JWT)
// POST  x-att-op: put  | x-erp-key: رمز الربط | x-att-id | x-att-meta (JSON: coll, rec, w, h) | body = JPEG ≤ 4MB  → {ok,id,bytes}
// POST  x-att-op: get  | x-erp-key | x-att-id → بايتات الصورة (image/jpeg) لو تبع نفس مساحة العمل
// مفيش op للمسح: الصور مبتتمسحش من السحابة أبدًا (الإخفاء من الفاتورة علامة داخل الفاتورة بس).
import postgres from "npm:postgres@3.4.4";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const BUCKET = "serp-attachments", MAX = 4 * 1024 * 1024;
const CORS: Record<string, string> = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-erp-key, x-erp-device, x-att-op, x-att-id, x-att-meta", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", ...CORS } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  const key = req.headers.get("x-erp-key") || "", op = req.headers.get("x-att-op") || "", id = req.headers.get("x-att-id") || "";
  if (!/^[A-Za-z0-9_\-]{20,}$/.test(key)) return json({ ok: false, error: "bad key" }, 401);
  if (!/^ph[a-z0-9]{6,40}$/.test(id)) return json({ ok: false, error: "bad id" }, 400);
  const w = (await sql`select serp.ws_of(${key}) as ws`)[0]?.ws;
  if (!w) return json({ ok: false, error: "bad key" }, 401);
  const path = `${w}/${id}.jpg`;
  if (op === "put") {
    const ex = await sql`select bytes from serp.attachments where ws=${w} and id=${id}`;
    if (ex.length) return json({ ok: true, id, bytes: ex[0].bytes, existed: true }); // رفع مكرر (إعادة محاولة) — مفيش كتابة فوق
    const buf = new Uint8Array(await req.arrayBuffer());
    if (!buf.length || buf.length > MAX) return json({ ok: false, error: "size" }, 413);
    if (!(buf[0] === 0xff && buf[1] === 0xd8)) return json({ ok: false, error: "not jpeg" }, 415);
    let m: any = {}; try { m = JSON.parse(req.headers.get("x-att-meta") || "{}"); } catch (_) { /* */ }
    const up = await sb.storage.from(BUCKET).upload(path, buf, { contentType: "image/jpeg", upsert: false });
    if (up.error && !/exists|Duplicate/i.test(up.error.message)) return json({ ok: false, error: "storage: " + up.error.message }, 500);
    await sql`insert into serp.attachments(ws,id,coll,rec_id,path,bytes,w,h,device) values(${w},${id},${String(m.coll || "purchases").slice(0, 30)},${String(m.rec || "").slice(0, 80)},${path},${buf.length},${+m.w || null},${+m.h || null},${(() => { try { return decodeURIComponent(req.headers.get("x-erp-device") || ""); } catch (_) { return ""; } })().slice(0, 80)}) on conflict (ws,id) do nothing`;
    return json({ ok: true, id, bytes: buf.length });
  }
  if (op === "get") {
    const r = await sql`select path from serp.attachments where ws=${w} and id=${id}`;
    if (!r.length) return json({ ok: false, error: "not found" }, 404);
    const d = await sb.storage.from(BUCKET).download(r[0].path);
    if (d.error || !d.data) return json({ ok: false, error: "storage" }, 500);
    return new Response(d.data, { status: 200, headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600", ...CORS } });
  }
  return json({ ok: false, error: "op" }, 400);
});
