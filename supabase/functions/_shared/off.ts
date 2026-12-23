// Open Food Facts: Werte vereinheitlichen, nach Namen suchen, die richtige Sorte finden.
type Json = Record<string, unknown>
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {})
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

const NUTRIENTS = {
  protein: 'proteins', carbs: 'carbohydrates', fat: 'fat', sugar: 'sugars', fiber: 'fiber', sat_fat: 'saturated-fat', salt: 'salt',
} as const
export const OFF = 'https://world.openfoodfacts.org'
const IMAGES = 'https://images.openfoodfacts.org/'
export const PRODUCT_FIELDS = 'code,product_name,product_name_de,generic_name_de,brands,product_quantity,product_quantity_unit,serving_quantity,serving_quantity_unit,nutrition,nutriments,image_front_small_url'
export const offHeaders = (contact: string) => ({ 'User-Agent': `Kalorienzaehler/1.0 (${contact})`, Accept: 'application/json' })

function num(v: unknown, max: number): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null
}

/** "PUNCH MONSTER" wird zu "Punch Monster". Kurze Marken wie "MÜ" oder "K-CLASSIC" bleiben. */
const calm = (s: string) => (s.length > 5 && /\p{Lu}{4}/u.test(s) && s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[^\p{L}])\p{L}/gu, (m) => m.toUpperCase()) : s)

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
  const size = num(product.product_quantity, 5000)
  const brands = (Array.isArray(product.brands) ? text(product.brands[0]) : text(product.brands).split(',')[0]).replace(/^[a-z]{2}:/, '').trim()
  const image = text(product.image_front_small_url)
  return {
    barcode,
    name: calm(text(product.product_name_de) || text(product.product_name) || text(product.generic_name_de) || 'Unbenanntes Produkt').slice(0, 120),
    brand: calm(brands).slice(0, 80) || null,
    base_unit: units.find((u) => u === 'g' || u === 'ml') === 'ml' ? ('ml' as const) : ('g' as const),
    serving: serving && serving > 0 ? serving : null,
    size: size && size > 0 ? size : null,
    image: image.startsWith(IMAGES) && image.length <= 300 ? image : null,
    kcal,
    ...values,
    prepared: set.preparation === 'prepared',
  }
}
/** own: stammt aus dem eigenen Bestand der Person. tags: deutsche Warengruppe, etwa „schokolade“. */
export type Product = ReturnType<typeof normalizeProduct> & { own?: boolean; tags?: string }

export interface Seen { brand: string; product: string; text: string; amount: number | null }

const words = (s: string) => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replaceAll('ß', 'ss').split(/[^a-z0-9]+/).filter((w) => w.length > 1)
/** Sagen nichts über die Sorte aus. */
const GENERIC = new Set(['energy', 'drink', 'drinks', 'getrank', 'the', 'and', 'und', 'mit', 'der', 'die', 'das', 'original', 'company', 'gmbh', 'marke', 'produkt', 'ml', 'neu', 'new', 'von', 'taste', 'geschmack', 'flavour', 'flavor'])
/** Mengen wie 250 oder 300ml. */
const NUMBER = /^\d+(ml|cl|l|g|kg)?$/
/** Mit oder ohne Zucker ist der größte Unterschied zwischen zwei Sorten. */
const DIET = /\b(zero|ultra|light|lite|diet|zuckerfrei|sugarfree|sugar free|no sugar|ohne zucker|absolutely)\b/

function same(a: string, b: string): number {
  if (a === b) return 1
  if (Math.min(a.length, b.length) < 4) return 0
  if (a.startsWith(b) || b.startsWith(a)) return 0.8
  if (Math.abs(a.length - b.length) > 1) return 0
  // Ein Buchstabe falsch gelesen
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const rest = (x: number, y: number) => a.slice(i + x) === b.slice(i + y)
  return rest(1, 1) || rest(1, 0) || rest(0, 1) ? 0.75 : 0
}
const best = (word: string, list: string[]) => list.reduce((m, w) => Math.max(m, same(word, w)), 0)

/** Von genau nach grob, damit auch halb gelesene Sorten Treffer liefern. */
export function searchTexts(seen: Seen): string[] {
  const brand = words(seen.brand).filter((w) => !GENERIC.has(w)).slice(0, 2)
  const kind = words(seen.product).filter((w) => !GENERIC.has(w) && !brand.includes(w)).slice(0, 4)
  const core = kind.filter((w) => !DIET.test(w) && w !== 'sugar' && w !== 'zucker')
  const rough = kind.length > 1 ? [...core.slice(-1), ...core.slice(0, 1)].map((w) => [...brand, w]) : []
  const all = [[...brand, ...kind], ...rough, brand.length ? brand : kind.slice(0, 2)]
  return [...new Set(all.map((l) => l.join(' ')).filter(Boolean))].slice(0, 4)
}

/** Ordnet Treffer nach Ähnlichkeit zum Aufdruck. sure: Sorte eindeutig gelesen. */
export function rankProducts(seen: Seen, products: Product[]): { list: Product[]; sure: boolean } {
  const brand = words(seen.brand).filter((w) => !GENERIC.has(w))
  const kind = words(seen.product).filter((w) => !GENERIC.has(w) && !brand.includes(w))
  const printed = [...kind, ...brand, ...words(seen.text)]
  const diet = DIET.test(`${seen.product} ${seen.text}`.toLowerCase())
  const usable = products.filter((p) => p.kcal !== null && !p.prepared)
  // Ausreißer sind meist Werte für die ganze Packung statt je 100
  const middle = usable.map((p) => p.kcal!).sort((a, b) => a - b)[Math.floor(usable.length / 2)] ?? 0
  const scored = usable.filter((p) => usable.length < 5 || p.kcal! <= middle * 3 + 60).map((p) => {
    const name = words(p.name)
    const own = words(p.brand ?? '')
    // „Milka Schokolade“ meint auch „Milka Alpenmilch“ aus der Gruppe Schokolade
    const group = words(p.tags ?? '')
    const hit = kind.length ? kind.reduce((a, w) => a + Math.max(best(w, name), group.includes(w) ? 1 : 0), 0) / kind.length : 0
    const extra = name.filter((w) => !GENERIC.has(w) && !NUMBER.test(w) && !own.includes(w) && best(w, printed) === 0).length
    const brandHit = brand.length === 0 || brand.some((w) => best(w, [...name, ...own]) > 0)
    // "Punch Monster" verrät nicht, welche Sorte es ist
    const vague = hit < 0.9 && extra === 0 ? 0.2 : 0
    const score = hit - vague - Math.min(extra, 4) * 0.12 - (brandHit ? 0 : 0.8) - (diet === DIET.test(p.name.toLowerCase()) ? 0 : 0.5)
      + (seen.amount !== null && p.size === seen.amount ? 0.1 : 0) + (p.protein !== null && p.carbs !== null && p.fat !== null ? 0.08 : 0) + (p.image ? 0.06 : 0)
    return { p, score: p.own ? score + 0.1 : score, hit, brandHit, extra }
  }).filter((s) => s.brandHit || s.hit >= 0.7).sort((a, b) => b.score - a.score)

  // Dieselbe Sorte steht oft mehrfach in der Datenbank
  const list: typeof scored = []
  for (const s of scored) {
    const key = (x: Product) => words(x.name).filter((w) => !GENERIC.has(w) && !brand.includes(w) && !NUMBER.test(w)).sort().join(' ')
    if (!list.some((o) => key(o.p) === key(s.p))) list.push(s)
  }
  const [first, second] = list
  const sure = Boolean(first && first.brandHit && first.hit >= 0.9 && first.extra === 0 && (!second || first.score - second.score >= 0.1 || Math.abs(first.p.kcal! - second.p.kcal!) <= 5))
  return { list: list.slice(0, 6).map((s) => s.p), sure }
}

/** Ordnet Treffer für eine getippte Suche: Marke und Name zählen gleich viel, bei Gleichstand bleibt die Reihenfolge der Datenbank. */
export function rankSearch(query: string, products: Product[], max = 20): Product[] {
  const asked = words(query)
  const seen = new Set<string>()
  return products.filter((p) => p.kcal !== null && !p.prepared).map((p) => {
    const all = words(`${p.brand ?? ''} ${p.name}`)
    return { p, key: [...new Set(all)].sort().join(' '), score: asked.reduce((a, w) => a + best(w, all), 0) / (asked.length || 1) }
  }).sort((a, b) => b.score - a.score).filter(({ key, score }) => {
    if (score < 0.4 || seen.has(key)) return false
    seen.add(key)
    return true
  }).slice(0, max).map((s) => s.p)
}

/** Sucht nach Namen. Zwei Suchdienste von Open Food Facts, weil jeder einzelne öfter überlastet ist. */
export async function searchProducts(get: typeof fetch, contact: string, query: string, timeoutMs = 6000): Promise<Product[]> {
  const load = async (url: string): Promise<Product[]> => {
    const res = await get(url, { headers: offHeaders(contact), signal: AbortSignal.timeout(timeoutMs) })
    if (!res.ok) throw new Error(`off ${res.status}`)
    const data = obj(await res.json())
    const rows = Array.isArray(data.hits) ? data.hits : Array.isArray(data.products) ? data.products : null
    if (!rows) throw new Error('off form')
    return rows.map(obj).filter((r) => /^\d{8,14}$/.test(String(r.code))).map((r) => normalizeProduct(String(r.code), r))
  }
  const q = encodeURIComponent(query)
  const results = await Promise.allSettled([
    load(`https://search.openfoodfacts.org/search?q=${q}&langs=de,en&page_size=24&fields=${PRODUCT_FIELDS}`),
    load(`${OFF}/cgi/search.pl?search_terms=${q}&search_simple=1&action=process&json=1&sort_by=unique_scans_n&page_size=24&fields=${PRODUCT_FIELDS}`),
  ])
  const good = results.filter((r) => r.status === 'fulfilled')
  if (good.length === 0) throw new Error('off search')
  const map = new Map<string, Product>()
  for (const r of good) for (const p of r.value) if (!map.has(p.barcode)) map.set(p.barcode, p)
  return [...map.values()]
}
