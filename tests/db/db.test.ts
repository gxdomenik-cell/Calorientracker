import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { addUser, as, createDb } from './setup.ts'

let db: PGlite
let anna: string
let ben: string
let fremd: string
const entry = `insert into public.kz_entries (day, meal, name, amount, kcal_100, protein_100, source)
  values ('2026-12-22', 'mittag', 'Reis', 150, 130, null, 'manual') returning kcal, protein, user_id`

beforeAll(async () => {
  db = await createDb({ foods: true, products: true })
  anna = await addUser(db, 'anna@example.com')
  ben = await addUser(db, 'ben@example.com')
  fremd = await addUser(db, 'fremd@example.com', false)
})

describe('Rechte', () => {
  it('rechnet 150 g bei 130 kcal zu 195 kcal, null bleibt null', async () => {
    const { rows } = await as(db, anna, () => db.query<{ kcal: string; protein: null; user_id: string }>(entry))
    expect(Number(rows[0].kcal)).toBe(195)
    expect(rows[0].protein).toBeNull()
    expect(rows[0].user_id).toBe(anna)
  })
  it('nimmt 20 mal 500 ml an, je Stück höchstens 5000 und ohne Angabe einmal', async () => {
    const add = (columns: string, values: string) => as(db, ben, () => db.query<{ kcal: string; pieces: number }>(
      `insert into public.kz_entries (day, meal, name, unit, kcal_100, source, ${columns}) values ('2026-01-01', 'snack', 'Dose', 'ml', 47, 'manual', ${values}) returning kcal, pieces`))
    const { rows } = await add('amount, pieces', '10000, 20')
    expect(Number(rows[0].kcal)).toBe(4700)
    expect((await add('amount', '500')).rows[0].pieces).toBe(1)
    for (const bad of ['5001, 1', '500, 0', '500, 100', '0, 2', '500, null']) await expect(add('amount, pieces', bad), bad).rejects.toThrow()
    await as(db, ben, () => db.query("delete from public.kz_entries where day = '2026-01-01'"))
  })
  it('zeigt Person B keine Daten von Person A', async () => {
    const all = 'select * from public.kz_entries'
    expect((await as(db, anna, () => db.query(all))).rows).toHaveLength(1)
    expect((await as(db, ben, () => db.query(all))).rows).toHaveLength(0)
    expect((await as(db, ben, () => db.query('update public.kz_entries set amount = 1'))).affectedRows).toBe(0)
    expect((await as(db, ben, () => db.query('delete from public.kz_entries'))).affectedRows).toBe(0)
    await expect(as(db, ben, () => db.query(entry.replace('(day,', '(user_id, day,').replace("('2026", `('${anna}', '2026`)))).rejects.toThrow()
  })
  it('hält Wasser, Gewicht und Tage getrennt und überschreibt nur den genannten Wert', async () => {
    const save = (field: string, n: number) => `insert into public.kz_daily (day, ${field}) values ('2026-12-22', ${n}) on conflict (user_id, day) do update set ${field} = excluded.${field}`
    await as(db, anna, () => db.query(save('water_ml', 750)))
    await as(db, anna, () => db.query(save('weight_kg', 73.4)))
    const all = 'select water_ml, weight_kg::float from public.kz_daily'
    expect((await as(db, anna, () => db.query(all))).rows).toEqual([{ water_ml: 750, weight_kg: 73.4 }])
    expect((await as(db, ben, () => db.query(all))).rows).toHaveLength(0)
    expect((await as(db, fremd, () => db.query(all))).rows).toHaveLength(0)
    await expect(as(db, fremd, () => db.query(save('water_ml', 1)))).rejects.toThrow()
    await expect(as(db, ben, () => db.query(`insert into public.kz_daily (user_id, day, water_ml) values ('${anna}', '2026-12-21', 1)`))).rejects.toThrow()
    await expect(as(db, anna, () => db.query(save('weight_kg', 5)))).rejects.toThrow()
    const days = 'select day::text from public.kz_diary_days'
    expect((await as(db, anna, () => db.query(days))).rows).toEqual([{ day: '2026-12-22' }])
    expect((await as(db, ben, () => db.query(days))).rows).toHaveLength(0)
    for (const t of ['kz_daily', 'kz_diary_days']) await expect(as(db, null, () => db.query(`select * from public.${t}`))).rejects.toThrow()
  })
  it('hält eigene Rezepte privat und lehnt unvollständige ab', async () => {
    const save = (values: string) => `insert into public.kz_recipes (name, meals, portions, items) values (${values}) returning id`
    const good = `'Kartoffelsuppe', '{mittag,abend}', 4, '[{"name":"Kartoffel","amount":800}]'`
    await as(db, anna, () => db.query(save(good)))
    const weigh = (grams: string) => as(db, anna, () => db.query(`update public.kz_recipes set weight = ${grams}`))
    for (const ok of ['2100', 'null']) expect((await weigh(ok)).affectedRows).toBe(1)
    for (const bad of ['0', '-5', '100001']) await expect(weigh(bad)).rejects.toThrow()
    const all = 'select name, portions from public.kz_recipes'
    expect((await as(db, anna, () => db.query(all))).rows).toEqual([{ name: 'Kartoffelsuppe', portions: 4 }])
    for (const other of [ben, fremd]) expect((await as(db, other, () => db.query(all))).rows).toHaveLength(0)
    expect((await as(db, ben, () => db.query('update public.kz_recipes set portions = 1'))).affectedRows).toBe(0)
    expect((await as(db, ben, () => db.query('delete from public.kz_recipes'))).affectedRows).toBe(0)
    await expect(as(db, fremd, () => db.query(save(good)))).rejects.toThrow()
    await expect(as(db, null, () => db.query(all))).rejects.toThrow()
    await expect(as(db, ben, () => db.query(`insert into public.kz_recipes (user_id, name, items) values ('${anna}', 'Fremd', '[1]')`))).rejects.toThrow()
    for (const bad of [`' ', '{}', 1, '[1]'`, `'Leer', '{}', 1, '[]'`, `'Kein Feld', '{}', 1, '{}'`, `'Null', '{}', 0, '[1]'`, `'Brunch', '{brunch}', 1, '[1]'`])
      await expect(as(db, anna, () => db.query(save(bad)))).rejects.toThrow()
  })
  it('sperrt Fremde ohne Mitgliedschaft und Abgemeldete aus', async () => {
    expect((await as(db, fremd, () => db.query('select * from public.kz_foods'))).rows).toHaveLength(0)
    await expect(as(db, fremd, () => db.query(entry))).rejects.toThrow()
    for (const t of ['kz_foods', 'kz_entries', 'kz_members', 'kz_register_fails'])
      await expect(as(db, null, () => db.query(`select * from public.${t}`))).rejects.toThrow()
  })
  it('lässt niemanden sich selbst freischalten oder Limits umgehen', async () => {
    await expect(as(db, fremd, () => db.query('insert into public.kz_members (user_id) values ($1)', [fremd]))).rejects.toThrow()
    await expect(as(db, fremd, () => db.query('select public.kz_add_member($1)', [fremd]))).rejects.toThrow()
    await expect(as(db, anna, () => db.query('delete from public.kz_scan_log'))).rejects.toThrow()
    await expect(as(db, anna, () => db.query(`select public.kz_reserve_scan($1, 'meal', 99)`, [anna]))).rejects.toThrow()
  })
})

describe('Grenzen', () => {
  it('lehnt den 9. Scan ab, Limit gilt je Person', async () => {
    const reserve = async (id: string) =>
      (await db.query<{ r: number | null }>(`select public.kz_reserve_scan($1, 'meal', 8) as r`, [id])).rows[0].r
    for (let i = 0; i < 8; i++) expect(await reserve(anna)).not.toBeNull()
    expect(await reserve(anna)).toBeNull()
    expect(await reserve(ben)).not.toBeNull()
  })
  it('zählt geschriebene Mahlzeiten getrennt von Fotos', async () => {
    const reserve = async (mode: string, limit: number) =>
      (await db.query<{ r: number | null }>('select public.kz_reserve_scan($1, $2, $3) as r', [anna, mode, limit])).rows[0].r
    expect(await reserve('label', 8)).toBeNull()
    expect(await reserve('text', 2)).not.toBeNull()
    expect(await reserve('text', 2)).not.toBeNull()
    expect(await reserve('text', 2)).toBeNull()
    await expect(reserve('sonst', 99)).rejects.toThrow()
  })
  it('nimmt höchstens 4 Personen auf', async () => {
    const add = async (id: string) => (await db.query<{ r: boolean }>('select public.kz_add_member($1, 4) as r', [id])).rows[0].r
    expect(await add(await addUser(db, 'c@example.com', false))).toBe(true)
    expect(await add(await addUser(db, 'd@example.com', false))).toBe(true)
    expect(await add(await addUser(db, 'e@example.com', false))).toBe(false)
  })
  it('hat keine Spalte, in der ein Bild landen könnte', async () => {
    const { rows } = await db.query<{ column_name: string }>(`select column_name from information_schema.columns where table_name = 'kz_scan_log'`)
    expect(rows.map((r) => r.column_name).sort()).toEqual(['created_at', 'id', 'mode', 'user_id'])
  })
})

describe('Suche', () => {
  const first = async (...terms: string[]) => (await as(db, anna, () =>
    db.query<{ name: string }>('select name from public.kz_match_foods($1::text[], 8)', [terms]))).rows.map((r) => r.name)
  it.each([
    [['Haferflocken'], 'Hafer Flocken'],
    [['hafer, flocken'], 'Hafer Flocken'],
    [['Hafr flocken'], 'Hafer Flocken'],
    [['Nudeln gekocht'], 'Teigwaren eifrei, gekocht'],
    [['Brokkoli gekocht'], 'Broccoli gekocht'],
    [['Ei gekocht'], 'Hühnerei gekocht'],
    [['Reis gekocht', 'Reis poliert gekocht'], 'Reis gekocht'],
  ])('%s findet zuerst %s', async (terms, expected) => {
    expect((await first(...(terms as string[])))[0]).toBe(expected)
  })
  const brands = async (q: string) => (await as(db, anna, () =>
    db.query<{ name: string; brand: string | null }>('select name, brand from public.kz_search_catalog($1, 8)', [q]))).rows
  it.each([
    ['Milka', 'Milka'], ['milka schokolade', 'Milka'], ['Milca', 'Milka'], ['Haribo Goldbären', 'Haribo'], ['goldbaren haribo', 'Haribo'], ['Nutela', 'Nutella'], ['coca cola', 'Coca-Cola'], ['cocacola', 'Coca-Cola'], ['K-Classic', 'K-Classic'], ['M&Ms', "M&M's"],
  ])('findet zu %s die Marke %s', async (q, brand) => {
    const rows = await brands(q)
    expect(rows).toHaveLength(8)
    expect(rows.slice(0, 3).map((r) => r.brand)).toContain(brand)
  })
  it('stellt bei Milka Alpenmilch genau diese Sorte nach vorn', async () => {
    expect((await brands('Milka Alpenmilch'))[0].name).toBe('Milka Alpenmilch')
    expect(await brands('xqzw')).toEqual([])
    expect(await brands("%'; --")).toEqual([])
    expect(await brands('')).toEqual([])
  })
  it('zeigt Markenprodukte nur Mitgliedern und nur zum Lesen', async () => {
    const guest = await addUser(db, 'gast@example.com', false)
    expect((await as(db, guest, () => db.query('select 1 from public.kz_catalog limit 1'))).rows).toEqual([])
    await expect(as(db, null, () => db.query('select 1 from public.kz_catalog limit 1'))).rejects.toThrow()
    await expect(as(db, anna, () => db.query('delete from public.kz_catalog'))).rejects.toThrow()
  })
  it('bleibt bei Unsinn und Sonderzeichen ruhig', async () => {
    expect(await first('xqzw')).toEqual([])
    expect(await first('%', "'; drop table x; --")).toBeInstanceOf(Array)
    expect(await first('')).toEqual([])
  })
})
