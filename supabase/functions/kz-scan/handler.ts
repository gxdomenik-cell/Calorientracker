import { fail, json, missingSecret, notMember } from '../_shared/http.ts'
import { type AiConfig, AiError, analyzeImage, matchFoods, type Mode } from './ai.ts'
import { parseLabel, parseMatches, parseMeal, type Per100, type VisionMeal } from './schema.ts'

export type Food = { code: string; name: string } & Per100

export interface ScanDeps {
  env: (name: string) => string | undefined
  isMember: () => Promise<boolean>
  reserve: (mode: Mode, limit: number) => Promise<number | null>
  release: (id: number) => Promise<void>
  candidates: (terms: string[]) => Promise<Food[]>
  fetch: typeof fetch
  timeoutMs?: number
}

const MAX_BYTES = 3 * 1024 * 1024

function checkImage(image: unknown): 'ok' | 'type' | 'size' {
  if (typeof image !== 'string' || !image.startsWith('/9j/') || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) return 'type'
  return (image.length * 3) / 4 > MAX_BYTES ? 'size' : 'ok'
}

async function withFoods(meal: VisionMeal, cfg: AiConfig, deps: ScanDeps) {
  let candidates: Food[][] = meal.items.map(() => [])
  let codes: (string | null)[] = meal.items.map(() => null)
  try {
    candidates = await Promise.all(meal.items.map((item) => deps.candidates(item.search_terms)))
    if (candidates.some((c) => c.length > 0)) {
      const raw = await matchFoods(cfg, meal.items.map((item, i) => ({ name: item.name, candidates: candidates[i] })))
      codes = parseMatches(raw, candidates.map((list) => list.map((f) => f.code)))
    }
  } catch {
    // Ohne Zuordnung bleiben die Schätzwerte, in der App sichtbar markiert
  }
  return meal.items.map(({ est, search_terms: _terms, ...item }, i) => {
    const food = candidates[i].find((f) => f.code === codes[i])
    if (!food) return { ...item, source: 'ai_estimate', source_ref: null, food_name: null, per100: est }
    const { code, name, kcal, protein, carbs, fat, sugar, fiber, sat_fat, salt } = food
    return { ...item, source: 'bls', source_ref: code, food_name: name, per100: { kcal, protein, carbs, fat, sugar, fiber, sat_fat, salt } }
  })
}

export async function handleScan(req: Request, deps: ScanDeps): Promise<Response> {
  if (!(await deps.isMember())) return notMember()
  const key = deps.env('GROQ_API_KEY')
  if (!key) return missingSecret('GROQ_API_KEY')

  const body = await req.json().catch(() => null)
  const mode: unknown = body?.mode
  if (mode !== 'meal' && mode !== 'label') return fail(400, 'mode', 'Diese Anfrage ist ungültig.')
  const image = checkImage(body?.image)
  if (image === 'type') return fail(400, 'image', 'Das Foto konnte nicht gelesen werden.')
  if (image === 'size') return fail(413, 'image_size', 'Das Foto ist zu groß.')
  const hint = typeof body.hint === 'string' ? body.hint.replace(/\s+/g, ' ').trim() : ''
  if (hint.length > 300) return fail(400, 'hint', 'Der Hinweis darf höchstens 300 Zeichen haben.')

  const limit = Number(deps.env('KZ_MAX_SCANS')) || 8
  const reservation = await deps.reserve(mode, limit)
  if (reservation === null) return fail(429, 'daily_limit', `Du hast heute schon ${limit} Fotos ausgewertet. Morgen geht es weiter.`)

  const cfg: AiConfig = {
    key, fetch: deps.fetch, timeoutMs: deps.timeoutMs,
    visionModel: deps.env('KZ_MODEL_VISION'), matchModel: deps.env('KZ_MODEL_MATCH'),
  }
  try {
    if (mode === 'label') return json(await analyzeImage(cfg, mode, body.image, hint, parseLabel))
    const meal = await analyzeImage(cfg, mode, body.image, hint, parseMeal)
    return json({ ...meal, items: await withFoods(meal, cfg, deps) })
  } catch (e) {
    const kind = e instanceof AiError ? e.kind : 'server'
    // Hat die KI das Foto gar nicht angenommen, zählt der Versuch nicht
    if (kind !== 'invalid' && kind !== 'timeout') await deps.release(reservation)
    if (kind === 'minute') return fail(429, 'busy', 'Gerade ist viel los.', { retry_after: (e as AiError).retryAfter })
    if (kind === 'day') return fail(429, 'ai_day_limit', 'Für heute sind alle kostenlosen Foto-Auswertungen verbraucht.')
    if (kind === 'timeout') return fail(504, 'ai_timeout', 'Die Auswertung hat zu lange gedauert.')
    if (kind === 'invalid') return fail(502, 'ai_invalid', 'Das Foto konnte nicht ausgewertet werden.')
    return fail(502, 'ai_error', 'Die Foto-Auswertung ist gerade nicht erreichbar.')
  }
}
