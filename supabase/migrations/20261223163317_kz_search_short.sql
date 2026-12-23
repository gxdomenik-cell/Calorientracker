-- Findet Produkte, in denen möglichst alle Wörter vorkommen, bekannte zuerst. Bei Tippfehlern hilft die Ähnlichkeit.
create or replace function public.kz_search_catalog(q text, max_rows integer default 10)
returns setof public.kz_catalog
language sql stable security invoker
set search_path = ''
as $$
  with asked as (
    -- Einzelne Buchstaben am Anfang gehören zur Marke: "K-Classic", "M&M's", "7 Up"
    select regexp_replace(public.kz_words(left(q, 80)), '^([a-z0-9]) (([a-z0-9]) )?', '\1\3') as raw
  ), t as materialized (
    select w, case when length(w) < 3 then '% ' || w || ' %' else '%' || w || '%' end as pattern
    from (select distinct unnest(string_to_array(raw, ' ')) as w from asked) as list
    where length(w) >= 2 and w not in ('mit', 'und', 'von', 'der', 'die', 'das', 'ein', 'eine', 'ohne', 'in', 'im')
  ), total as (
    select count(*) as n from t
  ), hits as (
    select c.barcode, c.rank, count(*) as m, sum(case
        when split_part(c.search, '|', 1) like '% ' || t.w || ' %' then 1.6
        when split_part(c.search, '|', 2) like '% ' || t.w || ' %' then 1.2
        when split_part(c.search, '|', 1) like '% ' || t.w || '%' then 1.1
        when split_part(c.search, '|', 2) like '% ' || t.w || '%' then 1
        when split_part(c.search, '|', 3) like '% ' || t.w || '%' then 0.8
        else 0.5 end) as s,
      bool_or(split_part(c.search, '|', 1) like '% ' || t.w || ' %') as own
    from t join public.kz_catalog c on c.search like t.pattern
    group by c.barcode, c.rank
  ), good as (
    select h.barcode, h.m = total.n as complete,
      h.s / total.n + h.rank / 50.0
      -- Genau so heißt das Produkt. Steht da nur noch einmal die Marke, sagt der Name wenig
      + case when btrim(split_part(c.search, '|', 2)) <> asked.raw then 0
             when split_part(c.search, '|', 1) like '% ' || asked.raw || ' %' then 0.4 else 1 end as score
    from hits h cross join total cross join asked join public.kz_catalog c using (barcode)
    -- Fehlt ein Wort, muss wenigstens die Marke stimmen
    where h.m = total.n or (h.own and h.m * 2 >= total.n)
  ), near as (
    -- c wie k, y wie i, z wie s: "Milca" meint Milka, nicht Milch
    select c.barcode, false as complete, 4 * v.near + c.rank / 100.0 as score
    from asked cross join public.kz_catalog c
      cross join lateral (select extensions.word_similarity(translate(asked.raw, 'cyz', 'kis'), translate(c.search, 'cyz', 'kis')) as near) as v
    where length(asked.raw) >= 4 and v.near >= 0.5 and not exists (select 1 from good)
  )
  select c.*
  from (select * from good union all select * from near) as r join public.kz_catalog c using (barcode)
  order by r.complete desc, r.score desc, c.name
  limit least(greatest(max_rows, 1), 30);
$$;
