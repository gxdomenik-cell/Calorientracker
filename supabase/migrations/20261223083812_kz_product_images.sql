-- Adresse des Packungsbildes bei Open Food Facts. Eigene Fotos werden weiterhin nie gespeichert.
alter table public.kz_products
  add column image_url text check (image_url like 'https://images.openfoodfacts.org/%' and char_length(image_url) <= 300);
