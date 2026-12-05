-- صور كارتة الميزان (v1.4.0): جدول مرجع + bucket خاص. مفيش أي صلاحية لـ anon/authenticated؛ الوصول بس من Edge Function serp-attach (service role) بعد التحقق من رمز ربط الجهاز.
-- مفيش مسح نهائي: DELETE/TRUNCATE ممنوعين على الجدول (نفس trigger باقي مخطط serp)، والـ bucket من غير أي policy.
create table if not exists serp.attachments(
  ws uuid not null references serp.workspaces(id),
  id text not null,
  coll text not null default 'purchases',
  rec_id text,
  path text not null,
  bytes int not null,
  ctype text not null default 'image/jpeg',
  w int, h int,
  device text,
  created_at timestamptz not null default now(),
  primary key(ws,id)
);
create index if not exists attachments_rec on serp.attachments(ws,coll,rec_id);
alter table serp.attachments enable row level security;
revoke all on serp.attachments from public, anon, authenticated;
drop trigger if exists attachments_nodelete on serp.attachments;
create trigger attachments_nodelete before delete or update on serp.attachments for each row execute function serp.tg_nodelete();
drop trigger if exists attachments_notruncate on serp.attachments;
create trigger attachments_notruncate before truncate on serp.attachments for each statement execute function serp.tg_nodelete();
-- bucket خاص (public=false) — حد أقصى 4MB للملف وJPEG بس
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('serp-attachments','serp-attachments',false,4194304,array['image/jpeg'])
on conflict (id) do update set public=false, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;
