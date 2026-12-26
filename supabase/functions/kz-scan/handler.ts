import { fail, json, missingSecret, notMember } from '../_shared/http.ts'
import { type AiConfig, AiError, analyzeImage, analyzeText, matchFoods, type Mode, transcribe } from './ai.ts'
import { type Product, rankProducts, searchProducts, searchTexts } from '../_shared/off.ts'
import { type MenuCard, parseLabel, parseMatches, parseMeal, parseMenu, parseMove, type Per100, type VisionItem, type VisionMeal } from './schema.ts'

export type Food = { code: string; name: string } & Per100

export interface ScanDeps {
  env: (name: string) => string | undefined
  isMember: () => Promise<boolean>
  reserve: (mode: Mode, limit: number) => Promise<number | null>
  release: (id: number) => Promise<void>
  candidates: (terms: string[]) => Promise<Food[]>
  /** Produkte, die die Person schon einmal erfasst hat. */
  own: () => Promise<Product[]>
  /** Bekannte Markenprodukte aus der eigenen Datenbank. */
  catalog: (query: string) => Promise<Product[]>
  fetch: typeof fetch
  timeoutMs?: number
}

const MAX_BYTES = 3 * 1024 * 1024
const clean = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')

function checkImage(image: unknown): 'ok' | 'type' | 'size' {
  if (typeof image !== 'string' || !image.startsWith('/9j/') || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) return 'type'
  return (image.length * 3) / 4 > MAX_BYTES ? 'size' : 'ok'
}

/** Was iPhone und Android aufnehmen. */
const AUDIO: Record<string, string> = { 'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/ogg': 'ogg' }
function audioOf(audio: unknown): { blob: Blob; name: string } | 'type' | 'size' {
  const { type, data } = (audio ?? {}) as { type?: unknown; data?: unknown }
  const ending = typeof type === 'string' ? AUDIO[type] : undefined
  if (!ending || typeof data !== 'string' || data.length < 200 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return 'type'
  if ((data.length * 3) / 4 > MAX_BYTES) return 'size'
  return { blob: new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: type as string }), name: `aufnahme.${ending}` }
}

/** Sucht ein verpacktes Produkt: im eigenen Bestand, in der Markenliste, dann bei Open Food Facts, dort genau und dann gröber. */
async function findPacked(pack: NonNullable<VisionItem['pack']>, own: Product[], deps: ScanDeps): Promise<{ list: Product[]; sure: boolean }> {
  const contact = deps.env('KZ_CONTACT')
  // Bei Getränken fehlt in der Datenbank oft die Einheit
  const rank = (list: Product[]) => {
    const ranked = rankProducts(pack, list)
    return pack.unit === 'ml' ? { ...ranked, list: ranked.list.map((p) => ({ ...p, base_unit: 'ml' as const })) } : ranked
  }
  let found = own
  let ranked = rankProducts(pack, own)
  if (ranked.sure) return ranked
  const queries = searchTexts(pack)
  const add = (list: Product[]) => { found = [...found, ...list.filter((p) => !found.some((f) => f.barcode === p.barcode))] }
  const listed = queries.length ? await deps.catalog(queries[0]).catch(() => []) : []
  add(listed)
  // Eine andere Sorte derselben Marke aus dem eigenen Bestand allein wäre irreführend
  ranked = listed.length ? rank(found) : { list: [], sure: false }
  if (!contact || ranked.sure) return ranked
  let failed = 0
  for (const query of queries) {
    try {
      add(await searchProducts(deps.fetch, contact, query))
    } catch {
      // Suche überlastet: noch einmal gröber versuchen, dann mit dem arbeiten, was da ist
      if (++failed > 1) break
      continue
    }
    ranked = rank(found)
    if (ranked.sure || ranked.list.length >= 5) break
  }
  return ranked
}

/** Auf einem Foto zählt der Aufdruck. Im Text zählt, was die Person schreibt: „ein Glas Cola“ ist nicht die ganze Flasche. */
function amountOf(item: VisionItem, p: Product | undefined, typed: boolean) {
  if (!typed) return item.pack?.amount ?? p?.size ?? item.grams
  const size = p?.size ?? 0
  return item.confidence !== 'high' && size >= item.grams_min && size <= item.grams_max ? size : item.grams
}

async function withFoods(meal: VisionMeal, cfg: AiConfig, deps: ScanDeps, typed = false) {
  const own = meal.items.some((i) => i.pack) ? await deps.own().catch(() => []) : []
  const packed = await Promise.all(meal.items.map((item, i) => (item.pack && i < 3 ? findPacked(item.pack, own, deps) : null)))
  const open = meal.items.map((_, i) => !packed[i]?.list.length)
  let candidates: Food[][] = meal.items.map(() => [])
  let codes: (string | null)[] = meal.items.map(() => null)
  try {
    candidates = await Promise.all(meal.items.map((item, i) => (open[i] ? deps.candidates(item.search_terms) : [])))
    if (candidates.some((c) => c.length > 0)) {
      const raw = await matchFoods(cfg, meal.items.map((item, i) => ({ name: item.name, candidates: candidates[i] })))
      codes = parseMatches(raw, candidates.map((list) => list.map((f) => f.code)))
    }
  } catch {
    // Ohne Zuordnung bleiben die Schätzwerte, in der App sichtbar markiert
  }
  return meal.items.map((item, i) => {
    const { est, search_terms: _terms, pack, ...rest } = item
    const found = packed[i]
    if (found?.list.length) {
      const [p] = found.list
      const amount = amountOf(item, p, typed)
      const { kcal, protein, carbs, fat, sugar, fiber, sat_fat, salt } = p
      return {
        ...rest, grams: amount, grams_min: amount, grams_max: amount, unit: p.base_unit, source: 'product', source_ref: p.barcode,
        food_name: p.brand && !p.name.toLowerCase().includes(p.brand.toLowerCase()) ? `${p.name} (${p.brand})` : p.name,
        per100: { kcal, protein, carbs, fat, sugar, fiber, sat_fat, salt }, sure: found.sure, products: found.list.map(({ tags: _tags, ...rest }) => rest),
      }
    }
    const unit = pack?.unit ?? 'g'
    const amount = pack ? { grams: amountOf(item, undefined, typed) } : {}
    const seen = pack ? [pack.brand, pack.product].filter(Boolean).join(' ') : ''
    const food = candidates[i].find((f) => f.code === codes[i])
    if (!food) return { ...rest, ...amount, name: seen || rest.name, unit, source: 'ai_estimate', source_ref: null, food_name: null, per100: est }
    const { code, name, kcal, protein, carbs, fat, sugar, fiber, sat_fat, salt } = food
    return { ...rest, ...amount, unit, source: 'bls', source_ref: code, food_name: name, per100: { kcal, protein, carbs, fat, sugar, fiber, sat_fat, salt } }
  })
}

/** Gibt jedem Bestandteil der Karte die Werte aus der Datenbank. Pommes stehen bei vielen Gerichten, gesucht werden sie nur einmal. */
async function priced({ is_menu, dishes }: MenuCard, cfg: AiConfig, deps: ScanDeps) {
  const names = [...new Set(dishes.flatMap((d) => d.parts.map((p) => p.name)))].slice(0, 45)
  const foods = new Map<string, Food>()
  try {
    const candidates = await Promise.all(names.map(async (name) => (await deps.candidates([name])).slice(0, 5)))
    const raw = await matchFoods(cfg, names.map((name, i) => ({ name, candidates: candidates[i] })))
    parseMatches(raw, candidates.map((list) => list.map((f) => f.code))).forEach((code, i) => {
      const food = candidates[i].find((f) => f.code === code)
      if (food) foods.set(names[i], food)
    })
  } catch {
    // Ohne Zuordnung bleiben die Schätzwerte, in der App sichtbar markiert
  }
  return {
    is_menu,
    dishes: dishes.map(({ name, parts }) => ({
      name,
      items: parts.map(({ name, grams, est }) => {
        const range = { grams, grams_min: Math.round(grams * 0.75), grams_max: Math.round(grams * 1.3), confidence: 'low', unit: 'g' }
        const food = foods.get(name)
        if (!food) return { name, food_name: null, ...range, source: 'ai_estimate', source_ref: null, per100: est }
        const { code, name: food_name, kcal, protein, carbs, fat, sugar, fiber, sat_fat, salt } = food
        return { name, food_name, ...range, source: 'bls', source_ref: code, per100: { kcal, protein, carbs, fat, sugar, fiber, sat_fat, salt } }
      }),
    })),
  }
}

/** Wie eine Art der Auswertung heißt und wie oft am Tag sie geht. Aufnahmen und Texte haben ihr eigenes Tageslimit. */
const KINDS: Record<Mode, { many: string; one: string; all: string; limit: [name: string, standard: number] }> = {
  meal: { many: 'Fotos', one: 'Das Foto', all: 'Foto-Auswertungen', limit: ['KZ_MAX_SCANS', 8] },
  label: { many: 'Fotos', one: 'Das Foto', all: 'Foto-Auswertungen', limit: ['KZ_MAX_SCANS', 8] },
  menu: { many: 'Fotos', one: 'Die Speisekarte', all: 'Foto-Auswertungen', limit: ['KZ_MAX_SCANS', 8] },
  text: { many: 'Texte', one: 'Der Text', all: 'Text-Auswertungen', limit: ['KZ_MAX_TEXTS', 20] },
  move: { many: 'Bildschirmfotos', one: 'Das Bild', all: 'Foto-Auswertungen', limit: ['KZ_MAX_MOVES', 6] },
  voice: { many: 'Aufnahmen', one: 'Die Aufnahme', all: 'Sprach-Auswertungen', limit: ['KZ_MAX_TEXTS', 20] },
}

export async function handleScan(req: Request, deps: ScanDeps): Promise<Response> {
  if (!(await deps.isMember())) return notMember()
  const key = deps.env('GROQ_API_KEY')
  if (!key) return missingSecret('GROQ_API_KEY')

  const body = await req.json().catch(() => null)
  const mode = (Object.keys(KINDS) as Mode[]).find((m) => m === body?.mode)
  if (!mode) return fail(400, 'mode', 'Diese Anfrage ist ungültig.')
  const audio = mode === 'voice' ? audioOf(body?.audio) : null
  const text = clean(body?.text)
  const hint = clean(body?.hint)
  if (mode === 'text') {
    if (!text) return fail(400, 'text', 'Bitte schreib auf, was es gab.')
    if (text.length > 300) return fail(400, 'text', 'Bitte höchstens 300 Zeichen.')
  } else if (audio) {
    if (audio === 'type') return fail(400, 'audio', 'Die Aufnahme konnte nicht gelesen werden.')
    if (audio === 'size') return fail(413, 'audio_size', 'Die Aufnahme ist zu lang.')
  } else {
    const image = checkImage(body?.image)
    if (image === 'type') return fail(400, 'image', 'Das Foto konnte nicht gelesen werden.')
    if (image === 'size') return fail(413, 'image_size', 'Das Foto ist zu groß.')
    if (hint.length > 300) return fail(400, 'hint', 'Der Hinweis darf höchstens 300 Zeichen haben.')
  }

  const { many, one, all, limit: [setting, standard] } = KINDS[mode]
  const limit = Number(deps.env(setting)) || standard
  const reservation = await deps.reserve(mode, limit)
  if (reservation === null) return fail(429, 'daily_limit', `Du hast heute schon ${limit} ${many} ausgewertet. Morgen geht es weiter.`)

  const cfg: AiConfig = {
    key, fetch: deps.fetch, timeoutMs: deps.timeoutMs,
    visionModel: deps.env('KZ_MODEL_VISION'), matchModel: deps.env('KZ_MODEL_MATCH'), voiceModel: deps.env('KZ_MODEL_VOICE'),
  }
  try {
    if (audio && typeof audio === 'object') return json({ text: await transcribe(cfg, audio.blob, audio.name) })
    if (mode === 'menu') return json(await priced(await analyzeImage(cfg, mode, body.image, '', parseMenu), cfg, deps))
    if (mode === 'move') return json(await analyzeImage(cfg, mode, body.image, '', parseMove))
    if (mode === 'text') {
      const meal = await analyzeText(cfg, text, parseMeal)
      return json({ ...meal, items: await withFoods(meal, cfg, deps, true) })
    }
    if (mode === 'label') return json(await analyzeImage(cfg, mode, body.image, hint, parseLabel))
    const meal = await analyzeImage(cfg, 'meal', body.image, hint, parseMeal)
    // Eine fotografierte Nährwerttabelle wird gleich richtig abgelesen
    if (meal.kind === 'label') return json({ ...meal, label: await analyzeImage(cfg, 'label', body.image, '', parseLabel) })
    return json({ ...meal, items: await withFoods(meal, cfg, deps) })
  } catch (e) {
    const kind = e instanceof AiError ? e.kind : 'server'
    // Hat die KI gar nichts angenommen, zählt der Versuch nicht
    if (kind !== 'invalid' && kind !== 'timeout') await deps.release(reservation)
    if (kind === 'minute') return fail(429, 'busy', 'Gerade ist viel los.', { retry_after: (e as AiError).retryAfter })
    if (kind === 'day') return fail(429, 'ai_day_limit', `Für heute sind alle kostenlosen ${all} verbraucht.`)
    if (kind === 'timeout') return fail(504, 'ai_timeout', 'Die Auswertung hat zu lange gedauert.')
    if (kind === 'invalid') return fail(502, 'ai_invalid', `${one} konnte nicht ausgewertet werden.`)
    return fail(502, 'ai_error', 'Die Auswertung ist gerade nicht erreichbar.')
  }
}
