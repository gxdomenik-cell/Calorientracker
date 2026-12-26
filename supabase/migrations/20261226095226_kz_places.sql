-- Stammlokale: eigene Lokale mit den Gerichten, die man dort isst. Ein Gericht ist ein Favorit, der zu einem Lokal gehört.
create table public.kz_places (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (length(btrim(name)) between 1 and 60),
  picture    text not null check (picture ~ '^[a-z]{1,40}$'),
  created_at timestamptz not null default now(),
  unique (user_id, id)
);

alter table public.kz_places enable row level security;
create policy kz_places_own on public.kz_places
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy kz_places_member on public.kz_places as restrictive for all to authenticated
  using (exists (select 1 from public.kz_members m where m.user_id = (select auth.uid())));

revoke all on public.kz_places from anon, authenticated;
grant select, insert, update, delete on public.kz_places to authenticated;
grant all on public.kz_places to service_role;

-- Leer heißt: ein Liebling ohne Lokal. Über beide Spalten kann niemand ein Gericht in ein fremdes Lokal legen.
alter table public.kz_favorites
  add column place_id uuid,
  add constraint kz_favorites_place_fkey foreign key (user_id, place_id) references public.kz_places (user_id, id) on delete cascade;
create index kz_favorites_place on public.kz_favorites (user_id, place_id);
