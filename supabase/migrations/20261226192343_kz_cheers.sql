-- Anfeuern: Ein Tipp auf der Freunde-Seite, die andere Person bekommt eine Nachricht.
-- Zufälliges Zeichen für ein Mitglied. Damit lässt sich jemand anfeuern, ohne dass die App die Kennung des Kontos erfährt.
alter table public.kz_members add column handle uuid not null default gen_random_uuid() unique;

-- Jedes Gerät wählt selbst: Erinnerung am Abend (hour), Anfeuerungen (cheers) oder beides.
-- p256dh und auth sind die Schlüssel des Browsers. Damit kann nur dieses Gerät den Text lesen, der Zustelldienst nicht.
alter table public.kz_push
  alter column hour drop not null,
  add column cheers boolean not null default false,
  add column p256dh text check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  add column auth text check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  add constraint kz_push_cheers_keys check (not cheers or (p256dh is not null and auth is not null));

create table public.kz_cheers (
  id         bigint generated always as identity primary key,
  from_user  uuid not null references auth.users(id) on delete cascade,
  to_user    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  seen_at    timestamptz,
  check (from_user <> to_user)
);
create index kz_cheers_new on public.kz_cheers (to_user) where seen_at is null;
create index kz_cheers_pair on public.kz_cheers (from_user, to_user, created_at desc);
-- Kein direkter Zugriff, nur über die Funktionen unten
alter table public.kz_cheers enable row level security;
revoke all on public.kz_cheers from anon, authenticated;
grant all on public.kz_cheers to service_role;

-- Für die Funktion kz-cheer. Dieselbe Person geht alle zehn Minuten einmal, sonst klingelt es dort ununterbrochen.
create function public.kz_cheer(p_user uuid, p_friend uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  target uuid;
  ready timestamptz;
begin
  if not exists (select 1 from public.kz_members where user_id = p_user) then return jsonb_build_object('error', 'not_member'); end if;
  select user_id into target from public.kz_members where handle = p_friend and user_id <> p_user;
  if target is null then return jsonb_build_object('error', 'unknown'); end if;
  perform pg_advisory_xact_lock(hashtext('kz_cheer' || p_user || target));
  select max(created_at) + interval '10 minutes' into ready from public.kz_cheers where from_user = p_user and to_user = target;
  if ready > now() then return jsonb_build_object('error', 'wait', 'seconds', ceil(extract(epoch from ready - now()))::integer); end if;
  insert into public.kz_cheers (from_user, to_user) values (p_user, target);
  return jsonb_build_object(
    'name', (select nullif(btrim(display_name), '') from public.kz_settings where user_id = p_user),
    'public', (select decrypted_secret from vault.decrypted_secrets where name = 'kz_push_public'),
    'private', (select decrypted_secret from vault.decrypted_secrets where name = 'kz_push_private'),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)) from public.kz_push where user_id = target and cheers), '[]'::jsonb));
end;
$$;

-- Wer mich angefeuert hat, seit ich zuletzt nachgesehen habe
create function public.kz_cheers_new()
returns table (friend uuid, name text, times integer, last timestamptz)
language sql stable security definer
set search_path = ''
as $$
  select m.handle, nullif(btrim(s.display_name), ''), count(*)::integer, max(c.created_at)
  from public.kz_cheers c
  join public.kz_members m on m.user_id = c.from_user
  left join public.kz_settings s on s.user_id = c.from_user
  where c.to_user = (select auth.uid()) and c.seen_at is null
    and exists (select 1 from public.kz_members x where x.user_id = (select auth.uid()))
  group by m.handle, s.display_name
  order by max(c.created_at) desc;
$$;
create function public.kz_cheers_seen(p_until timestamptz)
returns void
language sql security definer
set search_path = ''
as $$
  update public.kz_cheers set seen_at = now() where to_user = (select auth.uid()) and seen_at is null and created_at <= p_until;
$$;
revoke execute on function public.kz_cheer(uuid, uuid), public.kz_cheers_new(), public.kz_cheers_seen(timestamptz) from public, anon, authenticated;
grant execute on function public.kz_cheer(uuid, uuid) to service_role;
grant execute on function public.kz_cheers_new(), public.kz_cheers_seen(timestamptz) to authenticated;

-- Wie bisher, dazu friend: das Zeichen zum Anfeuern, bei einem selbst leer
drop function public.kz_friends();
create function public.kz_friends()
returns table (friend uuid, name text, me boolean, current_days integer, best_days integer, cards jsonb, food jsonb)
language sql stable security definer
set search_path = ''
as $$
  with self as (
    select m.user_id, (now() at time zone 'Europe/Berlin')::date as today
    from public.kz_members m where m.user_id = (select auth.uid())
  ), days as (
    select distinct e.user_id, e.day
    from public.kz_entries e, self s
    where e.day <= s.today and e.user_id in (select user_id from public.kz_members)
  ), runs as (
    -- Aufeinanderfolgende Tage haben denselben Abstand zu ihrer laufenden Nummer
    select user_id, max(day) as last, count(*)::integer as length
    from (select user_id, day, day - (row_number() over (partition by user_id order by day))::integer as island from days) d
    group by user_id, island
  ), sips as (
    select e.user_id, e.eaten_at, e.day, e.unit, e.amount, e.pieces, e.kcal_100,
      case when e.name ~* '\mmonster\M' then e.name else e.group_name end as name
    from public.kz_entries e
    where e.user_id in (select user_id from public.kz_members)
      and (e.name ~* '\mmonster\M' or (e.name ~* 'energy|energie' and e.group_name ~* '\mmonster\M'))
      -- Knabberzeug mit Monster im Namen geht niemanden etwas an
      and e.name !~* 'munch|backe|\mbake|keks|cookie|alarm|capri|pudding|quark|joghurt|chips|muffin|burger|gummi|riegel|kuchen|slush'
  ), meals as (
    select e.user_id, min(e.eaten_at) as at, jsonb_build_object(
      'name', (array_agg(coalesce(e.group_name, e.name) order by e.created_at, e.id))[1], 'meal', min(e.meal), 'icon', min(e.icon), 'kcal', round(sum(e.kcal))) as meal
    from public.kz_entries e
    join self s on e.day = s.today
    join public.kz_settings c on c.user_id = e.user_id and c.share_food
    group by e.user_id, e.group_id
  )
  select case when m.user_id <> s.user_id then m.handle end, nullif(btrim(c.display_name), ''), m.user_id = s.user_id,
    coalesce((select max(r.length) from runs r where r.user_id = m.user_id and r.last >= s.today - 1), 0),
    coalesce((select max(r.length) from runs r where r.user_id = m.user_id), 0),
    case when exists (select 1 from sips x where x.user_id = s.user_id) then coalesce((
      select jsonb_agg(jsonb_build_object('name', x.name, 'group_name', null, 'unit', x.unit, 'amount', x.amount, 'pieces', x.pieces, 'day', x.day, 'kcal_100', x.kcal_100) order by x.eaten_at)
      from sips x where x.user_id = m.user_id), '[]'::jsonb) end,
    case when c.share_food then coalesce((select jsonb_agg(x.meal order by x.at) from meals x where x.user_id = m.user_id), '[]'::jsonb) end
  from public.kz_members m
  cross join self s
  left join public.kz_settings c on c.user_id = m.user_id
  order by m.created_at, m.user_id;
$$;
revoke execute on function public.kz_friends() from public, anon, authenticated;
grant execute on function public.kz_friends() to authenticated;
