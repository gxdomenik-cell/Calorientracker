-- Schaut abends zu jeder vollen Stunde nach, wer noch nichts eingetragen hat.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Kennwort zwischen Datenbank und Funktion. Es entsteht hier und steht nirgends sonst.
select vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'kz_remind_secret')
where not exists (select 1 from vault.secrets where name = 'kz_remind_secret');

select cron.schedule('kz-remind', '0 * * * *', $$
  select net.http_post(
    url := 'https://pihvkoicldgcddmopcwj.supabase.co/functions/v1/kz-remind',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-kz-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'kz_remind_secret')),
    body := '{}'::jsonb
  )
  where extract(hour from now() at time zone 'Europe/Berlin') between 17 and 22
$$);
