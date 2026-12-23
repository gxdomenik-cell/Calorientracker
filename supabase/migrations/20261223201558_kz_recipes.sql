-- Eigene Rezepte. Die Zutaten stehen mit ihren Nährwerten je 100 g oder ml als Kopie darin, wie bei den Favoriten.
create table public.kz_recipes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (length(btrim(name)) between 1 and 120),
  meals      text[] not null default '{}' check (meals <@ array['fruehstueck','mittag','abend','snack']),
  portions   integer not null default 1 check (portions between 1 and 20),
  minutes    integer check (minutes between 1 and 1440),
  steps      text check (length(steps) <= 5000),
  items      jsonb not null check (case when jsonb_typeof(items) = 'array' then jsonb_array_length(items) between 1 and 60 else false end),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index kz_recipes_user on public.kz_recipes (user_id);

alter table public.kz_recipes enable row level security;
create policy kz_recipes_own on public.kz_recipes
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy kz_recipes_member on public.kz_recipes as restrictive for all to authenticated
  using (exists (select 1 from public.kz_members m where m.user_id = (select auth.uid())));

revoke all on public.kz_recipes from anon, authenticated;
grant select, insert, update, delete on public.kz_recipes to authenticated;
grant all on public.kz_recipes to service_role;
