-- Wie oft: 20 mal 500 ml. amount bleibt die ganze Menge, damit alle Summen weiter stimmen.
alter table public.kz_entries add column pieces integer not null default 1 check (pieces between 1 and 99);
alter table public.kz_entries
  drop constraint kz_entries_amount_check,
  add constraint kz_entries_amount_check check (amount > 0 and amount <= 5000 * pieces);
