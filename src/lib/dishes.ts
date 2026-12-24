// Rezepte: mitgelieferte und eigene in einer Form, dazu die Auswahl passend zum Ziel. Reine Rechnung, keine KI.
import { INGREDIENTS, type Ingredient, RECIPES } from '../data/recipes.ts'
import { iconFor, pickPer100, portion, total, uid } from './nutrition.ts'
import { type Entry, type FavoriteItem, type Food, type Icon, type Item, type Meal, MEALS, type OwnRecipe, type Settings } from './types.ts'

type Piece = readonly [grams: number, one: string, many?: string]
export type DishItem = Omit<FavoriteItem, 'icon'> & { piece?: Piece | null }
export interface Dish {
  id: string
  name: string
  icon: Icon
  meals: Meal[]
  minutes: number | null
  portions: number
  steps: string[]
  /** Mengen für alle Portionen zusammen. */
  items: DishItem[]
  /** Gramm, die alles zusammen fertig gekocht wiegt, soweit bekannt. */
  cooked?: number
  own: boolean
}

export const INGREDIENT_CODES = [...new Set(RECIPES.flatMap((r) => Object.keys(r.items) as Ingredient[]).map((key) => INGREDIENTS[key][0]))]

/** Mitgelieferte Rezepte mit Nährwerten. Fehlt eine Zutat in der Datenbank, fällt das Rezept weg, statt falsch zu rechnen. */
export function builtIn(foods: Food[]): Dish[] {
  const known = new Map(foods.map((f) => [f.code, f]))
  return RECIPES.flatMap(({ items, ...recipe }) => {
    const list = (Object.entries(items) as [Ingredient, number][]).map(([key, amount]): DishItem | null => {
      const [code, name, piece] = INGREDIENTS[key]
      const food = known.get(code)
      return food ? { name, amount, unit: 'g', per100: pickPer100(food), source: 'bls', source_ref: code, piece: piece as Piece | null } : null
    })
    return list.every((i) => i !== null) ? [{ ...recipe, items: list, own: false }] : []
  })
}

export const ownDish = ({ weight, ...r }: OwnRecipe): Dish => ({
  ...r, cooked: weight ?? undefined, icon: iconFor(r.items), own: true, steps: (r.steps ?? '').split('\n').map((s) => s.trim()).filter(Boolean),
})

/** Kleine Mengen auf halbe Gramm, große auf ganze. */
export const scaled = (amount: number, by: number) => { const n = amount * by; return n < 20 ? Math.max(0.5, Math.round(n * 2) / 2) : Math.round(n) }
/** Summe der Zutaten in Gramm. */
export const rawWeight = (items: Pick<DishItem, 'amount'>[]) => items.reduce((a, i) => a + i.amount, 0)
/** So viel wiegt das fertige Gericht für alle Portionen. */
export const dishWeight = (dish: Pick<Dish, 'items' | 'cooked'>) => dish.cooked ?? rawWeight(dish.items)
/** Zutaten für eine Portion oder mehrere, bereit zum Eintragen. */
export const servingOf = (dish: Dish, portions: number): Item[] => dish.items.map(({ piece: _piece, ...item }) => (
  { ...item, key: uid(), amount: scaled(item.amount, portions / dish.portions) }))

const FIELDS = ['kcal', 'protein', 'carbs', 'fat'] as const
/** Nährwerte einer Portion und ihr Gewicht. */
export function perPortion(dish: Pick<Dish, 'items' | 'portions'>) {
  const sum = (field: (typeof FIELDS)[number]) => {
    const t = total(dish.items.map((i) => portion(i.per100[field], i.amount)))
    return { ...t, value: t.value / dish.portions }
  }
  return { kcal: sum('kcal'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat'), weight: rawWeight(dish.items) / dish.portions }
}

const HALF = (n: number) => { const whole = Math.floor(n); return `${whole || n < 0.25 ? whole : ''}${n - whole >= 0.25 ? '½' : ''}` }
export const portionText = (n: number) => `${HALF(n)} ${n <= 1 ? 'Portion' : 'Portionen'}`
/** „1½ Dosen“, aber nur, wenn es ungefähr aufgeht. */
export function pieceText(amount: number, piece: Piece | null | undefined): string | null {
  if (!piece) return null
  const [grams, one, many = one] = piece
  const count = Math.round((amount / grams) * 2) / 2
  return count > 0 && Math.abs(count * grams - amount) <= amount * 0.1 ? `${HALF(count)} ${count <= 1 ? one : many}` : null
}

// ---------- Vorschläge ----------

/** Üblicher Anteil am Tag. */
const SHARE: Record<Meal, number> = { fruehstueck: 0.25, mittag: 0.35, abend: 0.3, snack: 0.1 }
const eatenAt = (entries: Entry[], meal: Meal) => entries.some((e) => e.meal === meal)
const sumOf = (entries: Entry[], field: 'kcal' | 'protein') => entries.reduce((a, e) => a + (e[field] ?? 0), 0)

/** Welche Mahlzeit steht als Nächstes an? */
export function nextMeal(entries: Entry[], time: string): Meal {
  const start = time < '04:00' || time > '21:00' ? 3 : time <= '10:00' ? 0 : time <= '14:30' ? 1 : 2
  return MEALS.find((m, i) => i >= start && i < 3 && !eatenAt(entries, m)) ?? 'snack'
}

/** Was für diese Mahlzeit übrig ist, wenn alles, was noch kommt, auch etwas abbekommen soll. next: die nächste Mahlzeit des Tages, davor ist nichts mehr offen. */
export function budgetFor(goal: number, entries: Entry[], meal: Meal, next: Meal = 'fruehstueck'): number {
  const open = MEALS.filter((m) => m === meal || (!eatenAt(entries, m) && MEALS.indexOf(m) >= MEALS.indexOf(next)))
  const rest = goal - sumOf(entries, 'kcal')
  const part = (rest * SHARE[meal]) / open.reduce((a, m) => a + SHARE[m], 0)
  return Math.max(0, Math.min(part, goal * SHARE[meal] * 1.25))
}

/** Gleicher Tag, gleiche Reihenfolge. Am nächsten Tag stehen andere Ideen vorn. */
function shuffle(text: string): number {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32
}
const clamp = (n: number) => Math.min(1, Math.max(0, n))

export interface Idea { dish: Dish; portions: number; kcal: number }
export interface Wish {
  settings: Pick<Settings, 'goal_type' | 'goal_kcal' | 'goal_protein'>
  /** Einträge dieses Tages. */
  entries: Entry[]
  meal: Meal
  /** Die nächste Mahlzeit des Tages. */
  next?: Meal
  day: string
  /** Namen der Gerichte aus den letzten Tagen. */
  recent?: string[]
}

/** Alle Gerichte für diese Mahlzeit, das passendste zuerst. */
export function suggest(dishes: Dish[], { settings, entries, meal, next, day, recent = [] }: Wish): Idea[] {
  const { goal_type: goal, goal_kcal, goal_protein } = settings
  const budget = goal_kcal ? budgetFor(goal_kcal, entries, meal, next) : null
  const more = goal === 'gain' || goal === 'bulk'
  const need = goal_kcal && goal_protein && budget ? (goal_protein * budget) / goal_kcal : null
  return dishes.filter((d) => d.meals.includes(meal)).map((dish) => {
    const one = perPortion(dish)
    const full = one.kcal.value
    // Lieber eine ganze Portion, mehr nur, wenn sonst viel fehlt. Doppelt nur, wenn jemand zunehmen will.
    const portions = budget && full > 0 ? [1, 1.5, ...(more ? [2] : [])].reduce((best, p) => (Math.abs(full * p - budget) < Math.abs(full * best - budget) - budget * 0.15 ? p : best)) : 1
    const kcal = full * portions
    const over = budget === null ? 0 : (kcal - budget) / Math.max(budget, 50)
    const fit = budget === null ? 0.5 : clamp(1 - Math.abs(over) * (over > 0 === more ? 0.8 : 1.4))
    const protein = need ? clamp((one.protein.value * portions) / need) : clamp(one.protein.value / 30)
    const dense = clamp(((full / Math.max(1, one.weight)) * 100 - 60) / 190)
    const goalFit = goal === 'lose' ? 1 - dense : more ? dense : 0.5
    const score = fit * 0.55 + protein * 0.25 + goalFit * 0.2 + shuffle(dish.id + day) * 0.12 - (recent.includes(dish.name) ? 0.25 : 0) - Math.max(0, over - 0.25) * 0.4 - (portions - 1) * 0.08
    return { dish, portions, kcal, score }
  }).sort((a, b) => b.score - a.score).map(({ score: _score, ...idea }) => idea)
}
