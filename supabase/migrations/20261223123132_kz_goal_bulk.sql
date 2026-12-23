-- Bulking als eigenes Ziel neben dem langsamen Zunehmen. Bestehende Angaben bleiben gültig.
alter table public.kz_settings
  drop constraint kz_settings_goal_type_check,
  add constraint kz_settings_goal_type_check check (goal_type in ('lose','maintain','gain','bulk'));
