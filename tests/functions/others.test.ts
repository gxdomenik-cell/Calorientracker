import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { withCors } from '../../supabase/functions/_shared/http.ts'
import { normalizeProduct } from '../../supabase/functions/_shared/off.ts'
import { handleBarcode, validGtin } from '../../supabase/functions/kz-barcode/handler.ts'
import { handleImport } from '../../supabase/functions/kz-import-foods/handler.ts'
import { handleImport as importProducts } from '../../supabase/functions/kz-import-products/handler.ts'
import { type CatalogRow, parseProducts } from '../../supabase/functions/kz-import-products/parse.ts'
import { type FoodRow, parseFoods } from '../../supabase/functions/kz-import-foods/parse.ts'
import { handleRemind, type RemindDeps } from '../../supabase/functions/kz-remind/handler.ts'
import { createKeys, seal } from '../../supabase/functions/_shared/push.ts'
import { type Cheer, type CheerDeps, handleCheer } from '../../supabase/functions/kz-cheer/handler.ts'
import { handleRegister, type RegisterDeps } from '../../supabase/functions/kz-register/handler.ts'

const post = (body: unknown) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) })
const csv = readFileSync(join(import.meta.dirname, '../../data/bls.csv'), 'utf8')

describe('kz-register', () => {
  const CODE = 'panda-geheim-2026'
  const good = { name: 'Sandra', email: 'a@example.com', password: 'langes-passwort', invite_code: CODE }
  function setup(extra: Partial<RegisterDeps> = {}) {
    const deps = {
      env: () => CODE as string | undefined,
      countFails: vi.fn(async () => 0), addFail: vi.fn(async () => {}), countMembers: vi.fn(async () => 0),
      createUser: vi.fn(async () => ({ id: 'u1' }) as { id?: string; exists?: boolean }),
      addMember: vi.fn(async () => true), deleteUser: vi.fn(async () => {}), saveName: vi.fn(async () => {}), ...extra,
    }
    return { deps, call: async (body: unknown) => { const r = await handleRegister(post(body), deps); return { status: r.status, body: await r.json() } } }
  }

  it('legt eine Person an und speichert den Namen', async () => {
    const { deps, call } = setup()
    expect((await call(good)).status).toBe(200)
    expect(deps.addMember).toHaveBeenCalledWith('u1', 4)
    expect(deps.saveName).toHaveBeenCalledWith('u1', 'Sandra')
  })
  it('zählt falsche Codes und sperrt nach 20', async () => {
    const { deps, call } = setup()
    expect((await call({ ...good, invite_code: 'falsch' })).status).toBe(403)
    expect(deps.addFail).toHaveBeenCalledOnce()
    expect(deps.createUser).not.toHaveBeenCalled()
    expect((await setup({ countFails: async () => 20 }).call(good)).status).toBe(429)
    expect((await setup({ countFails: async () => 19 }).call(good)).status).toBe(200)
  })
  it('antwortet ohne oder mit zu kurzem Secret immer 503', async () => {
    expect((await setup({ env: () => undefined }).call({ ...good, invite_code: '' })).status).toBe(503)
    expect((await setup({ env: () => 'kurz' }).call({ ...good, invite_code: 'kurz' })).body.secret).toBe('KZ_INVITE_CODE')
  })
  it('lehnt kurzes Passwort und die 5. Person ab', async () => {
    expect((await setup().call({ ...good, password: 'kurz12345' })).status).toBe(400)
    const full = setup({ countMembers: async () => 4 })
    const { status, body } = await full.call(good)
    expect([status, body.message]).toEqual([409, 'Alle Plätze sind belegt.'])
    expect(full.deps.createUser).not.toHaveBeenCalled()
  })
  it('räumt auf, wenn der letzte Platz gerade vergeben wurde', async () => {
    const { deps, call } = setup({ addMember: vi.fn(async () => false) })
    expect((await call(good)).status).toBe(409)
    expect(deps.deleteUser).toHaveBeenCalledWith('u1')
    const broken = setup({ addMember: vi.fn(async () => { throw new Error() }) })
    expect((await broken.call(good)).status).toBe(500)
    expect(broken.deps.deleteUser).toHaveBeenCalledWith('u1')
  })
  it('ändert bei vorhandener E-Mail nichts und verrät nichts', async () => {
    const { deps, call } = setup({ createUser: vi.fn(async () => ({ exists: true })) })
    const { status, body } = await call(good)
    expect(status).toBe(400)
    expect(body.message).not.toMatch(/existiert|vorhanden|bereits/)
    expect(deps.deleteUser).not.toHaveBeenCalled()
    expect(deps.addMember).not.toHaveBeenCalled()
  })
})

describe('kz-barcode', () => {
  const v35 = {
    product_name: 'Test', brands: 'Marke, Andere', serving_quantity: 10, serving_quantity_unit: 'g',
    nutrition: { aggregated_set: { per: '100g', preparation: 'as_sold', nutrients: {
      'energy-kj': { value: 400, unit: 'kJ', source: 'packaging' }, proteins: { value: 4.5, source: 'packaging' },
      carbohydrates: { value: 10.5, source: 'packaging' }, fat: { value: 8.5, source: 'packaging' }, fiber: { value: 2, source: 'estimate' } } } },
  }
  const call = async (body: unknown, reply?: Response, extra = {}) => {
    const fetch = vi.fn(async (_u: string, _i: RequestInit) => reply!)
    const r = await handleBarcode(post(body), { env: () => 'mail@example.com', isMember: async () => true, fetch: fetch as unknown as typeof globalThis.fetch, ...extra })
    return { status: r.status, body: await r.json(), fetch }
  }

  it('kennt die Prüfziffer', () => {
    for (const code of ['3017620422003', '4260392550101', '96385074', '036000291452']) expect(validGtin(code)).toBe(true)
    for (const code of ['3017620422004', '1234567', '30176204220033', 'abc']) expect(validGtin(code)).toBe(false)
  })
  it('rechnet kJ um und übernimmt keine Schätzungen', () => {
    const p = normalizeProduct('4260392550101', v35)
    expect(p.kcal).toBeCloseTo(95.6, 1)
    expect(p).toMatchObject({ brand: 'Marke', protein: 4.5, fiber: null, salt: null, base_unit: 'g', serving: 10 })
  })
  it('versteht auch das ältere Format und ml', () => {
    const p = normalizeProduct('4260392550101', { product_name: 'Saft', product_quantity_unit: 'ml', nutriments: { 'energy-kcal_100g': 45, sugars_100g: '10.2' } })
    expect(p).toMatchObject({ kcal: 45, sugar: 10.2, protein: null, base_unit: 'ml', serving: null })
  })
  it('fragt mit eigenem User-Agent an und meldet Unbekanntes', async () => {
    const hit = await call({ barcode: '4260392550101' }, Response.json({ status: 'success', product: v35 }))
    expect(hit.body.found).toBe(true)
    expect((hit.fetch.mock.calls[0][1].headers as Record<string, string>)['User-Agent']).toBe('Kalorienzaehler/1.0 (mail@example.com)')
    expect((await call({ barcode: '4260392550101' }, Response.json({ status: 'failure' }, { status: 404 }))).body).toEqual({ found: false })
    expect((await call({ barcode: '4260392550101' }, new Response('', { status: 503 }))).status).toBe(429)
  })
  it('sucht nach Marke und Name, das Passendste zuerst und nichts doppelt', async () => {
    const hit = (code: string, product_name: string, brands: string, kcal = 500) => ({ code, product_name, brands, nutriments: { 'energy-kcal_100g': kcal } })
    const products = [hit('4000400009005', 'Schmelzkäse', 'Milkana'), hit('7622300356767', 'Choco Cookies', 'Milka'), hit('7622202257124', 'Alpenmilch', 'Milka'), hit('7622202257125', 'Milka Alpenmilch', 'Milka'), hit('4006381333931', 'Gouda', 'Hofgut')]
    const { body } = await call({ search: ' Milka  Alpenmilch ' }, Response.json({ products }))
    expect(body.products.map((p: { barcode: string }) => p.barcode)).toEqual(['7622202257124', '7622300356767', '4000400009005'])
    expect((await call({ search: 'Mi' })).status).toBe(400)
  })
  it('lehnt falsche Prüfziffer, Fremde und fehlendes Secret ab', async () => {
    expect((await call({ barcode: '4260392550102' })).status).toBe(400)
    expect((await call({ barcode: '4260392550101' }, undefined, { isMember: async () => false })).status).toBe(403)
    expect((await call({ barcode: '4260392550101' }, undefined, { env: () => undefined })).body.secret).toBe('KZ_CONTACT')
  })
})

describe('kz-import-products', () => {
  const tsv = readFileSync(new URL('../../data/products.tsv', import.meta.url), 'utf8')
  it('liest 40.000 Markenprodukte, Lücken bleiben null, Bilder haben ihre Adresse', () => {
    const rows = parseProducts(tsv)
    expect(rows).toHaveLength(40_000)
    expect(new Set(rows.map((r) => r.barcode)).size).toBe(40_000)
    expect(rows.find((r) => r.barcode === '7622202257124')).toMatchObject({ name: 'Milka Alpenmilch', brand: 'Milka', kcal: 539, base_unit: 'g', tags: 'schokolade',
      image: expect.stringMatching(/^https:\/\/images\.openfoodfacts\.org\/images\/products\/762\/220\/225\/7124\/front_de\.\d+\.200\.jpg$/) })
    expect(rows.some((r) => r.fiber === null)).toBe(true)
    expect(rows.every((r) => r.kcal <= 900 && (r.base_unit === 'ml' || r.kcal >= 1) && r.name.length > 1)).toBe(true)
    for (const brand of ['Milka', 'Haribo', 'Nutella', 'Coca-Cola', 'Lindt', 'Ritter Sport', 'Red Bull', 'Knoppers', 'Dr. Oetker', 'Ehrmann']) expect(rows.filter((r) => r.brand === brand).length, brand).toBeGreaterThan(3)
  })
  it('lehnt veränderte Dateien ab', () => {
    const lines = tsv.split('\n').slice(0, 4)
    expect(parseProducts(lines.join('\n'), 3)).toHaveLength(3)
    expect(() => parseProducts(lines.join('\n'))).toThrow('statt 40000')
    expect(() => parseProducts(lines.join('\n').replace('kcal', 'kj'), 3)).toThrow('Spalten')
    expect(() => parseProducts([...lines.slice(0, 3), 'x'].join('\n'), 3)).toThrow('Zeile 4')
  })
  it('macht nach einem Abbruch dort weiter, wo es war', async () => {
    const stored = new Map<string, unknown>()
    let left = 5
    const deps = { isMember: async () => true, count: async () => stored.size, loadTsv: vi.fn(async () => tsv),
      upsert: vi.fn(async (r: CatalogRow[]) => { if (left-- === 0) throw new Error('weg'); for (const p of r) stored.set(p.barcode, p) }) }
    await expect(importProducts(deps)).rejects.toThrow('weg')
    expect(stored.size).toBe(5000)
    left = 1000
    expect((await (await importProducts(deps)).json()).rows).toBe(40_000)
    expect(deps.upsert).toHaveBeenCalledTimes(6 + 35)
    expect((await (await importProducts(deps)).json()).status).toBe('bereits geladen')
    expect(deps.loadTsv).toHaveBeenCalledTimes(2)
    expect((await importProducts({ ...deps, isMember: async () => false })).status).toBe(403)
  })
})

describe('kz-import-foods', () => {
  it('liest 7.140 Zeilen, Kontrollwerte stimmen, Lücken bleiben null', () => {
    const rows = parseFoods(csv)
    expect(rows).toHaveLength(7140)
    expect(rows.find((r) => r.name === 'Hafer Flocken')).toMatchObject({ kcal: 348, protein: 13.22, carbs: 53.3, fat: 6.65 })
    expect(rows.filter((r) => r.fat === null)).toHaveLength(3)
    expect(rows.filter((r) => r.sat_fat === null)).toHaveLength(23)
  })
  it('lehnt veränderte Dateien ab', () => {
    expect(() => parseFoods(csv.split('\n').slice(0, 100).join('\n'))).toThrow()
    expect(() => parseFoods(csv.replace('kcal', 'kj'))).toThrow()
  })
  it('lädt in Blöcken von 500 und danach nicht noch einmal', async () => {
    const stored: FoodRow[] = []
    const deps = { isMember: async () => true, count: async () => stored.length, loadCsv: vi.fn(async () => csv),
      upsert: vi.fn(async (r: FoodRow[]) => { stored.push(...r) }) }
    expect((await (await handleImport(deps)).json()).rows).toBe(7140)
    expect(deps.upsert).toHaveBeenCalledTimes(15)
    expect((await (await handleImport(deps)).json()).status).toBe('bereits geladen')
    expect(deps.loadCsv).toHaveBeenCalledOnce()
    expect((await handleImport({ ...deps, isMember: async () => false })).status).toBe(403)
  })
})

describe('CORS', () => {
  const handler = withCors(async () => Response.json({ ok: true }))
  const ask = (origin: string, method = 'POST') => handler(new Request('http://x', { method, headers: { Origin: origin } }))
  it('erlaubt nur die eigene App und localhost', async () => {
    expect((await ask('https://gxdomenik-cell.github.io')).headers.get('Access-Control-Allow-Origin')).toBe('https://gxdomenik-cell.github.io')
    expect((await ask('http://localhost:5173', 'OPTIONS')).status).toBe(204)
    expect((await ask('https://boese.example')).headers.get('Access-Control-Allow-Origin')).toBeNull()
    expect((await ask('https://gxdomenik-cell.github.io.boese.example')).headers.get('Access-Control-Allow-Origin')).toBeNull()
    expect((await ask('http://localhost:5173', 'GET')).status).toBe(405)
  })
})

describe('kz-remind', () => {
  const SECRET = '0123456789abcdef'.repeat(4)
  const NOW = Date.UTC(2026, 11, 25, 19, 0)
  const bytes = (text: string) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
  function setup(extra: Partial<RemindDeps> = {}) {
    const deps = {
      start: vi.fn(async (_secret: string) => ({ public: null, private: null, endpoints: [] }) as Awaited<ReturnType<RemindDeps['start']>>),
      store: vi.fn(async () => {}), drop: vi.fn(async () => {}), fetch: vi.fn(async () => new Response(null, { status: 201 })) as unknown as typeof fetch, now: () => NOW, ...extra,
    }
    const call = async (secret = SECRET) => { const r = await handleRemind(new Request('http://x', { method: 'POST', body: '{}', headers: { 'x-kz-secret': secret } }), deps); return { status: r.status, body: await r.json() } }
    return { deps, call }
  }
  it('lässt niemanden ohne Kennwort hinein', async () => {
    const { deps, call } = setup({ start: vi.fn(async () => null) })
    expect((await call()).status).toBe(403)
    for (const bad of ['', 'kurz', `${SECRET}x`]) expect((await call(bad)).status).toBe(403)
    expect(deps.start).toHaveBeenCalledOnce()
  })
  it('erzeugt beim ersten Mal ein Schlüsselpaar und verschickt noch nichts', async () => {
    const { deps, call } = setup()
    expect((await call()).body).toEqual({ sent: 0, created: true })
    const [secret, keys] = (deps.store as unknown as { mock: { calls: [string, { public: string; private: string }][] } }).mock.calls[0]
    expect(secret).toBe(SECRET)
    // Unkomprimierter Punkt auf der Kurve, so verlangt es der Browser
    expect([bytes(keys.public).length, bytes(keys.public)[0]]).toEqual([65, 4])
    expect(deps.fetch).not.toHaveBeenCalled()
  })
  it('stößt jedes Gerät ohne Inhalt an und weist sich mit gültiger Unterschrift aus', async () => {
    const keys = await createKeys()
    const endpoints = ['https://web.push.apple.com/a', 'https://web.push.apple.com/b', 'https://fcm.googleapis.com/fcm/send/c']
    const { deps, call } = setup({ start: async () => ({ ...keys, endpoints }) })
    expect((await call()).body).toEqual({ sent: 3, failed: 0 })
    const calls = (deps.fetch as unknown as { mock: { calls: [string, RequestInit & { headers: Record<string, string> }][] } }).mock.calls
    // Alle gehen gleichzeitig raus, welches zuerst dran ist, steht nicht fest
    expect(calls.map(([url]) => url).sort()).toEqual([...endpoints].sort())
    for (const [url, init] of calls) {
      expect(init.body).toBeUndefined()
      const [, token, key] = /^vapid t=(.+), k=(.+)$/.exec(init.headers.Authorization)!
      expect(key).toBe(keys.public)
      const [head, claims, signature] = token.split('.')
      expect(JSON.parse(new TextDecoder().decode(bytes(claims)))).toEqual({ aud: new URL(url).origin, exp: NOW / 1000 + 12 * 3600, sub: 'https://gxdomenik-cell.github.io/Calorientracker/' })
      const open = await crypto.subtle.importKey('raw', bytes(key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
      expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, open, bytes(signature), new TextEncoder().encode(`${head}.${claims}`))).toBe(true)
    }
  })
  it('streicht abgemeldete Geräte und verkraftet Ausfälle', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const answers: Record<string, () => Response> = { a: () => new Response(null, { status: 410 }), b: () => new Response(null, { status: 503 }), c: () => { throw new TypeError('weg') }, d: () => new Response(null, { status: 201 }) }
    const { deps, call } = setup({ start: async () => ({ ...(await createKeys()), endpoints: Object.keys(answers).map((k) => `https://web.push.apple.com/${k}`) }), fetch: (async (url: string) => answers[url.at(-1)!]()) as unknown as typeof fetch })
    expect((await call()).body).toEqual({ sent: 1, failed: 3 })
    expect(deps.drop).toHaveBeenCalledWith(['https://web.push.apple.com/a'])
    expect(JSON.stringify(log.mock.calls)).not.toContain('apple')
    log.mockRestore()
  })
})

describe('kz-cheer', () => {
  const FRIEND = '0b3f7c1e-1111-4222-8333-444455556666'
  const u8 = (s: string) => Uint8Array.from(Buffer.from(s, 'base64url'))
  /** Ein Gerät mit eigenen Schlüsseln, das wie der Browser auspacken kann. */
  async function device(endpoint: string) {
    const curve = { name: 'ECDH', namedCurve: 'P-256' }
    const pair = await crypto.subtle.generateKey(curve, true, ['deriveBits']) as CryptoKeyPair
    const mine = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
    const auth = crypto.getRandomValues(new Uint8Array(16))
    const hkdf = async (salt: Uint8Array, secret: Uint8Array, info: Uint8Array, n: number) => new Uint8Array(await crypto.subtle.deriveBits(
      { name: 'HKDF', hash: 'SHA-256', salt: Uint8Array.from(salt), info: Uint8Array.from(info) }, await crypto.subtle.importKey('raw', Uint8Array.from(secret), 'HKDF', false, ['deriveBits']), n * 8))
    const open = async (body: Uint8Array) => {
      const [salt, theirs, sealed] = [body.slice(0, 16), body.slice(21, 86), body.slice(86)]
      const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, curve, false, []) }, pair.privateKey, 256))
      const secret = await hkdf(auth, shared, Buffer.concat([Buffer.from('WebPush: info\0'), mine, theirs]), 32)
      const key = await crypto.subtle.importKey('raw', await hkdf(salt, secret, Buffer.from('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt'])
      const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Uint8Array.from(await hkdf(salt, secret, Buffer.from('Content-Encoding: nonce\0'), 12)) }, key, sealed))
      expect(plain.at(-1)).toBe(2)
      return JSON.parse(new TextDecoder().decode(plain.slice(0, -1)))
    }
    return { row: { endpoint, p256dh: Buffer.from(mine).toString('base64url'), auth: Buffer.from(auth).toString('base64url') }, open }
  }
  function setup(answer: Cheer, send: typeof fetch = (async () => new Response(null, { status: 201 })) as unknown as typeof fetch) {
    const deps = { cheer: vi.fn(async () => answer), drop: vi.fn(async () => {}), fetch: vi.fn(send), now: () => 1_800_000_000_000 } satisfies CheerDeps
    return { deps, call: async (body: unknown = { friend: FRIEND }) => { const r = await handleCheer(post(body), deps); return { status: r.status, body: await r.json() } } }
  }

  it('verschlüsselt genau wie das Beispiel in der Norm (RFC 8291, Anhang A)', async () => {
    const curve = { name: 'ECDH', namedCurve: 'P-256' }
    const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'
    const raw = u8(pub), [x, y] = [raw.slice(1, 33), raw.slice(33)].map((b) => Buffer.from(b).toString('base64url'))
    const privateKey = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x, y, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, curve, false, ['deriveBits'])
    const publicKey = await crypto.subtle.importKey('raw', raw, curve, true, [])
    const out = await seal('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' },
      { pair: { privateKey, publicKey }, salt: u8('DGv6ra1nlYgDCS1FRnbzlw') })
    expect(Buffer.from(out).toString('base64url')).toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN')
  })
  it('schickt jedem Gerät den Namen, lesbar nur auf dem Gerät', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const [a, b] = [await device('https://web.push.apple.com/a'), await device('https://fcm.googleapis.com/fcm/send/b')]
    const { deps, call } = setup({ name: 'Domenik', ...(await createKeys()), devices: [a.row, b.row] })
    expect(await call()).toEqual({ status: 200, body: { pushed: true } })
    expect(deps.cheer).toHaveBeenCalledWith(FRIEND)
    for (const d of [a, b]) {
      const [, init] = (deps.fetch.mock.calls as unknown as [string, { body: Uint8Array; headers: Record<string, string> }][]).find(([url]) => url === d.row.endpoint)!
      expect(init.headers).toMatchObject({ 'Content-Encoding': 'aes128gcm', TTL: '43200' })
      expect(Buffer.from(init.body).toString('latin1')).not.toContain('Domenik')
      expect(await d.open(init.body)).toEqual({ title: 'Domenik hat dich angefeuert!', body: 'Weiter so, du schaffst das!', tag: 'anfeuern-Domenik', page: '#/freunde' })
    }
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/Domenik|apple|google/)
    log.mockRestore()
  })
  it('klappt auch ohne Handy-Nachricht, streicht abgemeldete Geräte und verkraftet Ausfälle', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    expect((await setup({ name: null, ...(await createKeys()), devices: [] }).call()).body).toEqual({ pushed: false })
    expect((await setup({ name: null, public: null, private: null, devices: [(await device('https://web.push.apple.com/a')).row] }).call()).body).toEqual({ pushed: false })
    const { deps, call } = setup({ name: null, ...(await createKeys()), devices: await Promise.all(['a', 'b'].map(async (k) => (await device(`https://web.push.apple.com/${k}`)).row)) },
      (async (url: string) => { if (url.endsWith('b')) throw new TypeError('weg'); return new Response(null, { status: 410 }) }) as unknown as typeof fetch)
    deps.drop.mockRejectedValueOnce(new Error('drop'))
    expect(await call()).toEqual({ status: 200, body: { pushed: false } })
    expect(deps.drop).toHaveBeenCalledWith(['https://web.push.apple.com/a'])
    log.mockRestore()
  })
  it('lehnt Fremde, Unbekannte, Unsinn und Dauerfeuer ab', async () => {
    expect((await setup({ error: 'not_member' }).call()).status).toBe(403)
    expect((await setup({ error: 'unknown' }).call()).status).toBe(404)
    expect(await setup({ error: 'wait', seconds: 421 }).call()).toMatchObject({ status: 429, body: { message: 'Gerade erst angefeuert. In 8 Min. geht es wieder.', retry_after: 421 } })
    for (const bad of [{}, { friend: 'x' }, { friend: 5 }, null]) {
      const { deps, call } = setup({ error: 'unknown' })
      expect((await call(bad)).status).toBe(400)
      expect(deps.cheer).not.toHaveBeenCalled()
    }
  })
})
