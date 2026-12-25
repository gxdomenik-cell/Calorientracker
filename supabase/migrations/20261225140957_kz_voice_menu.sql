-- Einsprechen und Speisekarte. Fotos, Texte und Aufnahmen zählen getrennt, weil sie verschiedene Kontingente nutzen.
alter table public.kz_scan_log drop constraint kz_scan_log_mode_check;
alter table public.kz_scan_log add constraint kz_scan_log_mode_check check (mode in ('meal', 'label', 'menu', 'text', 'voice'));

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
    and (case when mode in ('text', 'voice') then mode else 'photo' end)
      = (case when p_mode in ('text', 'voice') then p_mode else 'photo' end)
    and (created_at at time zone 'Europe/Berlin')::date
        = (now() at time zone 'Europe/Berlin')::date;
  if used >= p_limit then return null; end if;
  insert into public.kz_scan_log (user_id, mode) values (p_user, p_mode)
  returning id into new_id;
  return new_id;
end;
$$;
