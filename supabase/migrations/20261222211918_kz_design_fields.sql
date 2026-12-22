-- Felder für das Panda-Pax-Design
alter table public.kz_settings
  add column display_name text check (char_length(display_name) between 1 and 40);

-- Alle Zutaten eines Tellers teilen sich group_id und group_name
alter table public.kz_entries
  add column eaten_at   timestamptz not null default now(),
  add column group_id   uuid not null default gen_random_uuid(),
  add column group_name text check (char_length(group_name) between 1 and 120),
  add column icon       text not null default 'other' check (icon in
    ('bowl','bread','fruit','vegetable','meat','fish','egg','dairy','pasta_rice',
     'soup','salad','fastfood','sweet','nuts','drink','other'));
create index kz_entries_user_group on public.kz_entries (user_id, group_id);
