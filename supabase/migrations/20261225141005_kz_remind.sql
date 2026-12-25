-- Erinnerung am Abend: Geräte, die benachrichtigt werden möchten. Gespeichert wird nur die Zustelladresse, die der Browser vergibt.
create table public.kz_push (
  endpoint   text primary key check (length(endpoint) <= 1000
    and endpoint ~ '^https://(fcm\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  hour       smallint not null default 20 check (hour between 17 and 22),
  created_at timestamptz not null default now()
);
create index kz_push_user on public.kz_push (user_id);
alter table public.kz_push enable row level security;
create policy kz_push_own on public.kz_push
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy kz_push_member on public.kz_push as restrictive for all to authenticated
  using (exists (select 1 from public.kz_members m where m.user_id = (select auth.uid())));
revoke all on public.kz_push from anon, authenticated;
grant select, insert, update, delete on public.kz_push to authenticated;
grant all on public.kz_push to service_role;

-- Öffentlicher Teil des Schlüsselpaars, den der Browser zum Anmelden braucht
create function public.kz_push_key()
returns text
language sql stable security definer
set search_path = ''
as $$
  select s.decrypted_secret from vault.decrypted_secrets s
  where s.name = 'kz_push_public' and exists (select 1 from public.kz_members m where m.user_id = (select auth.uid()));
$$;

-- Für die Funktion kz-remind: Schlüssel und alle Geräte, die jetzt dran sind. null, wenn das Kennwort nicht stimmt.
create function public.kz_remind_start(p_secret text)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'public', (select decrypted_secret from vault.decrypted_secrets where name = 'kz_push_public'),
    'private', (select decrypted_secret from vault.decrypted_secrets where name = 'kz_push_private'),
    'endpoints', coalesce((
      select jsonb_agg(p.endpoint) from public.kz_push p
      where p.hour = extract(hour from now() at time zone 'Europe/Berlin')
        and exists (select 1 from public.kz_members m where m.user_id = p.user_id)
        and not exists (select 1 from public.kz_entries e where e.user_id = p.user_id and e.day = (now() at time zone 'Europe/Berlin')::date)
    ), '[]'::jsonb))
  where exists (select 1 from vault.decrypted_secrets where name = 'kz_remind_secret' and decrypted_secret = p_secret);
$$;

-- Legt das einmal erzeugte Schlüsselpaar ab. Ein vorhandenes bleibt, sonst kämen bei allen keine Nachrichten mehr an.
create function public.kz_push_store(p_secret text, p_public text, p_private text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if public.kz_remind_start(p_secret) is null then raise exception 'secret'; end if;
  perform pg_advisory_xact_lock(hashtext('kz_push_store'));
  if exists (select 1 from vault.decrypted_secrets where name = 'kz_push_private') then return; end if;
  perform vault.create_secret(p_public, 'kz_push_public');
  perform vault.create_secret(p_private, 'kz_push_private');
end;
$$;
revoke execute on function public.kz_push_key(), public.kz_remind_start(text), public.kz_push_store(text, text, text) from public, anon, authenticated;
grant execute on function public.kz_push_key() to authenticated;
grant execute on function public.kz_remind_start(text), public.kz_push_store(text, text, text) to service_role;
