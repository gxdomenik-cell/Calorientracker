// Beispieldaten für die Testversion.
import { addDays, today } from '../src/lib/dates.ts'
import { favoriteItems } from '../src/lib/draft.ts'
import { allDrinks } from '../src/lib/drinks.ts'
import { iconFor } from '../src/lib/nutrition.ts'
import { itemFromPiece } from '../src/lib/pieces.ts'
import { allSnacks } from '../src/lib/snacks.ts'
import type { Food, Icon, Meal } from '../src/lib/types.ts'
import { nutrients, type Row, USER } from './server.ts'

/** Zerlegt die Nährwerttabelle. Namen mit Komma stehen in Anführungszeichen. */
export function parseFoods(csv: string): Row[] {
  const [head, ...lines] = csv.trim().split(/\r?\n/)
  const keys = head.split(',')
  return lines.map((line) => {
    const cells = [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, '').replaceAll('""', '"'))
    return Object.fromEntries(keys.map((k, i) => [k, k === 'code' || k === 'name' ? cells[i] : cells[i] ? Number(cells[i]) : null]))
  })
}

type Dish = { name: string; icon: Icon; meal: Meal; time: string; items: [code: string, grams: number][] }
const DISHES: Record<string, Dish> = {
  porridge: { name: 'Beeren-Porridge', icon: 'bowl', meal: 'fruehstueck', time: '08:10', items: [['C133000', 60], ['F304100', 80], ['M141300', 150]] },
  brot: { name: 'Käsebrot mit Ei', icon: 'bread', meal: 'fruehstueck', time: '07:45', items: [['B101000', 90], ['M402600', 40], ['E111100', 55]] },
  skyr: { name: 'Skyr mit Banane', icon: 'dairy', meal: 'fruehstueck', time: '08:30', items: [['M710100', 250], ['F503100', 115], ['H210100', 15]] },
  lachs: { name: 'Lachs-Bowl', icon: 'fish', meal: 'mittag', time: '12:40', items: [['T410100', 140], ['C352032', 200], ['F502100', 70]] },
  haehnchen: { name: 'Hähnchen mit Reis', icon: 'meat', meal: 'mittag', time: '13:05', items: [['V416100', 180], ['C352032', 220]] },
  apfel: { name: 'Apfel & Mandeln', icon: 'fruit', meal: 'snack', time: '16:00', items: [['F110100', 150], ['H210100', 30]] },
  abendbrot: { name: 'Avocadobrot', icon: 'bread', meal: 'abend', time: '19:15', items: [['B121000', 100], ['F502100', 90], ['E111100', 110]] },
}
const WEEK = [['porridge', 'haehnchen', 'apfel', 'abendbrot'], ['brot', 'lachs', 'abendbrot'], ['skyr', 'haehnchen', 'apfel', 'lachs'], ['porridge', 'lachs', 'apfel'], ['brot', 'haehnchen', 'abendbrot', 'apfel']]

/** Zutaten eines Gerichts mit ihren Nährwerten. */
const parts = (key: string, foods: Row[]) => DISHES[key].items.map(([code, amount]) => {
  const food = foods.find((f) => f.code === code)
  if (!food) throw new Error(`Lebensmittel ${code} fehlt`)
  const { code: _code, name, ...per100 } = food
  return { name, amount, unit: 'g', per100, source: 'bls', source_ref: code }
})
export const favorites = (foods: Row[]): Row[] => ['skyr', 'lachs', 'abendbrot'].map((key) => (
  { id: crypto.randomUUID(), user_id: USER, name: DISHES[key].name, items: parts(key, foods).map((p) => ({ ...p, icon: DISHES[key].icon })) }))

/** Zwei Stammlokale mit Gerichten aus der Imbiss- und der Getränke-Seite. */
const PLACES: { id: string; name: string; picture: string; dishes: Record<string, string[]> }[] = [
  { id: '22222222-2222-4222-8222-222222222221', name: 'Dönerbude am Eck', picture: 'doner', dishes: { 'Döner mit allem': ['Döner'], 'Lahmacun und Ayran': ['Lahmacun mit Salat', 'Ayran'], 'Große Pommes': ['Pommes'] } },
  { id: '22222222-2222-4222-8222-222222222222', name: 'Kantine', picture: 'bento', dishes: { 'Currywurst Pommes': ['Currywurst', 'Pommes'] } },
]
export const places = (): Row[] => PLACES.map(({ dishes: _dishes, ...p }) => ({ ...p, user_id: USER }))
export function dishes(foods: Row[]): Row[] {
  const all = [...allSnacks(foods as unknown as Food[]), ...allDrinks(foods as unknown as Food[])].filter((p) => !p.shop)
  return PLACES.flatMap((place) => Object.entries(place.dishes).map(([name, parts]) => {
    const items = parts.map((part) => itemFromPiece(all.find((p) => p.name === part) ?? all.find((p) => p.name.startsWith(part))!))
    return { id: crypto.randomUUID(), user_id: USER, name, place_id: place.id, items: favoriteItems(items, iconFor(items), 'mittag') }
  }))
}

/** Drei erfundene Freunde. */
export const friends = (): Row[] => {
  const sip = (name: string, cans: number, back: number) => ({ name, group_name: null, unit: 'ml', amount: cans * 500, pieces: cans, day: addDays(today(), -back), kcal_100: 47 })
  return [
    { friend: 'aaaaaaaa-0000-4000-8000-000000000001', name: 'Lea', me: false, current_days: 14, best_days: 21, cards: [sip('Monster Mango Loco', 6, 20), sip('Monster Ultra White', 2, 9)],
      food: [{ name: 'Haferflocken mit Beeren', meal: 'fruehstueck', icon: 'bowl', kcal: 412 }, { name: 'Döner', meal: 'mittag', icon: 'fastfood', kcal: 690 }] },
    { friend: 'aaaaaaaa-0000-4000-8000-000000000002', name: 'Tom', me: false, current_days: 3, best_days: 17, cards: [sip('Monster Energy', 16, 40), sip('Monster Pipeline Punch', 1, 12)], food: null },
    { friend: 'aaaaaaaa-0000-4000-8000-000000000003', name: 'Nele', me: false, current_days: 0, best_days: 5, cards: [], food: null },
  ]
}

/** Ein eigenes Rezept als Beispiel. */
export const recipes = (foods: Row[]): Row[] => [{
  id: crypto.randomUUID(), user_id: USER, name: 'Omas Kartoffelsuppe', meals: ['mittag', 'abend'], portions: 4, minutes: 40, weight: 2100,
  steps: 'Gemüse schälen und würfeln.\nIn der Butter andünsten, mit 1 l Wasser aufgießen und 25 Minuten kochen.\nGrob stampfen, Schinken zugeben und abschmecken.',
  items: ([['K120100', 800], ['G620100', 200], ['G480100', 100], ['Q620000', 20], ['W424000', 150]] as const).map(([code, amount]) => {
    const { code: _code, name, ...per100 } = foods.find((f) => f.code === code)!
    return { name, amount, unit: 'g', per100, source: 'bls', source_ref: code }
  }),
}]

/** Mahlzeiten der letzten Wochen in der Form, in der die App sie selbst speichert. */
export function diary(foods: Row[]): Row[] {
  return Array.from({ length: 24 }, (_, back) => {
    const day = addDays(today(), -back)
    const dishes = back === 0 ? ['porridge', 'apfel'] : back % 9 === 6 ? [] : WEEK[back % WEEK.length]
    return dishes.flatMap((key) => {
      const { name, icon, meal, time } = DISHES[key]
      const group_id = crypto.randomUUID()
      return parts(key, foods).map(({ per100, ...part }) => (
        { ...part, day, time, meal, ...Object.fromEntries(Object.entries(per100).map(([k, v]) => [`${k}_100`, v])), group_id, group_name: name, icon }))
    })
  }).flat()
}

/** Drei Wochen mit Gewicht und Wasser. Das letzte Gewicht passt zu den Einstellungen. */
export const daily = (): Row[] => Array.from({ length: 24 }, (_, back) => ({
  user_id: USER, day: addDays(today(), -back), water_ml: back === 0 ? 750 : 1000 + (back % 4) * 250,
  weight_kg: back % 3 === 0 ? Math.round((74 + back * 0.075 + (back % 2 ? 0.3 : 0)) * 10) / 10 : null,
  // Heute ist noch offen, zum Ausprobieren
  ...(back === 0 ? { steps: null, burned_kcal: null, pulse: null } : { steps: 5200 + ((back * 2713) % 7400), burned_kcal: 330 + ((back * 191) % 420), pulse: 58 + (back % 7) }),
}))

const can = (barcode: string, name: string, kcal: number) => ({
  barcode, name, brand: 'Monster', base_unit: 'ml', serving: null, size: 500, image: null, prepared: false, ...nutrients(kcal, 0, kcal / 4, 0),
})
export const PRODUCTS = [
  can('5060639123582', 'Monster Pipeline Punch', 37), can('5056784902301', 'Monster Rio Punch', 30),
  can('5060639127108', 'Monster Pacific Punch', 46), can('5060337500401', 'Monster Ultra White', 2),
]
const wrap = (meal_name: string, icon: Icon, items: Row[], hidden_fat_question: string | null = null) => ({ kind: 'food', is_food: true, meal_name, icon, items, hidden_fat_question })

/** Abwechselnd eine Dose und ein Teller, gleich welches Foto kommt. */
export function scan(turn: number, foods: Row[]) {
  if (turn % 2 === 0) {
    const [first] = PRODUCTS
    return wrap('Monster Punch', 'drink', [{ name: 'Energy Drink', food_name: first.name, grams: 500, grams_min: 500, grams_max: 500, confidence: 'high', unit: 'ml',
      source: 'product', source_ref: first.barcode, per100: nutrients(first.kcal, 0, first.carbs, 0), sure: false, products: PRODUCTS }])
  }
  const plate = ([['T410100', 150], ['C352032', 200], ['F502100', 60]] as const).map(([code, grams]) => {
    const { code: _c, name, ...per100 } = foods.find((f) => f.code === code)!
    return { name, food_name: name, grams, grams_min: grams * 0.8, grams_max: grams * 1.25, confidence: 'medium', unit: 'g', source: 'bls', source_ref: code, per100 }
  })
  return wrap('Lachs-Bowl', 'bowl', plate, 'Wurde beim Braten Öl verwendet?')
}

const MENU: [name: string, parts: [code: string, grams: number][]][] = [
  ['Kürbissuppe', [['X490263', 300]]], ['Salat mit gebratenem Lachs', [['G103100', 160], ['T410082', 140], ['X354040', 30]]], ['Wiener Schnitzel mit Pommes', [['U952000', 180], ['X654042', 180]]],
  ['Rumpsteak mit Kräuterbutter', [['Y134022', 220], ['Y790160', 20], ['X654042', 150]]], ['Spaghetti Aglio e Olio', [['X7A1020', 350]]], ['Pizza Quattro Formaggi', [['X912233', 400]]], ['Tiramisu', [['Y8D5010', 130]]],
]
/** Eine Speisekarte als Beispiel, gleich welches Foto kommt. */
export const menu = (foods: Row[]) => ({
  is_menu: true, dishes: [...MENU.map(([name, parts]) => ({ name, items: parts.map(([code, grams]): Row => {
    const { code: _c, name: food_name, ...per100 } = foods.find((f) => f.code === code)!
    return { name: food_name, food_name, grams, grams_min: grams * 0.75, grams_max: grams * 1.3, confidence: 'low', unit: 'g', source: 'bls', source_ref: code, per100 }
  }) })), { name: 'Trüffel-Risotto', items: [{ name: 'Trüffel-Risotto', food_name: null, grams: 350, grams_min: 260, grams_max: 450, confidence: 'low', unit: 'g', source: 'ai_estimate', source_ref: null, per100: nutrients(165, 4, 22, 7) }] }],
})

// Übliche Portionen für die nachgebaute Texterkennung: Wortanfang, Eintrag, Gramm je Stück, Bild
const PORTIONS: [word: string, code: string, grams: number, icon: Icon][] = [
  ['ei', 'E111100', 55, 'egg'], ['brötchen', 'B511000', 55, 'bread'], ['semmel', 'B511000', 55, 'bread'], ['brot', 'B101000', 45, 'bread'], ['vollkornbrot', 'B101000', 45, 'bread'], ['butter', 'Q611000', 8, 'dairy'], ['käse', 'M402600', 25, 'dairy'],
  ['milch', 'M111300', 250, 'drink'], ['kaffee', 'N410100', 150, 'drink'], ['banane', 'F503100', 115, 'fruit'], ['apfel', 'F110100', 150, 'fruit'], ['äpfel', 'F110100', 150, 'fruit'],
  ['reis', 'C352032', 180, 'pasta_rice'], ['nudel', 'E401032', 250, 'pasta_rice'], ['spaghetti', 'E401032', 250, 'pasta_rice'], ['lachs', 'T410100', 150, 'fish'], ['kartoffel', 'X610042', 80, 'vegetable'], ['skyr', 'M710100', 200, 'dairy'],
]
const NUMBERS: Record<string, number> = { ein: 1, eine: 1, einen: 1, halbe: 0.5, halber: 0.5, zwei: 2, drei: 3, vier: 4, fünf: 5 }

/** Einfacher Nachbau der Texterkennung. Die echte App fragt dafür die KI. */
export function read(text: string, foods: Row[], match: (term: string) => Row[], brands: (query: string) => Row[]) {
  let icon: Icon = 'other'
  const items: Row[] = text.toLowerCase().split(/[,.+]|\sund\s|\smit\s/).flatMap((part): Row[] => {
    const words = part.match(/\p{L}+|\d+(?:,\d+)?/gu) ?? []
    const count = words.map((w) => NUMBERS[w] ?? Number(w.replace(',', '.'))).find((n) => n > 0) ?? 1
    const exact = /\d\s*(g|gramm|ml)\b/.test(part)
    // Steht eine bekannte Marke da, zählt das Produkt
    const named = words.filter((w) => w.length > 2 && !(w in NUMBERS) && !/^\d|^(gramm|glas|dose|flasche|tafel|packung|becher|riegel|stück)/.test(w))
    const marks = named.filter((w) => !PORTIONS.some(([start]) => w.startsWith(start)))
    const products = marks.length ? brands(named.join(' ')).filter((p) => marks.includes(String(p.brand ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u)[0])).slice(0, 6) : []
    if (products.length) {
      const [{ barcode, name, brand, base_unit: unit, size, serving, image: _image, ...per100 }] = products
      const grams = exact ? count : count * Number(serving ?? (Number(size) <= 500 && size) ?? 100)
      return [{ name, food_name: `${name} (${brand})`, grams, grams_min: grams, grams_max: grams, confidence: 'medium', unit, source: 'product', source_ref: barcode,
        per100, sure: false, products: products.map((p) => ({ ...p, prepared: false })) }]
    }
    const known = PORTIONS.filter(([start]) => words.some((w) => w.startsWith(start) && (start !== 'ei' || /^ei(er)?$/.test(w)))).at(-1)
    const food = known ? foods.find((f) => f.code === known[1]) : words.filter((w) => w.length > 3 && !(w in NUMBERS) && !/^\d|gramm|glas|tasse|teller|scheibe|portion/.test(w)).map((w) => match(w)[0]).find(Boolean)
    if (!food) return []
    if (icon === 'other' && known) icon = known[3]
    const grams = exact ? count : count * (known?.[2] ?? 100)
    const { code, name, ...per100 } = food
    return [{ name, food_name: name, grams, grams_min: grams, grams_max: grams, confidence: 'medium', unit: 'g', source: 'bls', source_ref: code, per100 }]
  })
  const title = text.trim().replace(/^./, (c) => c.toUpperCase())
  return items.length ? wrap(title.length > 30 ? `${title.slice(0, 29).trimEnd()}…` : title, icon, items) : { ...wrap('', 'other', []), kind: 'none', is_food: false }
}

export const settings = (asked: boolean): Row => ({
  user_id: USER, display_name: 'Mia', goal_kcal: null, goal_protein: null, goal_carbs: null, goal_fat: null,
  goal_type: null, sex: null, birth_year: null, height_cm: null, weight_kg: null, target_kg: null, activity: null, pace: null, share_food: false,
  ...(asked ? { goal_type: 'lose', sex: 'female', birth_year: Number(today().slice(0, 4)) - 30, height_cm: 168, weight_kg: 74, target_kg: 68, activity: 'light', pace: 0.5,
    goal_kcal: 1480, goal_protein: 130, goal_carbs: 130, goal_fat: 49 } : {}),
})
