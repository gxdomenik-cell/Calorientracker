// Baut data/products.tsv: Markenprodukte, die in Deutschland verkauft werden, aus dem freien Gesamtauszug von Open Food Facts (ODbL).
// Aufruf: U=https://openfoodfacts-ds.s3.eu-west-3.amazonaws.com/en.openfoodfacts.org.products.csv.gz
//   curl -s $U | zcat | LC_ALL=C grep -a -e '^code' -e 'en:germany' | node scripts/products.mjs
import { writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

const MAX_ROWS = 40_000
/** Deutsche Suchwörter zu den Warengruppen, damit „Milka Schokolade“ auch „Milka Alpenmilch“ findet. */
const GROUPS = [
  ['chocolates', 'schokolade'], ['biscuits', 'keks kekse gebäck'], ['cakes', 'kuchen'], ['wafers', 'waffel'], ['candies', 'bonbon süßigkeit'], ['gummi-candies', 'fruchtgummi gummibärchen'],
  ['chewing-gum', 'kaugummi'], ['bars', 'riegel'], ['protein-bars', 'proteinriegel eiweißriegel'], ['ice-creams', 'eis'], ['crisps', 'chips'], ['nuts', 'nüsse'], ['popcorn', 'popcorn'],
  ['colas', 'cola'], ['sodas', 'limonade limo'], ['energy-drinks', 'energydrink'], ['fruit-juices', 'saft'], ['iced-teas', 'eistee'], ['waters', 'wasser'], ['beers', 'bier'], ['wines', 'wein'],
  ['coffees', 'kaffee'], ['teas', 'tee'], ['milks', 'milch'], ['plant-based-milk-alternatives', 'pflanzendrink'], ['yogurts', 'joghurt'], ['skyrs', 'skyr'], ['fresh-cheeses', 'frischkäse quark'],
  ['cheeses', 'käse'], ['butters', 'butter'], ['margarines', 'margarine'], ['creams', 'sahne'], ['puddings', 'pudding'], ['dairy-desserts', 'dessert'], ['sausages', 'wurst würstchen'], ['hams', 'schinken'],
  ['salamis', 'salami'], ['prepared-meats', 'wurst aufschnitt'], ['meats', 'fleisch'], ['fishes', 'fisch'], ['meat-analogues', 'vegetarisch vegan'], ['breads', 'brot'], ['toasts', 'toast'], ['crispbreads', 'knäckebrot'],
  ['breakfast-cereals', 'müsli cerealien'], ['mueslis', 'müsli'], ['pastas', 'nudeln pasta'], ['rices', 'reis'], ['pizzas', 'pizza'], ['soups', 'suppe'], ['frozen-foods', 'tiefkühl'], ['meals', 'fertiggericht'],
  ['sauces', 'soße sauce'], ['ketchup', 'ketchup'], ['mayonnaises', 'mayonnaise mayo'], ['mustards', 'senf'], ['jams', 'marmelade konfitüre'], ['honeys', 'honig'], ['cocoa-and-hazelnuts-spreads', 'nussnougatcreme'],
  ['spreads', 'aufstrich'], ['hummus', 'hummus'], ['protein-powders', 'proteinpulver eiweißpulver'], ['baby-foods', 'babynahrung'],
].map(([tag, words]) => [`en:${tag}`, words])

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const tidy = (s) => decode(s).normalize('NFC').replace(/[\s\p{C}]+/gu, ' ').trim()
const latin = (s) => /\p{L}/u.test(s) && !/[^\p{Script=Latin}\p{Script=Common}\p{M}]/u.test(s)
const title = (s) => s.toLowerCase().replace(/(^|[^\p{L}\p{M}'’])\p{L}/gu, (m) => m.toUpperCase())
/** "HARIBO GOLDBÄREN" wird "Haribo Goldbären", "milka alpenmilch" wird "Milka alpenmilch". */
const calm = (s) => (s.length > 5 && /\p{Lu}{4}/u.test(s) && s === s.toUpperCase() ? title(s) : s.replace(/^\p{Ll}/u, (m) => m.toUpperCase()))
const AMOUNT = /[\s,(–-]*\b(?:\d+\s*[x×]\s*)?\d+(?:[.,]\d+)?\s*(?:ml|cl|l|g|gr|gramm|kg)\b\.?\)?\s*$/i
/** "Ferrero Technical Services Srl" wird "Ferrero". */
const COMPANY = /[\s,(]+(?:gmbh|ag|kg|co|inc|incorporated|ltd|limited|corporation|company|s\.?a\.?s?|sa\/nv|srl|s\.r\.l|s\.?p\.?a|b\.?v|spółka|sp\. z|technical|services?|beverage|confectionery|deutschland|schweiz|polska|europe|uk)(?![\p{L}\p{N}]).*$/iu
const number = (s, max) => { const n = s === '' || s === undefined ? NaN : Number(s); return Number.isFinite(n) && n >= 0 && n <= max ? n : null }
const round = (n, digits) => (n === null ? null : Number(n.toFixed(digits)))
export const words = (s) => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replaceAll('ß', 'ss').split(/[^a-z0-9]+/).filter(Boolean)

function amount(quantity, total) {
  const m = quantity.toLowerCase().match(/(?:(\d+)\s*[x×*]\s*)?(\d+(?:[.,]\d+)?)\s*(ml|cl|dl|l|liter|litre|g|gr|gramm|kg)\b/)
  if (!m) return { unit: null, size: total }
  const factor = { ml: 1, cl: 10, dl: 100, l: 1000, liter: 1000, litre: 1000, g: 1, gr: 1, gramm: 1, kg: 1000 }[m[3]]
  // Bei „6 x 0,33 l“ zählt die einzelne Flasche
  return { unit: /^(ml|cl|dl|l|liter|litre)$/.test(m[3]) ? 'ml' : 'g', size: Number(m[2].replace(',', '.')) * factor }
}

/** Sortiert Einträge aus, deren Kalorien nicht zu den Nährwerten passen. */
function plausible({ kcal, protein, carbs, fat, fiber }, tags) {
  if (protein + carbs + fat > 105) return false
  const sum = 4 * protein + 4 * carbs + 9 * fat
  const slack = Math.max(30, kcal * 0.2)
  if (kcal > sum + 2 * (fiber ?? 0) + slack) return /alcoholic|beers|wines/.test(tags)
  if (kcal < sum - slack) return /chewing-gum|sweetener|sugar-free|candies|protein|bars/.test(tags)
  return true
}

/** Wörter, die keine andere Sorte bedeuten. */
const SAME = new Set(['original', 'taste', 'the', 'das', 'der', 'die', 'flavour', 'geschmack', 'classic', 'klassik'])

const count = {}
const drop = (why) => { count[why] = (count[why] ?? 0) + 1 }
let head
const found = new Map()
for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  const cells = line.split('\t')
  if (!head) { head = Object.fromEntries(cells.map((c, i) => [c, i])); continue }
  const get = (k) => cells[head[k]] ?? ''
  const scans = number(get('unique_scans_n'), 1e9) ?? 0
  const code = get('code')
  if (!/^\d{8,14}$/.test(code)) { drop('Nummer'); continue }
  const name = [get('product_name'), get('generic_name')].map(tidy).find((s) => s.length > 1 && latin(s))
  if (!name) { drop('Name'); continue }
  const kj = number(get('energy-kj_100g'), 3800)
  const value = { kcal: number(get('energy-kcal_100g'), 900) ?? (kj === null ? null : kj / 4.184), protein: number(get('proteins_100g'), 100), carbs: number(get('carbohydrates_100g'), 100), fat: number(get('fat_100g'), 100),
    sugar: number(get('sugars_100g'), 100), fiber: number(get('fiber_100g'), 100), sat_fat: number(get('saturated-fat_100g'), 100), salt: number(get('salt_100g'), 100) }
  if (value.kcal === null || value.protein === null || value.carbs === null || value.fat === null) { drop('Werte fehlen'); continue }
  const tags = get('categories_tags').split(',')
  if (!plausible(value, get('categories_tags'))) { drop('unplausibel'); continue }
  const total = number(get('product_quantity'), 5000)
  const { unit, size } = amount(get('quantity'), total)
  const drink = unit === 'ml' || (!unit && /\d\s*(ml|cl|l)\b/i.test(get('serving_size')))
  if (value.kcal < 1 && !drink) { drop('0 kcal'); continue }
  const brand = calm(tidy(get('brands').split(',')[0]).replace(/^[a-z]{2}:/, '').replace(/[®™*]+/g, '').replace(COMPANY, ''))
  if (/[€$]/.test(name)) { drop('Name'); continue }
  const short = calm(name.replace(/[*®™]+|[\s=]+$/g, '').replace(AMOUNT, '').trim() || name).slice(0, 90).trim()
  const [, language] = get('image_small_url').match(/\/front_([a-z]{2})\.\d+\.200\.jpg$/) ?? []
  const path = code.padStart(13, '0').replace(/^(...)(...)(...)(.*)$/, '$1/$2/$3/$4')
  const image = get('image_small_url').replace(`https://images.openfoodfacts.org/images/products/${path}/`, '')
  const row = {
    barcode: code, name: short, brand: latin(brand) ? brand.slice(0, 50) : '', unit: drink ? 'ml' : 'g',
    size: size && size >= 1 && size <= 5000 ? Math.round(size) : null, serving: ((n) => (n && n >= 1 && n <= 1000 ? Math.round(n) : null))(number(get('serving_quantity'), 5000)),
    kcal: round(value.kcal, 0), protein: round(value.protein, 1), carbs: round(value.carbs, 1), fat: round(value.fat, 1),
    sugar: round(value.sugar, 1), fiber: round(value.fiber, 1), sat_fat: round(value.sat_fat, 1), salt: round(value.salt, 2),
    // Einträge mit deutschem Bild sind meist auch deutsch beschriftet und stehen deshalb weiter vorn
    rank: Math.round(10 * Math.log2(1 + scans) + (language === 'de' ? 18 : 0) + (code.length === 13 && /^4[0-4]/.test(code) ? 4 : 0) + (image ? 3 : 0)),
    tags: [...new Set(GROUPS.filter(([t]) => tags.includes(t)).flatMap(([, w]) => w.split(' ')))].join(' '),
    image: /^front_[a-z]{2}\.\d+\.200\.jpg$/.test(image) ? image.replace('.200.jpg', '') : '',
  }
  if (get('image_small_url') && !row.image) drop('(Bildadresse)')
  // Dieselbe Sorte steht oft mehrfach in der Datenbank, die bekannteste bleibt
  const key = [...new Set(words(`${row.brand} ${row.name}`.replace(/[-'’]/g, '')))].filter((w) => !SAME.has(w)).sort().join(' ')
  const other = found.get(key)
  if (other) drop('doppelt')
  if (!other || other.rank < row.rank) found.set(key, row)
}
const rows = [...found.values()].sort((a, b) => b.rank - a.rank || a.barcode.localeCompare(b.barcode)).slice(0, MAX_ROWS)
const keys = ['barcode', 'name', 'brand', 'unit', 'size', 'serving', 'kcal', 'protein', 'carbs', 'fat', 'sugar', 'fiber', 'sat_fat', 'salt', 'rank', 'tags', 'image']
const text = [keys, ...rows.map((r) => keys.map((k) => String(r[k] ?? '').replace(/[\t\n]/g, ' ')))].map((r) => r.join('\t')).join('\n') + '\n'
writeFileSync(new URL('../data/products.tsv', import.meta.url), text)
console.log(count, `übrig ${found.size}, übernommen ${rows.length}, ${(text.length / 1e6).toFixed(1)} MB, letzter Rang ${rows.at(-1).rank}`)
