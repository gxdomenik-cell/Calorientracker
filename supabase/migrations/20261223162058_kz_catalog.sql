-- Markenprodukte aus dem freien Auszug von Open Food Facts (data/products.tsv, ODbL). Die Suche findet sie schon beim Tippen.

-- Kleinbuchstaben ohne Akzente und Satzzeichen: "Müller Milch!" wird "muller milch"
create function public.kz_words(t text)
returns text
language sql immutable parallel safe
set search_path = ''
as $$
  select btrim(regexp_replace(regexp_replace(replace(normalize(lower(t), nfkd), 'ß', 'ss'), '[\u0300-\u036f]+', '', 'g'), '[^a-z0-9]+', ' ', 'g'))
$$;

create table public.kz_catalog (
  barcode   text primary key,
  name      text not null,
  brand     text,
  base_unit text not null default 'g' check (base_unit in ('g', 'ml')),
  size      numeric check (size > 0),
  serving   numeric check (serving > 0),
  kcal      numeric not null check (kcal >= 0),
  protein   numeric check (protein >= 0),
  carbs     numeric check (carbs >= 0),
  fat       numeric check (fat >= 0),
  sugar     numeric check (sugar >= 0),
  fiber     numeric check (fiber >= 0),
  sat_fat   numeric check (sat_fat >= 0),
  salt      numeric check (salt >= 0),
  rank      integer not null default 0,
  tags      text not null default '',
  image     text,
  -- Marke | Name | Warengruppe, jedes Wort zwischen Leerzeichen. Die Marke steht zusätzlich zusammengeschrieben da: "coca cola cocacola"
  search    text not null generated always as (
    ' ' || public.kz_words(coalesce(brand, '')) || ' ' || replace(public.kz_words(coalesce(brand, '')), ' ', '')
    || ' | ' || public.kz_words(name) || ' | ' || public.kz_words(tags) || ' ') stored
);
create index kz_catalog_search on public.kz_catalog using gin (search extensions.gin_trgm_ops);

alter table public.kz_catalog enable row level security;
create policy kz_catalog_read on public.kz_catalog for select to authenticated using (true);
create policy kz_catalog_member on public.kz_catalog as restrictive for all to authenticated
  using (exists (select 1 from public.kz_members m where m.user_id = (select auth.uid())));
revoke all on public.kz_catalog from anon, authenticated;
grant select on public.kz_catalog to authenticated;
grant all on public.kz_catalog to service_role;

-- Findet Produkte, in denen möglichst alle Wörter vorkommen, bekannte zuerst. Bei Tippfehlern hilft die Ähnlichkeit.
create function public.kz_search_catalog(q text, max_rows integer default 10)
returns setof public.kz_catalog
language sql stable security invoker
set search_path = ''
as $$
  with asked as (
    select public.kz_words(left(q, 80)) as raw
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
    select c.barcode, false as complete, 4 * extensions.word_similarity(asked.raw, c.search) + c.rank / 100.0 as score
    from asked join public.kz_catalog c on extensions.word_similarity(asked.raw, c.search) >= 0.5
    where length(asked.raw) >= 4 and not exists (select 1 from good)
  )
  select c.*
  from (select * from good union all select * from near) as r join public.kz_catalog c using (barcode)
  order by r.complete desc, r.score desc, c.name
  limit least(greatest(max_rows, 1), 30);
$$;
revoke execute on function public.kz_search_catalog(text, integer) from public, anon;
grant execute on function public.kz_search_catalog(text, integer) to authenticated, service_role;
revoke execute on function public.kz_words(text) from public, anon;
grant execute on function public.kz_words(text) to authenticated, service_role;
