-- Run once in a dedicated Supabase project's SQL editor.
-- Create the owner with Auth > Users first, then add their UUID to studio_admins.
begin;

create table public.studio_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.studio_admins enable row level security;
revoke all on public.studio_admins from anon, authenticated;
grant select on public.studio_admins to authenticated;
create policy "Owner can check membership" on public.studio_admins
  for select to authenticated using (user_id = (select auth.uid()));

create table public.studio_drawings (
  id uuid primary key,
  title text not null check (char_length(title) between 1 and 200),
  scene_path text not null,
  preview_path text not null,
  revision integer not null check (revision > 0),
  updated_at timestamptz not null default now()
);
create table public.studio_placements (
  id uuid primary key,
  post_slug text not null check (char_length(post_slug) between 1 and 200),
  anchor_id text not null check (char_length(anchor_id) between 1 and 200),
  drawing_id uuid not null references public.studio_drawings(id),
  preview_path text not null,
  caption text not null check (char_length(caption) between 1 and 1000),
  unique(post_slug, anchor_id, drawing_id)
);
create index studio_placements_post_idx on public.studio_placements(post_slug);

alter table public.studio_drawings enable row level security;
alter table public.studio_placements enable row level security;
revoke all on public.studio_drawings, public.studio_placements from anon, authenticated;
grant select, insert, update, delete on public.studio_drawings, public.studio_placements to authenticated;
grant select on public.studio_drawings, public.studio_placements to service_role;

create policy "Only studio owner" on public.studio_drawings for all to authenticated
  using (exists(select 1 from public.studio_admins where user_id = (select auth.uid())))
  with check (exists(select 1 from public.studio_admins where user_id = (select auth.uid())));
create policy "Only studio owner" on public.studio_placements for all to authenticated
  using (exists(select 1 from public.studio_admins where user_id = (select auth.uid())))
  with check (exists(select 1 from public.studio_admins where user_id = (select auth.uid())));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('studio', 'studio', false, 20971520, array['application/json', 'image/png']);

-- Files are immutable revisions. No UPDATE/overwrite policy is provided.
create policy "Owner reads studio files" on storage.objects for select to authenticated
  using (bucket_id = 'studio' and exists(select 1 from public.studio_admins where user_id = (select auth.uid())));
create policy "Owner uploads studio files" on storage.objects for insert to authenticated
  with check (bucket_id = 'studio' and exists(select 1 from public.studio_admins where user_id = (select auth.uid())));
create policy "Owner removes failed uploads" on storage.objects for delete to authenticated
  using (bucket_id = 'studio' and exists(select 1 from public.studio_admins where user_id = (select auth.uid())));

commit;

-- After creating the account (e.g. my-id@studio.imjwoo.com), run separately:
-- insert into public.studio_admins(user_id) values ('OWNER_AUTH_USER_UUID');
-- Disable public signups in Auth settings. Never put a service role key in NEXT_PUBLIC_*.
