-- Gewicht des fertig gekochten Gerichts in Gramm. Leer heißt: Summe der Zutaten.
alter table public.kz_recipes add column weight integer check (weight between 1 and 100000);
