// Prüft alles, was vom Modell kommt. Ungültiges wird nie weitergegeben.
export const ICONS = ['bowl', 'bread', 'fruit', 'vegetable', 'meat', 'fish', 'egg', 'dairy', 'pasta_rice', 'soup', 'salad',
  'fastfood', 'sweet', 'nuts', 'drink', 'other'] as const

export interface Per100 {
  kcal: number | null; protein: number | null; carbs: number | null; fat: number | null
  sugar: number | null; fiber: number | null; sat_fat: number | null; salt: number | null
}
export interface VisionItem {
  name: string; search_terms: string[]
  grams: number; grams_min: number; grams_max: number
  confidence: 'low' | 'medium' | 'high'
  est: Per100 | null
  pack: { brand: string; product: string; text: string; amount: number | null; unit: 'g' | 'ml' } | null
}
export interface VisionMeal {
  kind: 'food' | 'label' | 'none'; is_food: boolean; meal_name: string; icon: (typeof ICONS)[number]; items: VisionItem[]; hidden_fat_question: string | null
}

export class InvalidAnswer extends Error {}

type Json = Record<string, unknown>
const obj = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {})
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

function num(v: unknown, min: number, max: number): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v.replace(',', '.')) : NaN
  return Number.isFinite(n) && n >= min && n <= max ? n : null
}

/** Findet das JSON-Objekt auch dann, wenn das Modell Text davor oder danach schreibt. */
export function parseJson(content: unknown): Json {
  if (typeof content !== 'string') throw new InvalidAnswer('leer')
  const clean = content.replace(/<think>[\s\S]*?<\/think>/g, '')
  const start = clean.indexOf('{')
  const end = clean.lastIndexOf('}')
  if (start < 0 || end <= start) throw new InvalidAnswer('kein JSON')
  try {
    return obj(JSON.parse(clean.slice(start, end + 1)))
  } catch {
    throw new InvalidAnswer('kaputtes JSON')
  }
}

function per100(v: unknown): Per100 | null {
  const o = obj(v)
  const kcal = num(o.kcal, 0, 900)
  if (kcal === null) return null
  const macro = (k: string) => num(o[k], 0, 100)
  return {
    kcal, protein: macro('protein'), carbs: macro('carbs'), fat: macro('fat'),
    sugar: macro('sugar'), fiber: macro('fiber'), sat_fat: macro('sat_fat'), salt: macro('salt'),
  }
}

function parsePack(v: unknown, drink: boolean): VisionItem['pack'] {
  const o = obj(v)
  const brand = text(o.brand, 60)
  const product = text(o.product, 80)
  if (!brand && !product) return null
  return { brand, product, text: text(o.text, 200), amount: num(o.amount, 1, 3000), unit: o.unit === 'ml' || drink ? 'ml' : 'g' }
}

export function parseMeal(raw: Json): VisionMeal {
  const kind = (['food', 'label', 'none'] as const).find((k) => k === raw.kind)
  if (!kind || !Array.isArray(raw.items)) throw new InvalidAnswer('Felder fehlen')
  const icon = ICONS.find((i) => i === raw.icon) ?? 'other'
  // Ist keine Menge aufgedruckt, fehlt oft auch die Einheit
  const drink = icon === 'drink' && raw.items.length === 1
  const items = kind === 'food' ? raw.items.slice(0, 20).map((entry): VisionItem => {
    const o = obj(entry)
    const name = text(o.name, 80)
    const grams = num(o.grams, 1, 3000)
    if (!name || grams === null) throw new InvalidAnswer('Zutat unvollständig')
    const terms = Array.isArray(o.search_terms) ? o.search_terms.map((t) => text(t, 80)).filter(Boolean) : []
    return {
      name,
      search_terms: [...new Set([name, ...terms])].slice(0, 5),
      grams,
      grams_min: Math.min(num(o.grams_min, 1, 3000) ?? grams, grams),
      grams_max: Math.max(num(o.grams_max, 1, 3000) ?? grams, grams),
      confidence: (['low', 'medium', 'high'] as const).find((c) => c === o.confidence) ?? 'low',
      est: per100(o.est_per_100g),
      pack: parsePack(o.pack, drink),
    }
  }) : []
  return {
    kind: kind === 'food' && items.length === 0 ? 'none' : kind,
    is_food: items.length > 0,
    meal_name: text(raw.meal_name, 40) || 'Mahlzeit',
    icon,
    items,
    hidden_fat_question: text(raw.hidden_fat_question, 140) || null,
  }
}

export function parseLabel(raw: Json) {
  if (typeof raw.is_label !== 'boolean') throw new InvalidAnswer('Felder fehlen')
  const macro = (k: string) => num(raw[k], 0, 100)
  const kj = num(raw.kj, 0, 3800)
  const kcal = num(raw.kcal, 0, 900) ?? (kj === null ? null : kj / 4.184)
  return {
    is_label: raw.is_label,
    name: text(raw.name, 120) || null,
    brand: text(raw.brand, 80) || null,
    base_unit: raw.base_unit === 'ml' ? ('ml' as const) : ('g' as const),
    kcal, protein: macro('protein'), carbs: macro('carbs'), fat: macro('fat'),
    sugar: macro('sugar'), fiber: macro('fiber'), sat_fat: macro('sat_fat'), salt: macro('salt'),
  }
}

export interface MenuPart { name: string; grams: number; est: Per100 | null }
export interface MenuCard { is_menu: boolean; dishes: { name: string; parts: MenuPart[] }[] }
/** Unvollständige Gerichte fallen weg, der Rest der Karte bleibt nutzbar. */
export function parseMenu(raw: Json): MenuCard {
  if (typeof raw.is_menu !== 'boolean' || !Array.isArray(raw.dishes)) throw new InvalidAnswer('Felder fehlen')
  const dishes = raw.is_menu ? raw.dishes.slice(0, 24).flatMap((entry) => {
    const o = obj(entry)
    const name = text(o.name, 80)
    const list = Array.isArray(o.parts) ? o.parts.slice(0, 5) : []
    const parts = list.flatMap((p): MenuPart[] => {
      const { n, g, e } = obj(p)
      const [part, grams] = [text(n, 80), num(g, 1, 3000)]
      const [kcal, protein, carbs, fat] = Array.isArray(e) ? e : []
      return part && grams !== null ? [{ name: part, grams, est: per100({ kcal, protein, carbs, fat }) }] : []
    })
    return name && parts.length > 0 && parts.length === list.length ? [{ name, parts }] : []
  }) : []
  return { is_menu: dishes.length > 0, dishes }
}

/** Schritte, Puls und Kalorien von einem Bildschirmfoto. */
export function parseMove(raw: Json) {
  if (typeof raw.is_health !== 'boolean') throw new InvalidAnswer('Felder fehlen')
  const whole = (k: string, min: number, max: number) => {
    const n = num(raw[k], 0, max)
    if (n === null) return null
    // „8.432“ heißt im Deutschen achttausend, das Modell schreibt es manchmal so ab
    const real = Math.round(!Number.isInteger(n) && n < 100 && n * 1000 <= max ? n * 1000 : n)
    return real >= min ? real : null
  }
  const none = { steps: null, pulse: null, active_kcal: null, total_kcal: null }
  const found = raw.is_health ? { steps: whole('steps', 0, 200_000), pulse: whole('pulse', 20, 250), active_kcal: whole('active_kcal', 0, 9_000), total_kcal: whole('total_kcal', 1, 15_000) } : none
  return { is_health: Object.values(found).some((n) => n !== null), ...found }
}

/** Nimmt nur Codes an, die dem Modell für genau dieses Lebensmittel angeboten wurden. */
export function parseMatches(raw: Json, offered: string[][]): (string | null)[] {
  if (!Array.isArray(raw.matches)) throw new InvalidAnswer('Felder fehlen')
  const result: (string | null)[] = offered.map(() => null)
  for (const entry of raw.matches) {
    const { i, code } = obj(entry)
    if (typeof i === 'number' && typeof code === 'string' && offered[i]?.includes(code)) result[i] = code
  }
  return result
}
