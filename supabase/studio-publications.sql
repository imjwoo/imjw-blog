-- Upgrade after studio-setup.sql. Draft sources stay private.
begin;

create table public.studio_publications (
  id uuid primary key references public.studio_placements(id) on delete cascade,
  post_slug text not null,
  anchor_id text not null,
  preview_path text not null check (preview_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]png$'),
  caption text not null,
  updated_at timestamptz not null default now()
);
create index studio_publications_post_idx on public.studio_publications(post_slug);
create index studio_publications_preview_idx on public.studio_publications(preview_path);
alter table public.studio_publications enable row level security;
revoke all on public.studio_publications from anon, authenticated;
grant select on public.studio_publications to anon, authenticated, service_role;
grant insert, update, delete on public.studio_publications to authenticated, service_role;

create policy "Visitors read published drawings" on public.studio_publications
  for select to anon, authenticated using (true);
create policy "Only owner writes publications" on public.studio_publications
  for all to authenticated
  using (exists(select 1 from public.studio_admins where user_id = (select auth.uid())))
  with check (exists(select 1 from public.studio_admins where user_id = (select auth.uid())));

-- Invoker permissions and RLS are retained: no privileged function is needed.
create function public.sync_studio_publication() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.studio_publications(id, post_slug, anchor_id, preview_path, caption)
  values (new.id, new.post_slug, new.anchor_id, new.preview_path, new.caption)
  on conflict(id) do update set
    post_slug = excluded.post_slug, anchor_id = excluded.anchor_id,
    preview_path = excluded.preview_path, caption = excluded.caption,
    updated_at = pg_catalog.now();
  return new;
end;
$$;
revoke all on function public.sync_studio_publication() from public, anon, authenticated;
create trigger publish_studio_placement after insert or update on public.studio_placements
  for each row execute function public.sync_studio_publication();

-- Preserve the versions the owner has already explicitly placed in a post.
insert into public.studio_publications(id, post_slug, anchor_id, preview_path, caption)
select id, post_slug, anchor_id, preview_path, caption from public.studio_placements;

-- The private bucket remains private. Only explicitly published PNGs can be read.
create policy "Visitors read published PNG only" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'studio' and exists (
      select 1 from public.studio_publications p where p.preview_path = storage.objects.name
    )
  );

alter table public.studio_publications replica identity full;
alter publication supabase_realtime add table public.studio_publications;

commit;
