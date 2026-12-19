-- Apply after studio-publications.sql. Existing drawings/publications are preserved.
begin;
alter table public.studio_placements
  drop constraint studio_placements_drawing_id_fkey,
  add constraint studio_placements_drawing_id_fkey
    foreign key (drawing_id) references public.studio_drawings(id) on delete cascade;
commit;
