-- Wasser und Gewicht je Tag, höchstens eine Zeile pro Person und Tag
create table public.kz_daily (
  user_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day       date not null,
  water_ml  integer check (water_ml between 0 and 20000),
  weight_kg numeric(4,1) check (weight_kg between 20 and 400),
  primary key (user_id, day)
);
alter table public.kz_daily enable row level security;
create policy kz_daily_own on public.kz_daily
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy kz_daily_member on public.kz_daily as restrictive for all to authenticated
  using (exists (select 1 from public.kz_members m where m.user_id = (select auth.uid())));
revoke all on public.kz_daily from anon, authenticated;
grant select, insert, update, delete on public.kz_daily to authenticated;
grant all on public.kz_daily to service_role;

-- Tage mit Einträgen, für die Serie. Es gelten die Rechte der Person, die abfragt.
create view public.kz_diary_days with (security_invoker = true) as
  select distinct user_id, day from public.kz_entries;
revoke all on public.kz_diary_days from anon, authenticated;
grant select on public.kz_diary_days to authenticated, service_role;
