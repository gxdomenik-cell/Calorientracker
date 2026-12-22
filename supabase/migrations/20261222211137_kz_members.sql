-- Mitglieder: nur wer hier steht, darf die App nutzen
create table public.kz_members (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
-- Fehlversuche beim Einladungscode, ohne E-Mail und ohne Code
create table public.kz_register_fails (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now()
);
alter table public.kz_members enable row level security;
alter table public.kz_register_fails enable row level security;
revoke all on public.kz_members, public.kz_register_fails from anon, authenticated;
grant select on public.kz_members to authenticated;
grant all on public.kz_members, public.kz_register_fails to service_role;
create policy kz_members_read_self on public.kz_members
  for select to authenticated using (user_id = (select auth.uid()));

-- Zusätzliche Bedingung zu allen bestehenden Regeln
create policy kz_foods_member on public.kz_foods as restrictive for all to authenticated
  using (exists (select 1 from public.kz_members m where m.user_id = (select auth.uid())));
create policy kz_products_member on public.kz_products as restrictive for all to authenticated
  using (exists (select 1 from public.kz_members m where m.user_id = (select auth.uid())));
create policy kz_entries_member on public.kz_entries as restrictive for all to authenticated
  using (exists (select 1 from public.kz_members m where m.user_id = (select auth.uid())));
create policy kz_favorites_member on public.kz_favorites as restrictive for all to authenticated
  using (exists (select 1 from public.kz_members m where m.user_id = (select auth.uid())));
create policy kz_settings_member on public.kz_settings as restrictive for all to authenticated
  using (exists (select 1 from public.kz_members m where m.user_id = (select auth.uid())));

-- Nimmt eine Person auf. false, wenn alle Plätze belegt sind.
create function public.kz_add_member(p_user uuid, p_max integer default 4)
returns boolean
language plpgsql security invoker
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('kz_members'));
  if (select count(*) from public.kz_members) >= p_max then return false; end if;
  insert into public.kz_members (user_id) values (p_user);
  return true;
end;
$$;
revoke execute on function public.kz_add_member(uuid, integer) from public, anon, authenticated;
grant execute on function public.kz_add_member(uuid, integer) to service_role;
