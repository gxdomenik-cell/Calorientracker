// Stellt die Karten der Ketten zusammen: Auswahl von Hand, Werte von den Ketten selbst oder aus Open Food Facts (ODbL).
// Aufruf: node scripts/chains.mjs <Ordner> mit
//   bk-items.json  Speisekarte von burgerking.de (dieselbe öffentliche Abfrage, mit der die Seite ihre Nährwerte anzeigt)
//   sub.txt        „Nährwertinformationen Deutschland“ von subway.com, mit pdftotext -layout in Text verwandelt
//   off-*.json     Suche nach der Marke in Open Food Facts, für Ketten ohne erreichbare Tabelle
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
const read = (file) => readFileSync(join(dir, file), 'utf8')
const round = (n) => (n === null || n === undefined ? null : Number(n.toFixed(n < 10 ? 2 : 1)))
const energy = ([, protein, carbs, fat, , fiber]) => 4 * protein + 4 * carbs + 9 * fat + 2 * (fiber ?? 0)

/** [Name, Nummern mit Größe, andere Namen] */
const BURGER_KING = [
  ['Burger', [
    ['Whopper', ['item_1819']], ['Double Whopper', ['item_1815']], ['Whopper Jr.', ['item_1829'], 'Junior'], ['Big King', ['item_12741']], ['Big King XXL', ['item_30336']], ['Bacon King', ['item_37763']],
    ['Hamburger', ['item_1818']], ['Cheeseburger', ['item_1814']], ['Double Cheeseburger', ['item_1837'], 'Doppel'], ['Chili Cheese Burger', ['item_12875']], ['Double Chili Cheese Burger', ['item_12877'], 'Doppel'],
    ['X-tra Long Chili Cheese', ['item_15589']], ['King’s Steakhouse', ['213739ba-9f9a-']], ['King’s Cheesy Bacon', ['6cba2005-96ea-']],
  ]],
  ['Chicken', [
    ['Crispy Chicken', ['item_1820'], 'Chickenburger'], ['Long Chicken', ['item_1817'], 'Chickenburger'], ['Chicken Nugget Burger', ['item_1816']], ['Crispy Chicken Tortilla', ['4c3d76eb-95bf-'], 'Wrap'], ['Chili Cheese Chicken Tortilla', ['afdd7bd2-bbf4-'], 'Wrap'],
    ['King Nuggets', [['item_43039', '6 Stück'], ['item_43043', '9 Stück'], ['item_1838', '20 Stück']], 'Chicken Nuggets'], ['Chicken Tenders', [['53071e29-85bc-', '4 Stück'], ['4a798bdf-df71-', '8 Stück'], ['6acc50eb-33f1-', '2 Stück']]],
    ['Flame Wings', [['item_2165', '6 Stück'], ['item_2166', '9 Stück'], ['item_2163', '15 Stück']], 'Chicken Wings'],
  ]],
  ['Pflanzlich', [
    ['Plant-based Whopper', ['item_61141'], 'vegan vegetarisch veggie'], ['Plant-based Whopper Jr.', ['item_57067'], 'vegan vegetarisch veggie Junior'], ['Plant-based Big King', ['item_57161'], 'vegetarisch veggie'], ['Plant-based Long Chicken', ['item_59158'], 'vegan vegetarisch veggie'],
    ['Plant-based Cheeseburger', ['item_56967'], 'vegetarisch veggie'], ['Plant-based Nuggets', [['item_53597', '6 Stück'], ['item_53598', '9 Stück'], ['item_56197', '20 Stück']], 'vegan vegetarisch veggie'],
  ]],
  ['Pommes & Snacks', [
    ['King Pommes', [['item_61064', 'mittel'], ['item_61065', 'groß'], ['item_61062', 'klein']], 'Fries'], ['Curly Fries', ['d45dd986-66d3-'], 'Pommes'], ['Fries Chili Cheese Style', ['item_25376'], 'Pommes'], ['Cheesy BBQ Fries', ['item_51253'], 'Pommes'],
    ['Chili Cheese Nuggets', [['item_2168', '9 Stück'], ['item_36895', '20 Stück']]], ['Onion Rings', [['item_1839', '6 Stück'], ['item_1841', '9 Stück']], 'Zwiebelringe'], ['King Salat', ['item_69493']],
  ]],
  ['Dips', [
    ['Ketchup', ['item_57553']], ['Pommes-Sauce', ['item_57554'], 'Mayo'], ['Sweet & Sour Dip', ['item_57561'], 'süßsauer'], ['BBQ Dip', ['item_57556']], ['Curry Dip', ['item_57557']], ['Sour Cream Dip', ['item_57559']], ['XXL Chili Cheese Dip', ['733a335f-bb63-']],
  ]],
  ['Süßes', [
    ['King Shake Schoko', [['item_11935', 'klein'], ['item_11932', 'mittel']], 'Milchshake'], ['King Shake Vanille', [['item_1842', 'klein'], ['item_11934', 'mittel']], 'Milchshake'],
    ['King Fusion Oreo', ['item_2158'], 'Eis'], ['King Sundae Schoko', ['item_28556'], 'Eis'], ['King Sundae Karamell', ['item_53222'], 'Eis'], ['King Sundae Erdbeere', ['item_28557'], 'Eis'], ['Hot Brownie', ['item_12883']], ['Hot Blondie', ['item_39890']], ['Donut', ['item_12881']],
  ]],
  ['Frühstück', [['King Toasty Cheese', ['d6192f43-e62b-'], 'Toast'], ['King Toasty Bacon Egg', ['6e8ed1fb-c83d-'], 'Toast'], ['Breakfast King', ['870986f5-712e-']]]],
]
/** Zeilen der Tabelle, wie sie dort heißen, mit dem Namen in der App. */
const SUBWAY_KINDS = [
  ['Chicken Teriyaki'], ['Chicken Fajita'], ['Rotisserie-Style Chicken/Pulled Chicken Breast', 'Rotisserie Chicken'], ['Chicken Tandoori'], ['Tuna', 'Tuna', 'Thunfisch'], ['Italian B.M.T.', 'Italian B.M.T.', 'BMT Salami Schinken'], ['BBQ Rib'], ['Nacho Chicken'],
  ['Philly Beef & Cheese'], ['Beef Chili'], ['Salami'], ['Ham', 'Schinken', 'Ham'], ['Cheesy Gouda Chicken'], ['Veggie Delite', 'Veggie Delite', 'vegetarisch'], ['Plant-based Chicken Teriyaki', 'Plant-based Teriyaki', 'vegan vegetarisch veggie'], ['Spicy Vegan Patty', 'Spicy Vegan', 'vegan vegetarisch veggie'],
]
const SUBWAY_MORE = [
  ['Kreationen', '"Unsere Kreationen" Subs', [['The BBQ Master', 'BBQ Master Sub'], ['Furious Chicken', 'Furious Chicken Sub'], ['Fiesta Fajita', 'Fiesta Fajita Sub'], ['Beef Texicana', 'Beef Texicana Sub']]],
  ['Beilagen', 'Beilagen', [['Waffle Fries', 'Waffle Fries', 'Pommes'], ['Nacho Chicken Bites', 'Nacho Chicken Bites', 'Nuggets'], ['Loaded Waffle Fries-Cheese', 'Loaded Waffle Fries Cheese', 'Pommes'], ['Mozzarella & Cheddar Bites x 5', 'Mozzarella & Cheddar Bites'], ['Mac & Cheese-Classic', 'Mac & Cheese', 'Käse Makkaroni']]],
  ['Cookies', 'Cookies', [['Chocolate Chunk Cookie', 'Chocolate Chunk Cookie', 'Keks'], ['Double Chocolate Cookie (vegan)', 'Double Chocolate Cookie', 'Keks vegan'], ['Chocolate Chip mit Rainbow Candy Cookie', 'Rainbow Cookie', 'Keks Smarties'], ['White Chip Macadamia Nut Cookie', 'White Macadamia Cookie', 'Keks'], ['Raspberry Cheesecake Cookie', 'Raspberry Cheesecake Cookie', 'Keks Himbeere']]],
]
/** [Name, Strichcode, Größen, andere Namen] */
const OFF = {
  'McDonald’s': [
    ['Burger', [['Big Mac', '2000000002603', [232]], ['Hamburger', '2000000157919', [106]], ['Chickenburger', '2000000137593', [127]], ['Big Tasty Bacon', '2000000156291', [359]], ['Triple Cheeseburger', '2000000116377', [223], 'Dreifach'], ['Filet-O-Fish', '2000000151288', [131], 'Fisch Filet Burger'], ['McMuffin Egg & Bacon', '2000000116373', [141], 'Frühstück']]],
    ['Pommes & Nuggets', [['Pommes', '2000000151027', [[114, 'mittel'], [150, 'groß']], 'Fritten Fries'], ['Chicken McNuggets', '2000000151285', [[107, '6 Stück'], [160, '9 Stück'], [356, '20 Stück'], [71, '4 Stück']], 'Nuggets'], ['Barbecue Sauce', '2000000116398', [30], 'Dip'], ['Senf Sauce', '2000000156241', [28], 'Dip']]],
    ['Süßes', [['McFlurry', '2000000156292', [142], 'Eis'], ['McFlurry KitKat', '2000000151309', [164], 'Eis'], ['McFlurry M&M’s', '2000000151315', [170], 'Eis'], ['McFlurry Daim', '2000000151313', [210], 'Eis'], ['McSundae', '2000000156294', [113], 'Eis'], ['Apfeltasche', '2000000157172', [82]], ['Donut', '2000000116390', [65]], ['Bio Apfeltüte', '2000000152334', [60], 'Apfel Obst']]],
  ],
  KFC: [
    ['Hähnchen', [['Hot Wings', '2000000035322', [[31, '1 Stück'], [93, '3 Stück'], [186, '6 Stück']], 'Chicken Wings Flügel'], ['Tenders', '3728620019208', [[38, '1 Stück'], [114, '3 Stück'], [228, '6 Stück']], 'Filets Crispy Hähnchenstreifen'], ['Tower Burger', '2000000035292', [259], 'Chickenburger']]],
    ['Beilagen', [['Pommes', '2000000010019', [[140, 'groß']], 'Fritten Fries']]],
  ],
}

/** Welche der beiden Energieangaben zu Eiweiß, Kohlenhydraten und Fett passt. In den Tabellen ist gelegentlich eine davon falsch. */
function check(name, values, kj) {
  const want = energy(values), options = [values[0], ...(kj ? [kj / 4.184] : [])]
  const kcal = options.find((k) => Math.abs(k - want) <= Math.max(6, want * 0.09))
  if (kcal === undefined) { console.warn(`Weggelassen, Werte passen nicht zusammen: ${name} (${values[0]} statt etwa ${Math.round(want)} kcal)`); return null }
  return [Math.round(kcal * 10) / 10, ...values.slice(1).map(round)]
}
const line = (name, ref, sizes, values, also) => [name, ref, sizes, values, ...(also ? [also] : [])]

const items = JSON.parse(read('bk-items.json')).data.allItem
const bk = BURGER_KING.map(([title, list]) => [title, list.flatMap(([name, ids, also]) => {
  const sizes = ids.map((id) => {
    const [key, label] = [id].flat(), n = items.find((i) => i._id.startsWith(key))?.nutrition
    if (!n?.weight) throw new Error(`Fehlt: ${name} ${key}`)
    return { amount: Math.round(n.weight), label, values: [n.caloriesPer100, n.proteinsPer100, n.carbohydratesPer100, n.fatPer100, n.sugarPer100, n.fiberPer100, n.saturatedFatPer100, n.saltPer100] }
  })
  const values = check(name, sizes[0].values)
  return values ? [line(name, 'burgerking.de', sizes.map((s) => (s.label ? [s.amount, s.label] : s.amount)), values, also)] : []
})])

// Eine Zeile: Name, dann zehn Werte je Portion (g, kJ, kcal, Fett, gesättigt, Kohlenhydrate, Zucker, Ballaststoffe, Eiweiß, Salz), dann dieselben je 100 g
const table = {}
let section = ''
for (const raw of read('sub.txt').split('\n')) {
  const text = raw.trim(), row = /^(.+?)\s{2,}((?:[\d.]+\s+){9}[\d.]+)(?:\s|$)/.exec(text)
  if (row) (table[section] ??= {})[row[1]] = row[2].trim().split(/\s+/).map(Number)
  else if (/^[A-Z"][\p{L}" ]+$/u.test(text)) section = text
}
function subway(where, key, name, sizes, also) {
  const row = table[where]?.[key]
  if (!row) throw new Error(`Fehlt: ${where} ${key}`)
  const [grams, kj, kcal, fat, sat, carbs, sugar, fiber, protein, salt] = row, per = (n) => (n / grams) * 100
  const values = check(name, [kcal, protein, carbs, fat, sugar, fiber, sat, salt].map(per), per(kj))
  return values ? [line(name, 'subway.com', sizes?.(grams) ?? [grams], values, also)] : []
}
const lengths = (g) => [[g, '15 cm'], [2 * g, '30 cm']]
const sub = [
  ['Subs', SUBWAY_KINDS.flatMap(([key, name = key, also]) => subway('Sandwich', key, `${name} Sub`, lengths, also))],
  [SUBWAY_MORE[0][0], SUBWAY_MORE[0][2].flatMap(([key, name, also]) => subway(SUBWAY_MORE[0][1], key, name, lengths, also))],
  ['Wraps', SUBWAY_KINDS.flatMap(([key, name = key, also]) => subway('Wraps', key, `${name} Wrap`, undefined, also))],
  ['Salate', SUBWAY_KINDS.flatMap(([key, name = key, also]) => subway('Salads', key, `${name} Salat`, undefined, also))],
  ...SUBWAY_MORE.slice(1).map(([title, where, list]) => [title, list.flatMap(([key, name, also]) => subway(where, key, name, undefined, also))]),
]

const found = new Map(readdirSync(dir).filter((f) => /^off-.*\.json$/.test(f)).flatMap((f) => JSON.parse(read(f)).products).map((p) => [p.code, p.nutriments]))
const off = Object.entries(OFF).map(([shop, groups]) => [shop, groups.map(([title, list]) => [title, list.flatMap(([name, code, sizes, also]) => {
  const n = found.get(code), of = (key) => (n[`${key}_100g`] === undefined || n[`${key}_100g`] === '' ? null : Number(n[`${key}_100g`]))
  if (!n) throw new Error(`Fehlt: ${name} ${code}`)
  const values = check(name, ['energy-kcal', 'proteins', 'carbohydrates', 'fat', 'sugars', 'fiber', 'saturated-fat', 'salt'].map(of), of('energy-kj'))
  return values ? [line(name, code, sizes, values, also)] : []
})])])

const js = (v) => (Array.isArray(v) ? `[${v.map(js).join(', ')}]` : typeof v === 'string' ? `'${v}'` : String(v))
const chains = [off[0], ['Burger King', bk], ['Subway', sub], off[1]]
writeFileSync('src/data/chains.ts', `// Erzeugt mit scripts/chains.mjs. Nährwerte: Burger King Deutschland (burgerking.de), Subway Deutschland (Tabelle vom November 2026), sonst Open Food Facts, ODbL.
import type { SizeInput } from '../lib/pieces.ts'
import type { Values } from './drinks.ts'

export type ChainItem = readonly [name: string, ref: string, sizes: readonly SizeInput[], per100: Values, also?: string]
export const CHAINS: readonly (readonly [shop: string, groups: readonly (readonly [title: string, list: readonly ChainItem[]])[]])[] = [
${chains.map(([shop, groups]) => `  [${js(shop)}, [\n${groups.map(([title, list]) => `    [${js(title)}, [\n${list.map((l) => `      ${js(l)},\n`).join('')}    ]],\n`).join('')}  ]],\n`).join('')}]
`)
console.log(chains.map(([shop, groups]) => `${shop}: ${groups.reduce((n, [, l]) => n + l.length, 0)}`).join(', '))
