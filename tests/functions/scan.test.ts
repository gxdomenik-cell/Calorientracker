import { describe, expect, it, vi } from 'vitest'
import { handleScan, type Food, type ScanDeps } from '../../supabase/functions/kz-scan/handler.ts'
import type { Product } from '../../supabase/functions/_shared/off.ts'

const JPEG = '/9j/' + 'A'.repeat(400)
const RICE: Food = { code: 'C352032', name: 'Reis poliert, gekocht', kcal: 117, protein: 3.3, carbs: 24.8, fat: 0.35, sugar: 0.1, fiber: null, sat_fat: 0.04, salt: 0.02 }
const meal = {
  kind: 'food', meal_name: 'Hähnchen mit Reis', icon: 'bowl', hidden_fat_question: 'Mit Öl gekocht?',
  items: [{ name: 'Reis, gekocht', search_terms: ['Reis gekocht'], grams: 180, grams_min: 140, grams_max: 230, confidence: 'medium',
    est_per_100g: { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 } }],
}
const answer = (content: unknown, status = 200, headers = {}) => new Response(
  JSON.stringify(status === 200 ? { choices: [{ message: { content: typeof content === 'string' ? content : JSON.stringify(content) } }] } : content), { status, headers })

function setup(replies: (Response | Error)[], extra: Partial<ScanDeps> = {}) {
  const env: Record<string, string> = { GROQ_API_KEY: 'test' }
  const deps = {
    env: (n: string) => env[n],
    isMember: vi.fn(async () => true),
    reserve: vi.fn(async () => 7 as number | null),
    release: vi.fn(async () => {}),
    candidates: vi.fn(async () => [RICE]),
    own: vi.fn(async () => [] as Product[]),
    catalog: vi.fn(async (_q: string) => [] as Product[]),
    fetch: vi.fn(async () => {
      const next = replies.shift()
      if (!next) throw new Error('unerwarteter Aufruf')
      if (next instanceof Error) throw next
      return next
    }),
    ...extra,
  }
  const call = async (body: unknown = { mode: 'meal', image: JPEG }) => {
    const res = await handleScan(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }), deps as unknown as ScanDeps)
    return { status: res.status, body: await res.json() }
  }
  return { deps, call, env }
}

describe('kz-scan', () => {
  it('nimmt Nährwerte aus der Datenbank, nicht vom Modell', async () => {
    const { call, deps } = setup([answer(meal), answer({ matches: [{ i: 0, code: 'C352032' }] })])
    const { status, body } = await call({ mode: 'meal', image: JPEG, hint: '200 g Reis' })
    expect(status).toBe(200)
    expect(body.items[0]).toMatchObject({ grams: 180, source: 'bls', source_ref: 'C352032', per100: { kcal: 117, fiber: null } })
    expect(body.hidden_fat_question).toBe('Mit Öl gekocht?')
    expect(deps.release).not.toHaveBeenCalled()
    const sent = JSON.parse(((deps.fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls)[0][1].body as string)
    expect(sent).toMatchObject({ model: 'qwen/qwen3.8-27b', max_completion_tokens: 2000, reasoning_effort: 'none', response_format: { type: 'json_object' } })
    expect(sent.messages[1].content[0].text).toContain('200 g Reis')
  })

  const can = { name: 'Energydrink', search_terms: ['Energydrink'], grams: 500, grams_min: 500, grams_max: 500, confidence: 'high',
    pack: { brand: 'Monster Energy', product: 'Rio Punch', text: 'MONSTER ENERGY RIO PUNCH 500 ml', amount: 500, unit: 'ml' }, est_per_100g: { kcal: 47, protein: 0, carbs: 12, fat: 0 } }
  const off = (code: string, name: string, kcal: number, brands = 'Monster') => ({ code, product_name: name, brands, product_quantity: 500, product_quantity_unit: 'ml',
    nutriments: { 'energy-kcal_100g': kcal, proteins_100g: 0, carbohydrates_100g: kcal / 4, fat_100g: 0 }, image_front_small_url: 'https://images.openfoodfacts.org/images/products/1/front.200.jpg' })
  const shop = [off('5060517885526', 'Monster Pipeline Punch', 37), off('5056784902301', 'Monster Energy Rio Punch', 30), off('5056784902264', 'Monster Rio Punch', 30), off('5060639127108', 'Pacific Punch', 36), off('5060337500401', 'Ultra White', 2)]
  const messy = [off('5060639123582', 'PUNCH MONSTER', 38, 'xx:Monster'), off('5060639123575', 'Punch Monster', 30), off('5060639123568', 'Monster Mega Punch', 200), ...shop]

  const mine = (barcode: string, name: string, kcal: number): Product => ({ barcode, name, brand: 'Monster', base_unit: 'ml', serving: 500, size: null, image: null, prepared: false, own: true,
    kcal, protein: 0, carbs: kcal / 4, fat: 0, sugar: null, fiber: null, sat_fat: null, salt: null })

  it('findet ein schon gescanntes Produkt im eigenen Bestand, ganz ohne Produktsuche', async () => {
    const get = vi.fn(async () => answer({ kind: 'food', meal_name: 'Monster', icon: 'drink', items: [can], hidden_fat_question: null }))
    const { call, env } = setup([], { fetch: get as unknown as typeof fetch, own: async () => [mine('5060337500401', 'Monster Ultra White', 2), mine('5056784902301', 'Monster Rio Punch', 30)] })
    env.KZ_CONTACT = 'test@example.com'
    const { body } = await call()
    expect(body.items[0]).toMatchObject({ source: 'product', source_ref: '5056784902301', sure: true, per100: { kcal: 30 } })
    expect(body.items[0].products[0].own).toBe(true)
    expect(get).toHaveBeenCalledTimes(1)
  })

  const listed = (barcode: string, name: string, kcal: number, extra: Partial<Product> = {}): Product => ({ ...mine(barcode, name, kcal), own: undefined, size: 500, tags: 'energydrink', ...extra })
  it('nimmt eine eindeutige Sorte aus der Markenliste, ohne Open Food Facts zu fragen', async () => {
    const get = vi.fn(async () => answer({ kind: 'food', meal_name: 'Monster', icon: 'drink', items: [can], hidden_fat_question: null }))
    const catalog = vi.fn(async (_q: string) => [listed('5056784902301', 'Monster Rio Punch', 30, { base_unit: 'g' }), listed('5060337500401', 'Monster Ultra White', 2)])
    const { call, env } = setup([], { fetch: get as unknown as typeof fetch, catalog })
    env.KZ_CONTACT = 'test@example.com'
    const { body } = await call()
    expect(catalog.mock.calls[0][0]).toContain('rio punch')
    expect(body.items[0]).toMatchObject({ source: 'product', source_ref: '5056784902301', unit: 'ml', sure: true, per100: { kcal: 30 } })
    expect(body.items[0].products[0]).not.toHaveProperty('tags')
    expect(get).toHaveBeenCalledTimes(1)
  })
  it('zeigt bei „Milka Schokolade“ die Sorten zur Wahl, auch wenn Open Food Facts ausfällt', async () => {
    const bar = { ...can, name: 'Milka Schokolade', search_terms: ['Milchschokolade'], grams: 100, grams_min: 80, grams_max: 120, confidence: 'medium', pack: { brand: 'Milka', product: 'Schokolade', text: '', amount: null, unit: null } }
    const get = vi.fn(async (url: string) => { if (url.includes('groq')) return answer({ kind: 'food', meal_name: 'Schokolade', icon: 'sweet', items: [bar], hidden_fat_question: null }); throw new Error('aus') })
    const milka = (code: string, name: string, kcal: number, tags: string) => listed(code, name, kcal, { brand: 'Milka', base_unit: 'g', size: 100, tags })
    const { call, env } = setup([], { fetch: get as unknown as typeof fetch, catalog: async () => [milka('7622202257124', 'Milka Alpenmilch', 539, 'schokolade'), milka('7622300356767', 'Choco Cookies', 496, 'keks'), milka('7622202265648', 'Weiße Schokolade', 534, 'schokolade')] })
    env.KZ_CONTACT = 'test@example.com'
    const { body } = await call({ mode: 'text', text: 'eine Tafel Milka Schokolade' })
    expect(body.items[0]).toMatchObject({ source: 'product', source_ref: '7622202257124', grams: 100, sure: false })
    expect(body.items[0].products.map((p: Product) => p.name).slice(0, 2)).toEqual(['Milka Alpenmilch', 'Weiße Schokolade'])
  })

  it('rechnet Getränke in ml, auch wenn keine Menge aufgedruckt ist', async () => {
    const plain = { ...can, pack: { brand: 'Monster', product: 'Fruit Punch', text: 'MONSTER FRUIT PUNCH', amount: null, unit: null } }
    const { product_quantity_unit: _u, ...grams } = off('5060639123582', 'Monster Pipeline Punch', 37)
    const get = vi.fn(async (url: string) => (url.includes('groq') ? answer({ kind: 'food', meal_name: 'Monster', icon: 'drink', items: [plain], hidden_fat_question: null }) : new Response(JSON.stringify({ products: [grams] }))))
    const { call, env } = setup([], { fetch: get as unknown as typeof fetch })
    env.KZ_CONTACT = 'test@example.com'
    const { body } = await call()
    expect(body.items[0]).toMatchObject({ unit: 'ml', grams: 500, sure: false })
    expect(body.items[0].products[0].base_unit).toBe('ml')
  })

  it('kommt auch zurecht, wenn die Produktsuche ausfällt', async () => {
    const get = vi.fn(async (url: string) => (url.includes('groq') ? answer({ kind: 'food', meal_name: 'Monster', icon: 'drink', items: [can], hidden_fat_question: null }) : new Response('', { status: 503 })))
    const { call, env } = setup([], { fetch: get as unknown as typeof fetch, own: async () => [mine('5060337500401', 'Monster Ultra White', 2)], candidates: async () => [] })
    env.KZ_CONTACT = 'test@example.com'
    const { status, body } = await call()
    expect(status).toBe(200)
    expect(body.items[0]).toMatchObject({ source: 'ai_estimate', name: 'Monster Energy Rio Punch', grams: 500, unit: 'ml', per100: { kcal: 47 } })
  })

  it('liest die Dose und nimmt die Werte der richtigen Sorte', async () => {
    const urls: string[] = []
    const get = vi.fn(async (url: string) => {
      urls.push(url)
      return url.includes('groq') ? answer({ kind: 'food', meal_name: 'Monster Rio Punch', icon: 'drink', items: [can], hidden_fat_question: null }) : new Response(JSON.stringify({ products: shop }))
    })
    const { call, env } = setup([], { fetch: get as unknown as typeof fetch })
    env.KZ_CONTACT = 'test'
    const { body } = await call()
    expect(body.items[0]).toMatchObject({ source: 'product', source_ref: '5056784902301', grams: 500, unit: 'ml', sure: true, per100: { kcal: 30 } })
    expect(body.items[0].products.map((p: { name: string }) => p.name)).toEqual(['Monster Energy Rio Punch', 'Monster Pipeline Punch', 'Pacific Punch', 'Ultra White'])
    expect(urls.filter((u) => u.includes('groq'))).toHaveLength(1)
    expect(decodeURIComponent(urls[1])).toContain('monster rio punch')
  })

  it('ist bei halb gelesener Sorte ehrlich und bietet Auswahl an', async () => {
    const vague = { ...can, pack: { ...can.pack, product: 'Fruit Punch', text: 'MONSTER' } }
    const get = vi.fn(async (url: string) => (url.includes('groq') ? answer({ kind: 'food', meal_name: 'Monster', icon: 'drink', items: [vague], hidden_fat_question: null })
      : new Response(JSON.stringify({ products: url.includes('fruit') ? [] : messy }))))
    const { call, env } = setup([], { fetch: get as unknown as typeof fetch })
    env.KZ_CONTACT = 'test'
    const { body } = await call()
    expect(body.items[0]).toMatchObject({ source: 'product', sure: false, unit: 'ml' })
    // Eindeutige Sorten zuerst, Ausreißer gar nicht, gleiche Namen nur einmal
    expect(body.items[0].products.map((p: { name: string }) => p.name)).toEqual(['Monster Pipeline Punch', 'Monster Energy Rio Punch', 'Pacific Punch', 'Punch Monster', 'Ultra White'])
  })

  it('bleibt bei unbekannten Produkten oder überlasteter Suche bei der Schätzung', async () => {
    const get = vi.fn(async (url: string) => (url.includes('groq') ? answer({ kind: 'food', meal_name: 'Monster', icon: 'drink', items: [can], hidden_fat_question: null }) : new Response('', { status: 503 })))
    const { call, env } = setup([], { fetch: get as unknown as typeof fetch, candidates: vi.fn(async () => []) })
    env.KZ_CONTACT = 'test'
    const { status, body } = await call()
    expect(status).toBe(200)
    expect(body.items[0]).toMatchObject({ source: 'ai_estimate', name: 'Monster Energy Rio Punch', grams: 500, unit: 'ml', per100: { kcal: 47 } })
  })

  it('liest eine Nährwerttabelle auch im normalen Foto ab', async () => {
    const { call, deps } = setup([answer({ kind: 'label', meal_name: '', items: [] }), answer({ is_label: true, name: 'Kekse', base_unit: 'g', kcal: 480, protein: 6, carbs: 62, fat: 22 })])
    const { body } = await call()
    expect(body).toMatchObject({ is_food: false, kind: 'label', label: { is_label: true, kcal: 480, salt: null } })
    expect(deps.reserve).toHaveBeenCalledTimes(1)
  })

  it('lehnt einen erfundenen Code ab und zeigt die KI-Schätzung', async () => {
    const { call } = setup([answer(meal), answer({ matches: [{ i: 0, code: 'ERFUNDEN' }] })])
    const { body } = await call()
    expect(body.items[0]).toMatchObject({ source: 'ai_estimate', source_ref: null, per100: { kcal: 130, sugar: null } })
  })

  it('zeigt das Ergebnis auch, wenn die Zuordnung scheitert', async () => {
    const { call, deps } = setup([answer(meal), answer({ error: { message: 'x' } }, 429, { 'retry-after': '9' })])
    const { status, body } = await call()
    expect(status).toBe(200)
    expect(body.items[0].source).toBe('ai_estimate')
    expect(deps.release).not.toHaveBeenCalled()
  })

  it('meldet, wenn kein Essen zu sehen ist', async () => {
    const { call } = setup([answer({ kind: 'none', meal_name: '', icon: 'other', items: [], hidden_fat_question: null })])
    expect((await call()).body).toMatchObject({ is_food: false, items: [] })
  })

  it('wiederholt bei kaputtem JSON genau einmal', async () => {
    const good = setup([answer('{"kind": "food", "items": ['), answer(meal), answer({ matches: [] })])
    expect((await good.call()).status).toBe(200)
    const bad = setup([answer('kein json'), answer({ kind: 'food', items: [{ name: 'Reis', grams: 99999 }] })])
    const { status, body } = await bad.call()
    expect([status, body.error]).toEqual([502, 'ai_invalid'])
    expect(bad.deps.fetch).toHaveBeenCalledTimes(2)
  })

  it('gibt bei Minutenlimit die Reservierung frei und nennt die Wartezeit', async () => {
    const { call, deps } = setup([answer({ error: { message: 'Rate limit ... tokens per minute (TPM)' } }, 429, { 'retry-after': '35' })])
    const { status, body } = await call()
    expect(status).toBe(429)
    expect(body).toMatchObject({ error: 'busy', retry_after: 35 })
    expect(deps.release).toHaveBeenCalledWith(7)
  })

  it('unterscheidet das Tageslimit der KI', async () => {
    const { call, deps } = setup([answer({ error: { message: 'Limit ... requests per day (RPD)' } }, 429, { 'retry-after': '35' })])
    expect((await call()).body.error).toBe('ai_day_limit')
    expect(deps.release).toHaveBeenCalled()
  })

  it('bricht bei Zeitüberschreitung ab', async () => {
    const hang = vi.fn((_u: string, init: RequestInit) => new Promise<Response>((_, reject) => {
      init.signal!.addEventListener('abort', () => reject(init.signal!.reason))
    }))
    const { call } = setup([], { fetch: hang as unknown as typeof fetch, timeoutMs: 20 })
    const { status, body } = await call()
    expect([status, body.error]).toEqual([504, 'ai_timeout'])
  })

  it('lehnt nach dem Tageslimit ab, ohne die KI zu fragen', async () => {
    const { call, deps } = setup([], { reserve: vi.fn(async () => null) })
    const { status, body } = await call()
    expect([status, body.error]).toEqual([429, 'daily_limit'])
    expect(deps.fetch).not.toHaveBeenCalled()
  })

  it('prüft Mitgliedschaft, Secret und Bild', async () => {
    expect((await setup([], { isMember: async () => false }).call()).status).toBe(403)
    const noKey = setup([], { env: () => undefined })
    expect((await noKey.call()).body).toMatchObject({ error: 'missing_secret', secret: 'GROQ_API_KEY' })
    expect((await setup([]).call({ mode: 'meal', image: 'iVBORw0KGgo=' })).status).toBe(400)
    expect((await setup([]).call({ mode: 'meal', image: '/9j/' + 'A'.repeat(4.3 * 1024 * 1024) })).status).toBe(413)
    expect((await setup([]).call({ mode: 'x', image: JPEG })).status).toBe(400)
  })

  it('liest Etiketten ab, lässt Lücken leer und rechnet kJ um', async () => {
    const label = { is_label: true, name: 'Müsli', brand: null, base_unit: 'g', kj: 1674, kcal: null, protein: '9,1', carbs: 60, fat: 7, sugar: null, fiber: null, sat_fat: 1, salt: 250 }
    const { body } = await setup([answer(label)]).call({ mode: 'label', image: JPEG })
    expect(body.kcal).toBeCloseTo(400.1, 1)
    expect(body).toMatchObject({ protein: 9.1, sugar: null, salt: null, base_unit: 'g' })
  })

  const said = (text: unknown) => ({ mode: 'text', text })
  const sentTo = (deps: { fetch: unknown }) => (deps.fetch as { mock: { calls: [string, RequestInit][] } }).mock.calls.map(([, init]) => JSON.parse(init.body as string))

  it('erkennt Essen aus einem Satz, mit dem Textmodell und Werten aus der Datenbank', async () => {
    const { call, deps } = setup([answer({ ...meal, hidden_fat_question: null }), answer({ matches: [{ i: 0, code: 'C352032' }] })])
    const { status, body } = await call(said('  180 g\nReis "gekocht" '))
    expect(status).toBe(200)
    expect(body.items[0]).toMatchObject({ grams: 180, source: 'bls', source_ref: 'C352032', per100: { kcal: 117 } })
    expect(deps.reserve).toHaveBeenCalledWith('text', 20)
    const [first] = sentTo(deps)
    expect(first).toMatchObject({ model: 'openai/gpt-oss-20b', reasoning_effort: 'low', include_reasoning: false })
    expect(first.messages[1].content).toBe(`Text der Person: "180 g Reis 'gekocht'"`)
  })

  it('nimmt bei einer Marke die geschriebene Menge, nicht die ganze Packung', async () => {
    const drink = (grams: number, confidence: string) => ({ ...can, grams, grams_min: 200, grams_max: 500, confidence, pack: { ...can.pack, amount: null, unit: null } })
    const amount = async (item: object) => {
      const get = vi.fn(async (url: string) => (url.includes('groq') ? answer({ kind: 'food', meal_name: 'Monster', icon: 'drink', items: [item], hidden_fat_question: null }) : new Response(JSON.stringify({ products: shop }))))
      const { call, env } = setup([], { fetch: get as unknown as typeof fetch })
      env.KZ_CONTACT = 'test@example.com'
      const { grams, source, unit } = (await call(said('Monster Rio Punch'))).body.items[0]
      expect([source, unit]).toEqual(['product', 'ml'])
      return grams
    }
    expect(await amount(drink(250, 'high'))).toBe(250)
    // Ohne Menge passt die übliche Packung besser als eine geschätzte Zahl
    expect(await amount(drink(330, 'medium'))).toBe(500)
  })

  it('prüft den Text und nennt ihn auch so', async () => {
    for (const text of ['   ', 7, 'a'.repeat(301)]) {
      const { call, deps } = setup([])
      expect((await call(said(text))).status).toBe(400)
      expect(deps.reserve).not.toHaveBeenCalled()
    }
    const full = await setup([], { reserve: vi.fn(async () => null) }).call(said('ein Apfel'))
    expect(full.body.message).toContain('20 Texte')
    const broken = await setup([answer('kein json'), answer('kein json')]).call(said('ein Apfel'))
    expect(broken.body.message).toBe('Der Text konnte nicht ausgewertet werden.')
  })

  it('schreibt weder Bild noch Ergebnis in die Logs', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    await setup([answer(meal), answer({ matches: [] })]).call()
    await setup([answer(meal), answer({ matches: [] })]).call(said('Hähnchen mit Reis'))
    const text = JSON.stringify(log.mock.calls)
    log.mockRestore()
    expect(text).toContain('qwen')
    expect(text).not.toMatch(/9j|Reis|Hähnchen/)
  })
})

describe('Speisekarte', () => {
  const FRIES: Food = { ...RICE, code: 'K120500', name: 'Pommes frites', kcal: 290, protein: 4.2, carbs: 35, fat: 14.5 }
  const card = { is_menu: true, dishes: [
    { name: 'Wiener Schnitzel mit Pommes', parts: [{ n: 'Schnitzel, paniert, gebraten', g: 180, e: [240, 18, 14, 12] }, { n: 'Pommes frites', g: 180, e: [290, 4, 36, 14] }] },
    { name: 'Currywurst mit Pommes', parts: [{ n: 'Currywurst', g: 200, e: [230, 10, 8, 18] }, { n: 'Pommes frites', g: 150, e: [290, 4, 36, 14] }] },
    { name: 'Kaputt', parts: [{ n: 'Suppe' }] },
  ] }
  it('liest Gerichte ab und rechnet mit der Datenbank, der Rest ist als Schätzung markiert', async () => {
    const { call, deps } = setup([answer(card), answer({ matches: [{ i: 0, code: 'FALSCH' }, { i: 1, code: 'K120500' }] })], { candidates: vi.fn(async ([name]: string[]) => (name.startsWith('Pommes') ? [FRIES] : [])) as unknown as ScanDeps['candidates'] })
    const { status, body } = await call({ mode: 'menu', image: JPEG })
    expect(status).toBe(200)
    expect(body.is_menu).toBe(true)
    expect(body.dishes.map((d: { name: string }) => d.name)).toEqual(['Wiener Schnitzel mit Pommes', 'Currywurst mit Pommes'])
    const [schnitzel, fries] = body.dishes[0].items
    expect(schnitzel).toMatchObject({ source: 'ai_estimate', source_ref: null, grams: 180, per100: { kcal: 240, protein: 18, sugar: null } })
    expect(fries).toMatchObject({ source: 'bls', source_ref: 'K120500', food_name: 'Pommes frites', per100: { kcal: 290, fat: 14.5 } })
    expect(body.dishes[1].items[1]).toMatchObject({ grams: 150, source_ref: 'K120500' })
    // Pommes stehen zweimal auf der Karte, gesucht werden sie einmal
    expect(deps.candidates).toHaveBeenCalledTimes(3)
    expect(deps.reserve).toHaveBeenCalledWith('menu', 8)
  })
  it('meldet ein Foto ohne Speisekarte und verlangt ein Foto', async () => {
    const { call } = setup([answer({ is_menu: false, dishes: [] })])
    expect((await call({ mode: 'menu', image: JPEG })).body).toEqual({ is_menu: false, dishes: [] })
    expect((await call({ mode: 'menu', image: 'nein' })).status).toBe(400)
  })
  it('behält die Karte, wenn die Zuordnung ausfällt', async () => {
    const { call } = setup([answer(card), answer({}, 500)])
    const { body } = await call({ mode: 'menu', image: JPEG })
    expect(body.dishes[0].items.every((i: { source: string }) => i.source === 'ai_estimate')).toBe(true)
  })
})

describe('Einsprechen', () => {
  const SOUND = { type: 'audio/mp4', data: 'A'.repeat(400) }
  const heard = (text: string) => new Response(JSON.stringify({ text }))
  it('schickt die Aufnahme zum Aufschreiben und gibt nur den Text zurück', async () => {
    const { call, deps } = setup([heard(' Zwei Brötchen  mit Käse. ')])
    expect(await call({ mode: 'voice', audio: SOUND })).toEqual({ status: 200, body: { text: 'Zwei Brötchen mit Käse.' } })
    expect(deps.reserve).toHaveBeenCalledWith('voice', 20)
    const [url, init] = (deps.fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]
    expect(url).toBe('https://api.groq.com/openai/v1/audio/transcriptions')
    // Die Art mit Trennzeichen setzt fetch selbst
    expect(init.headers).toEqual({ Authorization: 'Bearer test' })
    const form = init.body as FormData
    expect(Object.fromEntries(['model', 'language', 'response_format'].map((k) => [k, form.get(k)]))).toEqual({ model: 'whisper-large-v3', language: 'de', response_format: 'json' })
    expect(form.get('file')).toMatchObject({ name: 'aufnahme.m4a', type: 'audio/mp4', size: 300 })
  })
  it('erkennt Stille', async () => {
    const { call } = setup([heard('Vielen Dank fürs Zuschauen.'), heard('...'), heard('Zwei Brötchen mit Käse, 200 Gramm Skyr, ein Döner mit allem, eine Cola Zero und ein halber Liter Apfelschorle.')])
    for (let i = 0; i < 3; i++) expect((await call({ mode: 'voice', audio: SOUND })).body).toEqual({ text: '' })
  })
  it('lehnt Fremdes und zu Langes ab, ohne einen Versuch zu zählen', async () => {
    const { call, deps } = setup([])
    for (const audio of [null, 'x', { type: 'text/html', data: SOUND.data }, { type: 'audio/mp4', data: '' }, { type: 'audio/mp4', data: '<script>'.repeat(60) }]) expect((await call({ mode: 'voice', audio })).status).toBe(400)
    expect((await call({ mode: 'voice', audio: { type: 'audio/webm', data: 'A'.repeat(4_400_000) } })).status).toBe(413)
    expect(deps.reserve).not.toHaveBeenCalled()
  })
  it('sagt, wenn das Tageslimit erreicht oder der Dienst überlastet ist', async () => {
    const full = setup([], { reserve: async () => null })
    expect((await full.call({ mode: 'voice', audio: SOUND })).body.message).toBe('Du hast heute schon 20 Aufnahmen ausgewertet. Morgen geht es weiter.')
    const { call, deps } = setup([answer({ error: { message: 'Rate limit' } }, 429, { 'retry-after': '7' })])
    expect(await call({ mode: 'voice', audio: SOUND })).toMatchObject({ status: 429, body: { error: 'busy', retry_after: 7 } })
    expect(deps.release).toHaveBeenCalledWith(7)
  })

  it('liest Schritte, Puls und Kalorien von einem Bildschirmfoto ab, mit eigenem Tageslimit', async () => {
    const { call, deps } = setup([answer({ is_health: true, steps: 8432, active_kcal: 412, total_kcal: null, pulse: 64 })])
    const { status, body } = await call({ mode: 'move', image: JPEG })
    expect([status, body]).toEqual([200, { is_health: true, steps: 8432, active_kcal: 412, total_kcal: null, pulse: 64 }])
    expect(deps.reserve).toHaveBeenCalledWith('move', 6)
    expect(deps.candidates).not.toHaveBeenCalled()
  })
  it('versteht deutsche Tausenderpunkte und verwirft Unsinn', async () => {
    const read = async (content: object) => (await setup([answer(content)]).call({ mode: 'move', image: JPEG })).body
    expect(await read({ is_health: true, steps: 8.432, active_kcal: '1.105', total_kcal: 2.4, pulse: 64.4 })).toMatchObject({ steps: 8432, active_kcal: 1105, total_kcal: 2400, pulse: 64 })
    expect(await read({ is_health: true, steps: '12.05', active_kcal: 45.3, total_kcal: -5, pulse: 700 })).toMatchObject({ steps: 12050, active_kcal: 45, total_kcal: null, pulse: null })
    expect(await read({ is_health: true, steps: null, active_kcal: null, total_kcal: null, pulse: 3 })).toMatchObject({ is_health: false })
    expect(await read({ is_health: false, steps: 100, active_kcal: 5, total_kcal: 5, pulse: 70 })).toEqual({ is_health: false, steps: null, active_kcal: null, total_kcal: null, pulse: null })
  })
  it('sagt, wenn das Limit für Bildschirmfotos erreicht ist', async () => {
    const { call } = setup([], { reserve: vi.fn(async () => null) })
    expect((await call({ mode: 'move', image: JPEG })).body.message).toBe('Du hast heute schon 6 Bildschirmfotos ausgewertet. Morgen geht es weiter.')
  })
})
