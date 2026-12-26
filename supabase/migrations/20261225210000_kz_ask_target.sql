-- Steht hier true, fragt die App diese Person beim nächsten Öffnen einmal nach ihrem Wunschgewicht. Mit der Antwort geht es zurück auf false.
alter table public.kz_settings add column ask_target boolean not null default false;
