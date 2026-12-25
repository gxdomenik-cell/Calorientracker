import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseFoods } from '../../supabase/functions/kz-import-foods/parse.ts'
import { parseProducts } from '../../supabase/functions/kz-import-products/parse.ts'

const root = join(import.meta.dirname, '../..')

/** Lokale Kopie der Datenbank: Supabase-Rollen nachgebildet, danach alle echten Migrationen. */
export async function createDb(options: { foods?: boolean; products?: boolean } = {}) {
  const db = new PGlite({ extensions: { pg_trgm } })
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth; create schema extensions;
    grant usage on schema public, auth, extensions to anon, authenticated, service_role;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    -- Tresor, Zeitplan und Netzaufrufe gibt es nur bei Supabase. Hier reicht, was die Migrationen davon benutzen.
    create schema vault; create schema cron; create schema net;
    create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text);
    create view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets;
    create function vault.create_secret(new_secret text, new_name text) returns uuid language sql as
      $$ insert into vault.secrets (name, secret) values (new_name, new_secret) returning id $$;
    create table cron.job (jobname text unique, schedule text, command text);
    create function cron.schedule(job_name text, schedule text, command text) returns bigint language sql as
      $$ insert into cron.job values (job_name, schedule, command); select 1::bigint $$;
    create table net.calls (url text, headers jsonb, body jsonb);
    create function net.http_post(url text, body jsonb default '{}', headers jsonb default '{}') returns bigint language sql as
      $$ insert into net.calls values (url, headers, body); select 1::bigint $$;
  `)
  const dir = join(root, 'supabase/migrations')
  for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, file), 'utf8').replace(/create extension if not exists pg_(cron|net)[^;]*;/g, ''))
  if (options.foods) {
    const foods = parseFoods(readFileSync(join(root, 'data/bls.csv'), 'utf8'))
    await db.query(
      `insert into public.kz_foods select * from jsonb_populate_recordset(null::public.kz_foods, $1::jsonb)`,
      [JSON.stringify(foods)],
    )
  }
  if (options.products) {
    const wanted = /milka|milch|haribo|nutella|cola|skyr|brot|k-classic|m&m/i
    const products = parseProducts(readFileSync(join(root, 'data/products.tsv'), 'utf8')).filter((p, i) => i % 40 === 0 || wanted.test(`${p.name} ${p.brand}`))
    const keys = Object.keys(products[0]).join(', ')
    await db.query(`insert into public.kz_catalog (${keys}) select ${keys} from jsonb_populate_recordset(null::public.kz_catalog, $1::jsonb)`, [JSON.stringify(products)])
  }
  return db
}

export async function addUser(db: PGlite, email: string, member = true): Promise<string> {
  const { rows } = await db.query<{ id: string }>('insert into auth.users (email) values ($1) returning id', [email])
  const id = rows[0].id
  if (member) await db.query('insert into public.kz_members (user_id) values ($1)', [id])
  return id
}

/** Führt fn mit den Rechten einer angemeldeten Person aus (oder als "anon"). */
export async function as<T>(db: PGlite, user: string | null, fn: () => Promise<T>): Promise<T> {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [user ?? ''])
  await db.exec(`set role ${user ? 'authenticated' : 'anon'}`)
  try {
    return await fn()
  } finally {
    await db.exec('reset role')
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`)
  }
}
