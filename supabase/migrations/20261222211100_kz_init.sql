create extension if not exists pg_trgm with schema extensions;

-- Bundeslebensmittelschlüssel, für alle Angemeldeten nur lesbar
create table public.kz_foods (
  code     text primary key,
  name     text not null,
  kcal     numeric,
  protein  numeric,
  carbs    numeric,
  fat      numeric,
  sugar    numeric,
  fiber    numeric,
  sat_fat  numeric,
  salt     numeric
);
create index kz_foods_name_trgm on public.kz_foods
  using gin (name extensions.gin_trgm_ops);

-- Eigene und per Barcode gefundene Produkte
create table public.kz_products (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  barcode    text,
  name       text not null,
  brand      text,
  base_unit  text not null default 'g' check (base_unit in ('g','ml')),
  serving    numeric check (serving > 0),
  kcal       numeric not null check (kcal >= 0),
  protein    numeric check (protein >= 0),
  carbs      numeric check (carbs >= 0),
  fat        numeric check (fat >= 0),
  sugar      numeric check (sugar >= 0),
  fiber      numeric check (fiber >= 0),
  sat_fat    numeric check (sat_fat >= 0),
  salt       numeric check (salt >= 0),
  source     text not null check (source in ('off','label','manual')),
  updated_at timestamptz not null default now(),
  unique (user_id, barcode)
);

-- Tagebuch: Nährwerte je 100 werden als Kopie gespeichert,
-- damit alte Tage sich nie nachträglich ändern
create table public.kz_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day         date not null,
  meal        text not null check (meal in ('fruehstueck','mittag','abend','snack')),
  name        text not null,
  amount      numeric not null check (amount > 0 and amount <= 5000),
  unit        text not null default 'g' check (unit in ('g','ml')),
  kcal_100    numeric not null check (kcal_100 >= 0),
  protein_100 numeric check (protein_100 >= 0),
  carbs_100   numeric check (carbs_100 >= 0),
  fat_100     numeric check (fat_100 >= 0),
  sugar_100   numeric check (sugar_100 >= 0),
  fiber_100   numeric check (fiber_100 >= 0),
  sat_fat_100 numeric check (sat_fat_100 >= 0),
  salt_100    numeric check (salt_100 >= 0),
  kcal        numeric generated always as (kcal_100 * amount / 100) stored,
  protein     numeric generated always as (protein_100 * amount / 100) stored,
  carbs       numeric generated always as (carbs_100 * amount / 100) stored,
  fat         numeric generated always as (fat_100 * amount / 100) stored,
  source      text not null check (source in ('bls','product','ai_estimate','manual')),
  source_ref  text,
  created_at  timestamptz not null default now()
);
create index kz_entries_user_day on public.kz_entries (user_id, day);

create table public.kz_favorites (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null,
  items      jsonb not null check (jsonb_typeof(items) = 'array'),
  created_at timestamptz not null default now()
);

create table public.kz_settings (
  user_id      uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  goal_kcal    integer check (goal_kcal > 0),
  goal_protein integer check (goal_protein > 0),
  goal_carbs   integer check (goal_carbs > 0),
  goal_fat     integer check (goal_fat > 0)
);

-- Zählt KI-Scans. Enthält weder Bild noch Ergebnis.
create table public.kz_scan_log (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  mode       text not null check (mode in ('meal','label')),
  created_at timestamptz not null default now()
);
create index kz_scan_log_user_time on public.kz_scan_log (user_id, created_at);

alter table public.kz_foods     enable row level security;
alter table public.kz_products  enable row level security;
alter table public.kz_entries   enable row level security;
alter table public.kz_favorites enable row level security;
alter table public.kz_settings  enable row level security;
alter table public.kz_scan_log  enable row level security;

create policy kz_foods_read on public.kz_foods
  for select to authenticated using (true);
create policy kz_products_own on public.kz_products
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy kz_entries_own on public.kz_entries
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy kz_favorites_own on public.kz_favorites
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy kz_settings_own on public.kz_settings
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy kz_scan_log_read on public.kz_scan_log
  for select to authenticated using (user_id = (select auth.uid()));

-- Rechte ausdrücklich setzen
revoke all on public.kz_foods, public.kz_products, public.kz_entries,
  public.kz_favorites, public.kz_settings, public.kz_scan_log from anon, authenticated;
grant select on public.kz_foods, public.kz_scan_log to authenticated;
grant select, insert, update, delete on public.kz_products, public.kz_entries,
  public.kz_favorites, public.kz_settings to authenticated;
grant all on public.kz_foods, public.kz_products, public.kz_entries,
  public.kz_favorites, public.kz_settings, public.kz_scan_log to service_role;

-- Unscharfe Suche, auch bei Tippfehlern
create function public.kz_search_foods(q text, max_rows integer default 8)
returns setof public.kz_foods
language sql stable security invoker
set search_path = ''
as $$
  select f.*
  from public.kz_foods f
  where f.kcal is not null
    and (f.name ilike '%' || q || '%'
         or extensions.word_similarity(q, f.name) > 0.3)
  order by (f.name ilike q || '%') desc,
           extensions.word_similarity(q, f.name) desc,
           length(f.name)
  limit least(greatest(max_rows, 1), 30);
$$;
revoke execute on function public.kz_search_foods(text, integer) from public, anon;
grant execute on function public.kz_search_foods(text, integer) to authenticated, service_role;

-- Reserviert einen Scan und liefert dessen ID, bei erreichtem Limit null.
-- Lehnt die KI ab, löscht der Server die Zeile wieder. Die Sperre verhindert Überschreitung bei Doppelklick.
create function public.kz_reserve_scan(p_user uuid, p_mode text, p_limit integer)
returns bigint
language plpgsql security invoker
set search_path = ''
as $$
declare used integer; new_id bigint;
begin
  perform pg_advisory_xact_lock(hashtext('kz_scan' || p_user::text));
  select count(*) into used
  from public.kz_scan_log
  where user_id = p_user
    and (created_at at time zone 'Europe/Berlin')::date
        = (now() at time zone 'Europe/Berlin')::date;
  if used >= p_limit then return null; end if;
  insert into public.kz_scan_log (user_id, mode) values (p_user, p_mode)
  returning id into new_id;
  return new_id;
end;
$$;
revoke execute on function public.kz_reserve_scan(uuid, text, integer)
  from public, anon, authenticated;
grant execute on function public.kz_reserve_scan(uuid, text, integer) to service_role;
