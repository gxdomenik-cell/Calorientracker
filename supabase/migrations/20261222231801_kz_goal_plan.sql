-- Angaben für die Berechnung des Tagesziels. Alles freiwillig, nur für die Person selbst sichtbar (bestehende Regeln).
alter table public.kz_settings
  add column goal_type  text check (goal_type in ('lose','maintain','gain')),
  add column sex        text check (sex in ('female','male','neutral')),
  add column birth_year integer check (birth_year between 1900 and 2100),
  add column height_cm  numeric check (height_cm between 120 and 230),
  add column weight_kg  numeric check (weight_kg between 30 and 350),
  add column target_kg  numeric check (target_kg between 30 and 350),
  add column activity   text check (activity in ('low','light','medium','high')),
  add column pace       numeric check (pace between 0 and 1);
