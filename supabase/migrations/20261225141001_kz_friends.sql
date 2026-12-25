-- Freunde: Alle Mitglieder sehen voneinander Name und Tage in Folge. Das Essen von heute nur, wenn es jemand selbst freigibt.
alter table public.kz_settings add column share_food boolean not null default false;

-- Einzige Stelle, die etwas über andere verrät. Nie Gewicht, Ziele, E-Mail oder eine Kennung.
-- cards: Einträge mit Monster, nur für Leute, die selbst schon eines eingetragen haben. Alle anderen sollen davon nichts erfahren.
create function public.kz_friends()
returns table (name text, me boolean, current_days integer, best_days integer, cards jsonb, food jsonb)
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
  select nullif(btrim(c.display_name), ''), m.user_id = s.user_id,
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
