-- Suche für Eingabefeld und Teller-Foto: mehrere Begriffe, Leerzeichen, Kommas und
-- Mehrzahl egal ("Haferflocken" findet "Hafer Flocken", "Nudeln" findet "Teigwaren").
create function public.kz_match_foods(terms text[], max_rows integer default 8)
returns setof public.kz_foods
language sql stable security invoker
set search_path = ''
as $$
  with raw_terms as (
    select distinct lower(btrim(regexp_replace(left(t, 80), '[^[:alnum:]]+', ' ', 'g'))) as raw
    from unnest(terms[1:6]) as t
  ), alias_terms as (
    -- Alltagswörter, die im Bundeslebensmittelschlüssel anders heißen
    select btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
        ' ' || raw || ' ',
        ' (ei|eier) ', ' hühnerei ', 'g'),
        ' (nudel|nudeln|pasta|spaghetti|penne|makkaroni|fusilli) ', ' teigwaren ', 'g'),
        'brokkoli', 'broccoli', 'g'),
        ' (möhre|möhren|mohrrübe|mohrrüben) ', ' karotte ', 'g'),
        ' (sahne|schlagsahne) ', ' schlagsahne ', 'g'),
        ' (quark|zwiebel|zwiebeln) ', ' speise\1 ', 'g'),
        'yoghurt|jogurt', 'joghurt', 'g')) as raw
    from raw_terms
  ), t0 as (
    select raw, 0 as bonus from raw_terms
    union all
    select raw, 0.6 from alias_terms where raw not in (select raw from raw_terms)
  ), t as materialized (
    select raw, bonus, replace(raw, ' ', '') as flat, raw ~ ' (mit|in|und) ' as dish,
      string_to_array(btrim(regexp_replace(regexp_replace(raw || ' ',
        '([[:alpha:]]{4,})n ', '\1 ', 'g'), '([[:alpha:]]{4,})e ', '\1 ', 'g')), ' ') as stems
    from t0 where length(raw) >= 2
  ), n0 as materialized (
    select f.code, length(f.name) as len,
      lower(btrim(regexp_replace(f.name, '[^[:alnum:]]+', ' ', 'g'))) as raw
    from public.kz_foods f
    where f.kcal is not null
  ), n as materialized (
    -- words: gleiche Kürzung der Mehrzahl-Endungen wie bei den Suchbegriffen
    select code, len, raw, replace(raw, ' ', '') as flat, raw ~ ' (mit|in|und) ' as dish,
      ' ' || regexp_replace(regexp_replace(raw || ' ',
        '([[:alpha:]]{4,})n ', '\1 ', 'g'), '([[:alpha:]]{4,})e ', '\1 ', 'g') as words
    from n0
  ), scored as (
    select n.code, n.len, max(
      t.bonus + extensions.word_similarity(t.raw, n.raw)
      + case
          when n.flat = t.flat then 4
          when not exists (select 1 from unnest(t.stems) s where position(' ' || s || ' ' in n.words) = 0) then 2.6
          when not exists (select 1 from unnest(t.stems) s where position(' ' || s in n.words) = 0) then 2
          when position(t.flat in n.flat) = 1 then 2
          when not exists (select 1 from unnest(t.stems) s where position(s in n.raw) = 0) then 1
          else 0
        end
      + case when position(' ' || t.stems[1] || ' ' in n.words) = 1 then 0.6
             when position(' ' || t.stems[1] in n.words) = 1 then 0.3 else 0 end
      - case when n.dish and not t.dish then 0.8 else 0 end
      - n.len / 200.0
    ) as score
    from n cross join t
    group by n.code, n.len
  )
  select f.*
  from scored s join public.kz_foods f using (code)
  where s.score > 0.3
  order by s.score desc, s.len, f.name
  limit least(greatest(max_rows, 1), 30);
$$;
revoke execute on function public.kz_match_foods(text[], integer) from public, anon;
grant execute on function public.kz_match_foods(text[], integer) to authenticated, service_role;
