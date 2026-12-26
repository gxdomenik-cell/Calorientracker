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
  it('nimmt Bewegung nur in sinnvollen Grenzen an und lässt Wasser und Gewicht stehen', async () => {
    const save = (steps: number, pulse: number | null, burned: number) => `insert into public.kz_daily (day, steps, pulse, burned_kcal) values ('2026-12-22', ${steps}, ${pulse}, ${burned})
      on conflict (user_id, day) do update set steps = excluded.steps, pulse = excluded.pulse, burned_kcal = excluded.burned_kcal`
    await as(db, anna, () => db.query(save(8432, null, 512)))
    expect((await as(db, anna, () => db.query("select water_ml, weight_kg::float, steps, pulse, burned_kcal from public.kz_daily where day = '2026-12-22'"))).rows).toEqual([{ water_ml: 750, weight_kg: 73.4, steps: 8432, pulse: null, burned_kcal: 512 }])
    expect((await as(db, ben, () => db.query("select steps from public.kz_daily where steps is not null"))).rows).toEqual([])
    for (const bad of [save(-1, null, 0), save(200_001, null, 0), save(1, 10, 0), save(1, 60, 20_001)]) await expect(as(db, anna, () => db.query(bad))).rejects.toThrow()
  })
  it('hält Stammlokale privat, und mit dem Lokal verschwinden nur seine Gerichte', async () => {
    const place = async (who: string, name: string) => (await as(db, who, () => db.query<{ id: string }>(`insert into public.kz_places (name, picture) values ('${name}', 'pizza') returning id`))).rows[0].id
    const dish = (who: string, name: string, at: string | null) => as(db, who, () => db.query(`insert into public.kz_favorites (name, items, place_id) values ('${name}', '[]', ${at ? `'${at}'` : 'null'})`))
    const [roma, eck] = [await place(anna, 'Roma'), await place(ben, 'Eck')]
    for (const [who, own] of [[anna, 'Roma'], [ben, 'Eck']]) expect((await as(db, who, () => db.query('select name from public.kz_places'))).rows).toEqual([{ name: own }])
    expect((await as(db, fremd, () => db.query('select * from public.kz_places'))).rows).toHaveLength(0)
    await expect(place(fremd, 'Nein')).rejects.toThrow()
    await expect(as(db, null, () => db.query('select * from public.kz_places'))).rejects.toThrow()
    for (const bad of [`' ', 'pizza'`, `'${'x'.repeat(61)}', 'pizza'`, `'Bild', '../boese'`, `'Bild', null`]) await expect(as(db, anna, () => db.query(`insert into public.kz_places (name, picture) values (${bad})`)), bad).rejects.toThrow()
    await dish(anna, 'Margherita', roma)
    await dish(anna, 'Müsli', null)
    // Ein Gericht landet nie in einem fremden Lokal
    await expect(dish(anna, 'Fremd', eck)).rejects.toThrow()
    expect((await as(db, ben, () => db.query(`delete from public.kz_places where id = '${roma}'`))).affectedRows).toBe(0)
    await as(db, anna, () => db.query(`delete from public.kz_places where id = '${roma}'`))
    expect((await as(db, anna, () => db.query('select name from public.kz_favorites'))).rows).toEqual([{ name: 'Müsli' }])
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
    // Speisekarten sind Fotos, Aufnahmen zählen für sich
    expect(await reserve('menu', 8)).toBeNull()
    expect(await reserve('voice', 1)).not.toBeNull()
    expect(await reserve('voice', 1)).toBeNull()
    // Bildschirmfotos nehmen niemandem ein Essensfoto weg
    expect(await reserve('move', 1)).not.toBeNull()
    expect(await reserve('move', 1)).toBeNull()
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

describe('Freunde', () => {
  let lea: string
  let tom: string
  const day = (back: number) => `(now() at time zone 'Europe/Berlin')::date - ${back}`
  const eat = (user: string, back: number, more = '') => as(db, user, () => db.query(
    `insert into public.kz_entries (day, meal, name, unit, amount, pieces, kcal_100, source, group_id, group_name) values (${day(back)}, 'snack', ${more || "'Apfel', 'g', 100, 1, 52, 'manual', gen_random_uuid(), null"})`))
  type Row = { name: string | null; me: boolean; current_days: number; best_days: number; cards: { name: string; amount: number }[] | null; food: { name: string; kcal: number }[] | null }
  const look = async (user: string) => (await as(db, user, () => db.query<Row>('select * from public.kz_friends()'))).rows.filter((r) => ['Lea', 'Tom'].includes(r.name ?? '')).sort((a, b) => a.name!.localeCompare(b.name!))
  beforeAll(async () => {
    ;[lea, tom] = [await addUser(db, 'lea@example.com'), await addUser(db, 'tom@example.com')]
    for (const [id, name] of [[lea, 'Lea'], [tom, 'Tom']]) await as(db, id, () => db.query('insert into public.kz_settings (user_id, display_name, weight_kg) values ($1, $2, 70)', [id, name]))
    for (const back of [1, 2, 3, 10, 11, 12, 13, 14]) await eat(lea, back)
    for (const back of [0, 0, 1, 5]) await eat(tom, back)
  })
  it('zählt Tage in Folge und den Rekord, heute darf noch leer sein', async () => {
    expect(await look(lea)).toMatchObject([{ name: 'Lea', me: true, current_days: 3, best_days: 5 }, { name: 'Tom', me: false, current_days: 2, best_days: 2 }])
    expect((await look(tom)).map((r) => r.me)).toEqual([false, true])
  })
  it('verrät nie mehr als Name und Tage, solange nichts freigegeben ist', async () => {
    const [row] = await look(tom)
    expect(Object.keys(row).sort()).toEqual(['best_days', 'cards', 'current_days', 'food', 'friend', 'me', 'name'])
    expect(row).toMatchObject({ cards: null, food: null })
  })
  it('zeigt das Essen von heute nach der Freigabe, sonst nichts', async () => {
    await as(db, tom, () => db.query('update public.kz_settings set share_food = true'))
    const group = crypto.randomUUID()
    await eat(tom, 0, `'Reis', 'g', 200, 1, 130, 'manual', '${group}', 'Curry'`)
    await eat(tom, 0, `'Huhn', 'g', 100, 1, 110, 'manual', '${group}', 'Curry'`)
    const food = (await look(lea))[1].food!
    expect(food.map((f) => [f.name, Number(f.kcal)])).toEqual([['Apfel', 52], ['Apfel', 52], ['Curry', 370]])
    expect((await look(tom))[0].food).toBeNull()
    await as(db, tom, () => db.query('update public.kz_settings set share_food = false'))
    expect((await look(lea))[1].food).toBeNull()
  })
  it('zeigt Sammelkarten nur Leuten, die selbst schon eine haben', async () => {
    await eat(tom, 0, "'Monster Energy', 'ml', 500, 1, 47, 'manual', gen_random_uuid(), null")
    await eat(tom, 0, "'Monster Munch', 'g', 50, 1, 480, 'manual', gen_random_uuid(), null")
    expect((await look(lea)).map((r) => r.cards)).toEqual([null, null])
    expect((await look(tom)).map((r) => r.cards)).toEqual([[], [expect.objectContaining({ name: 'Monster Energy', amount: 500 })]])
    await eat(lea, 1, "'Energy Drink', 'ml', 500, 1, 47, 'manual', gen_random_uuid(), 'Monster Ultra'")
    expect((await look(lea)).map((r) => r.cards?.map((c) => c.name))).toEqual([['Monster Ultra'], ['Monster Energy']])
  })
  it('sagt Fremden und Abgemeldeten gar nichts', async () => {
    expect((await as(db, fremd, () => db.query('select * from public.kz_friends()'))).rows).toEqual([])
    await expect(as(db, null, () => db.query('select * from public.kz_friends()'))).rejects.toThrow()
  })
})

describe('Anfeuern', () => {
  let [mia, jan] = ['', '']
  const asServer = async <T>(sql: string, values: unknown[]) => { await db.exec('set role service_role'); try { return (await db.query<T>(sql, values)).rows } finally { await db.exec('reset role') } }
  const handle = async (user: string) => (await db.query<{ handle: string }>('select handle from public.kz_members where user_id = $1', [user])).rows[0].handle
  const cheer = async (from: string, friend: string) => (await asServer<{ r: Record<string, unknown> }>('select public.kz_cheer($1, $2) as r', [from, friend]))[0].r
  type New = { friend: string; name: string | null; times: number; last: string }
  const fresh = async (user: string) => (await as(db, user, () => db.query<New>('select friend, name, times, last::text from public.kz_cheers_new()'))).rows
  const later = () => db.query("update public.kz_cheers set created_at = created_at - interval '11 minutes'")
  beforeAll(async () => {
    ;[mia, jan] = [await addUser(db, 'mia@example.com'), await addUser(db, 'jan@example.com')]
    await as(db, mia, () => db.query("insert into public.kz_settings (user_id, display_name) values ($1, 'Mia')", [mia]))
  })
  it('nennt Freunden ein Zeichen zum Anfeuern, nie die Kennung des Kontos', async () => {
    const rows = (await as(db, jan, () => db.query<{ friend: string | null; me: boolean; name: string | null }>('select friend, me, name from public.kz_friends()'))).rows
    expect(rows.find((r) => r.name === 'Mia')!.friend).toBe(await handle(mia))
    expect(rows.filter((r) => r.me)).toMatchObject([{ friend: null }])
    expect(JSON.stringify(rows)).not.toContain(mia)
  })
  it('merkt sich die Anfeuerung und nennt nur Geräte, die das möchten', async () => {
    const [p256dh, auth] = ['B'.repeat(87), 'a'.repeat(22)]
    const put = (id: string, more: string) => as(db, jan, () => db.query(`insert into public.kz_push (endpoint, hour, cheers, p256dh, auth) values ('https://web.push.apple.com/${id}', ${more})`))
    await put('ja', `null, true, '${p256dh}', '${auth}'`)
    await put('nur-abends', `20, false, '${p256dh}', '${auth}'`)
    await expect(put('ohne-schluessel', 'null, true, null, null')).rejects.toThrow()
    await expect(put('falsch', `null, true, 'kurz', '${auth}'`)).rejects.toThrow()
    expect(await cheer(mia, await handle(jan))).toMatchObject({ name: 'Mia', devices: [{ endpoint: 'https://web.push.apple.com/ja', p256dh, auth }] })
    expect(await fresh(jan)).toMatchObject([{ name: 'Mia', times: 1, friend: await handle(mia) }])
    expect(await fresh(mia)).toEqual([])
    await db.query("delete from public.kz_push where endpoint like '%/ja' or endpoint like '%nur-abends'")
  })
  it('lässt dieselbe Person erst nach zehn Minuten wieder zu', async () => {
    expect(await cheer(mia, await handle(jan))).toMatchObject({ error: 'wait', seconds: expect.any(Number) })
    expect(await cheer(jan, await handle(mia))).toMatchObject({ name: null, devices: [] })
    await later()
    expect(await cheer(mia, await handle(jan))).toMatchObject({ name: 'Mia' })
    expect(await fresh(jan)).toMatchObject([{ times: 2 }])
  })
  it('gilt nach dem Ansehen als gesehen, Neueres bleibt', async () => {
    const [{ last }] = await fresh(jan)
    await later()
    await cheer(mia, await handle(jan))
    await as(db, jan, () => db.query("select public.kz_cheers_seen($1::timestamptz - interval '10 minutes')", [last]))
    expect(await fresh(jan)).toMatchObject([{ times: 1 }])
    await as(db, mia, () => db.query('select public.kz_cheers_seen(now())'))
    expect(await fresh(jan)).toHaveLength(1)
    await as(db, jan, () => db.query('select public.kz_cheers_seen(now())'))
    expect(await fresh(jan)).toEqual([])
  })
  it('geht nicht bei Fremden, Unbekannten und sich selbst, und nie direkt aus der App', async () => {
    expect(await cheer(fremd, await handle(jan))).toEqual({ error: 'not_member' })
    expect(await cheer(mia, await handle(mia))).toEqual({ error: 'unknown' })
    expect(await cheer(mia, crypto.randomUUID())).toEqual({ error: 'unknown' })
    expect(await fresh(fremd)).toEqual([])
    for (const sql of ['select * from public.kz_cheers', `select public.kz_cheer('${mia}', '${await handle(jan)}')`, `insert into public.kz_cheers (from_user, to_user) values ('${jan}', '${mia}')`]) await expect(as(db, mia, () => db.query(sql))).rejects.toThrow()
    for (const sql of ['select * from public.kz_cheers_new()', 'select public.kz_cheers_seen(now())']) await expect(as(db, null, () => db.query(sql))).rejects.toThrow()
  })
})

describe('Erinnerung', () => {
  const at = (id: string) => `https://web.push.apple.com/${id}`
  const save = (user: string, endpoint: string, hour = '20') => as(db, user, () => db.query(`insert into public.kz_push (endpoint, hour) values ('${endpoint}', ${hour})`))
  const secret = async () => (await db.query<{ s: string }>("select secret as s from vault.secrets where name = 'kz_remind_secret'")).rows[0].s
  const asServer = async <T>(sql: string) => { await db.exec('set role service_role'); try { return (await db.query<T>(sql)).rows } finally { await db.exec('reset role') } }
  const start = async (s: string) => (await asServer<{ r: { public: string | null; private: string | null; endpoints: string[] } | null }>(`select public.kz_remind_start('${s}') as r`))[0].r

  it('nimmt nur echte Zustelldienste an und zeigt jedem nur die eigenen Geräte', async () => {
    await save(anna, at('anna'))
    for (const good of ['https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-par02p.notify.windows.com/w/?token=x']) await save(anna, good)
    for (const bad of ['http://web.push.apple.com/x', 'https://example.com/x', 'https://evil.com/https://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.com/x', 'https://a.b.push.apple.com.evil.de/x']) await expect(save(anna, bad), bad).rejects.toThrow()
    await expect(save(anna, at('frueh'), '9')).rejects.toThrow()
    await expect(save(fremd, at('fremd'))).rejects.toThrow()
    expect((await as(db, ben, () => db.query('select * from public.kz_push'))).rows).toEqual([])
    await expect(as(db, null, () => db.query('select * from public.kz_push'))).rejects.toThrow()
    await as(db, anna, () => db.query("delete from public.kz_push where endpoint not like '%apple%'"))
  })
  it('gibt Schlüssel und Adressen nur mit dem Kennwort heraus und nie an die App', async () => {
    expect(await start('falsch')).toBeNull()
    expect(await start(await secret())).toMatchObject({ public: null, private: null })
    for (const call of [`public.kz_remind_start('${await secret()}')`, `public.kz_push_store('${await secret()}', 'a', 'b')`]) await expect(as(db, anna, () => db.query(`select ${call}`))).rejects.toThrow()
    await expect(asServer("select public.kz_push_store('falsch', 'a', 'b')")).rejects.toThrow()
    await asServer(`select public.kz_push_store('${await secret()}', 'offen', 'geheim')`)
    await asServer(`select public.kz_push_store('${await secret()}', 'neu', 'neu')`)
    expect(await start(await secret())).toMatchObject({ public: 'offen', private: 'geheim' })
    const key = 'select public.kz_push_key() as k'
    expect((await as(db, anna, () => db.query(key))).rows).toEqual([{ k: 'offen' }])
    expect((await as(db, fremd, () => db.query(key))).rows).toEqual([{ k: null }])
    await expect(as(db, null, () => db.query(key))).rejects.toThrow()
  })
  it('erinnert zur gewählten Stunde und nur, wenn heute noch nichts eingetragen ist', async () => {
    // Uhr der Datenbank steht nicht still, deshalb richtet sich das Gerät nach ihr
    await db.exec('alter table public.kz_push drop constraint kz_push_hour_check')
    const hour = "extract(hour from now() at time zone 'Europe/Berlin')::smallint"
    await db.query(`update public.kz_push set hour = ${hour}`)
    await save(ben, at('ben'), `(${hour} + 1) % 24`)
    expect((await start(await secret()))!.endpoints).toEqual([at('anna')])
    await as(db, anna, () => db.query(entry.replace("'2026-12-22'", "(now() at time zone 'Europe/Berlin')::date")))
    expect((await start(await secret()))!.endpoints).toEqual([])
  })
  it('ruft stündlich die Funktion auf und schickt dabei das Kennwort mit', async () => {
    const { rows: [job] } = await db.query<{ schedule: string; command: string }>("select * from cron.job where jobname = 'kz-remind'")
    expect(job.schedule).toBe('0 * * * *')
    await db.exec(job.command.replace(/between 17 and 22/, 'between 0 and 23'))
    expect((await db.query('select * from net.calls')).rows).toEqual([{ url: 'https://pihvkoicldgcddmopcwj.supabase.co/functions/v1/kz-remind', headers: { 'Content-Type': 'application/json', 'x-kz-secret': await secret() }, body: {} }])
    expect(await secret()).toMatch(/^[0-9a-f]{64}$/)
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
