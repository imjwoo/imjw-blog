-- Dedicated private PDF notes. No publication trigger or public read policy.
begin;
create table public.studio_pdf_notes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check(char_length(title) between 1 and 200),
  source_path text not null,
  annotation_path text not null,
  page_count integer not null check(page_count between 1 and 100),
  revision integer not null check(revision > 0),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  check(source_path like user_id::text || '/' || id::text || '/%.pdf'),
  check(annotation_path like user_id::text || '/' || id::text || '/%.json')
);
alter table public.studio_pdf_notes enable row level security;
revoke all on public.studio_pdf_notes from anon, authenticated;
grant select,insert,update on public.studio_pdf_notes to authenticated;
grant all on public.studio_pdf_notes to service_role;
create policy "PDF notes belong to the studio owner" on public.studio_pdf_notes for all to authenticated
using(user_id=(select auth.uid()) and exists(select 1 from public.studio_admins where user_id=(select auth.uid())))
with check(user_id=(select auth.uid()) and exists(select 1 from public.studio_admins where user_id=(select auth.uid())));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('studio-pdf-notes','studio-pdf-notes',false,20971520,array['application/pdf','application/json']);
create policy "PDF owner reads files" on storage.objects for select to authenticated
using(bucket_id='studio-pdf-notes' and (storage.foldername(name))[1]=(select auth.uid())::text and exists(select 1 from public.studio_admins where user_id=(select auth.uid())));
create policy "PDF owner uploads immutable files" on storage.objects for insert to authenticated
with check(bucket_id='studio-pdf-notes' and (storage.foldername(name))[1]=(select auth.uid())::text and exists(select 1 from public.studio_admins where user_id=(select auth.uid())));
create policy "PDF owner removes failed uploads" on storage.objects for delete to authenticated
using(bucket_id='studio-pdf-notes' and (storage.foldername(name))[1]=(select auth.uid())::text and exists(select 1 from public.studio_admins where user_id=(select auth.uid())));
commit;
