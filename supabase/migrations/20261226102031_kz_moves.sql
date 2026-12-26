-- Bewegung je Tag, abgelesen von einem Bildschirmfoto oder eingetippt. Verbrannt heißt: nur durch Bewegung, ohne den Ruheverbrauch.
alter table public.kz_daily
  add column steps       integer check (steps between 0 and 200000),
  add column pulse       integer check (pulse between 20 and 250),
  add column burned_kcal integer check (burned_kcal between 0 and 20000);

-- Bildschirmfotos zählen für sich und nehmen niemandem ein Essensfoto weg.
alter table public.kz_scan_log drop constraint kz_scan_log_mode_check;
alter table public.kz_scan_log add constraint kz_scan_log_mode_check check (mode in ('meal', 'label', 'menu', 'text', 'voice', 'move'));

create or replace function public.kz_reserve_scan(p_user uuid, p_mode text, p_limit integer)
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
    and (case when mode in ('text', 'voice', 'move') then mode else 'photo' end)
      = (case when p_mode in ('text', 'voice', 'move') then p_mode else 'photo' end)
    and (created_at at time zone 'Europe/Berlin')::date
        = (now() at time zone 'Europe/Berlin')::date;
  if used >= p_limit then return null; end if;
  insert into public.kz_scan_log (user_id, mode) values (p_user, p_mode)
  returning id into new_id;
  return new_id;
end;
$$;
