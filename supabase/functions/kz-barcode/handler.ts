import { fail, json, missingSecret, notMember } from '../_shared/http.ts'

export interface BarcodeDeps {
  env: (name: string) => string | undefined
  isMember: () => Promise<boolean>
  fetch: typeof fetch
}

const FIELDS = 'code,product_name,product_name_de,generic_name_de,brands,product_quantity_unit,serving_quantity,serving_quantity_unit,nutrition,nutriments'
const NUTRIENTS = {
  protein: 'proteins', carbs: 'carbohydrates', fat: 'fat', sugar: 'sugars', fiber: 'fiber', sat_fat: 'saturated-fat', salt: 'salt',
} as const

type Json = Record<string, unknown>
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {})
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/** Prüfziffer nach GS1, gilt für 8 bis 14 Stellen. */
export function validGtin(code: string): boolean {
  if (!/^\d{8,14}$/.test(code)) return false
  let sum = 0
  for (let i = code.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) sum += Number(code[i]) * weight
  return (10 - (sum % 10)) % 10 === Number(code[code.length - 1])
}

function num(v: unknown, max: number): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null
}

/** Wandelt eine Antwort von Open Food Facts in Werte je 100 g oder 100 ml um. Fehlendes bleibt null. */
export function normalizeProduct(barcode: string, product: Json) {
  const set = obj(obj(product.nutrition).aggregated_set)
  const nutrients = obj(set.nutrients)
  const old = obj(product.nutriments)
  const isNew = Object.keys(nutrients).length > 0

  const read = (key: string, max: number) => {
    if (!isNew) return num(old[`${key}_100g`], max)
    const entry = obj(nutrients[key])
    // Schätzungen aus der Zutatenliste sind keine Angaben der Packung
    return entry.source === 'estimate' ? null : num(entry.value, max)
  }

  let kcal = read('energy-kcal', 900)
  if (kcal === null) {
    const kj = read('energy-kj', 3800) ?? read('energy', 3800)
    if (kj !== null) kcal = kj / 4.184
  }
  const values = Object.fromEntries(
    Object.entries(NUTRIENTS).map(([ours, theirs]) => [ours, read(theirs, 100)]),
  ) as Record<keyof typeof NUTRIENTS, number | null>

  const units = [set.per === '100ml' ? 'ml' : '', text(product.serving_quantity_unit), text(product.product_quantity_unit)]
  const serving = num(product.serving_quantity, 5000)
  const brands = Array.isArray(product.brands) ? text(product.brands[0]) : text(product.brands).split(',')[0].trim()
  return {
    barcode,
    name: (text(product.product_name_de) || text(product.product_name) || text(product.generic_name_de) || 'Unbenanntes Produkt').slice(0, 120),
    brand: brands.slice(0, 80) || null,
    base_unit: units.find((u) => u === 'g' || u === 'ml') === 'ml' ? 'ml' : 'g',
    serving: serving && serving > 0 ? serving : null,
    kcal,
    ...values,
    prepared: set.preparation === 'prepared',
  }
}

export async function handleBarcode(req: Request, deps: BarcodeDeps): Promise<Response> {
  if (!(await deps.isMember())) return notMember()
  const contact = deps.env('KZ_CONTACT')
  if (!contact) return missingSecret('KZ_CONTACT')
  const body = await req.json().catch(() => null)
  const barcode = text(body?.barcode)
  if (!validGtin(barcode)) return fail(400, 'barcode', 'Diese Nummer ist kein gültiger Barcode.')

  let res: Response
  try {
    res = await deps.fetch(`https://world.openfoodfacts.org/api/v3.6/product/${barcode}?fields=${FIELDS}`, {
      headers: { 'User-Agent': `Kalorienzaehler/1.0 (${contact})`, Accept: 'application/json' },
      signal: AbortSignal.timeout(12_000),
    })
  } catch {
    return fail(504, 'off_timeout', 'Die Produktdatenbank antwortet gerade nicht.')
  }
  if (res.status === 404) return json({ found: false })
  if (res.status === 429 || res.status === 503)
    return fail(429, 'off_busy', 'Die Produktdatenbank ist gerade ausgelastet. Bitte warte eine Minute.', { retry_after: 60 })
  if (!res.ok) return fail(502, 'off_error', 'Die Produktdatenbank antwortet gerade nicht.')
  const data = obj(await res.json().catch(() => null))
  if (Object.keys(obj(data.product)).length === 0) return json({ found: false })
  return json({ found: true, product: normalizeProduct(barcode, obj(data.product)) })
}
