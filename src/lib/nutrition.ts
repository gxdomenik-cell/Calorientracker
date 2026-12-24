import type { Entry, Icon, Item, Meal, Per100 } from './types.ts'
import { NUTRIENTS } from './types.ts'

export const EMPTY: Per100 = { kcal: null, protein: null, carbs: null, fat: null, sugar: null, fiber: null, sat_fat: null, salt: null }

export const portion = (per100: number | null, amount: number): number | null => (per100 === null ? null : (per100 * amount) / 100)

/** Die ganze Menge: 20 mal 500 ml sind 10000. */
export const whole = ({ amount, pieces = 1 }: { amount: number; pieces?: number }) => Math.round(amount * pieces * 1000) / 1000
/** Aus dem Tagebuch zurück zur Menge für ein Stück. */
export const pieceOf = ({ amount, pieces = 1 }: Pick<Entry, 'amount' | 'pieces'>) => ({ amount: Math.round((amount / pieces) * 1000) / 1000, pieces })

export interface Total { value: number; missing: boolean; known: boolean }

/** Summe ohne Rundung. missing: mindestens ein Wert fehlt, dann ist die Summe nur ein Mindestwert. */
export function total(values: (number | null)[]): Total {
  const known = values.filter((v) => v !== null)
  return { value: known.reduce((a, b) => a + b, 0), missing: known.length < values.length, known: known.length > 0 || values.length === 0 }
}

/** Weicht der Kalorienwert stark von den Nährstoffen ab? Nur ein Hinweis, kein Verbot. */
export function looksWrong(p: Per100): boolean {
  if (p.kcal === null || p.protein === null || p.carbs === null || p.fat === null) return false
  const expected = 4 * p.protein + 4 * p.carbs + 9 * p.fat + 2 * (p.fiber ?? 0)
  const diff = Math.abs(p.kcal - expected)
  return diff > 30 && diff > 0.25 * Math.max(p.kcal, expected)
}

export interface Group {
  id: string
  name: string
  icon: Icon
  meal: Meal
  day: string
  eatenAt: string
  entries: Entry[]
  kcal: number
}

export function groupEntries(entries: Entry[]): Group[] {
  const map = new Map<string, Entry[]>()
  for (const e of entries) map.set(e.group_id, [...(map.get(e.group_id) ?? []), e])
  return [...map.values()].map((list) => {
    const first = list[0]
    return {
      id: first.group_id, name: first.group_name || first.name, icon: first.icon, meal: first.meal, day: first.day,
      eatenAt: first.eaten_at, entries: list, kcal: total(list.map((e) => e.kcal)).value,
    }
  }).sort((a, b) => a.eatenAt.localeCompare(b.eatenAt))
}

export interface Mix { protein: number; carbs: number; fat: number }
/** Anteile der Nährstoffe an den Kalorien, zusammen höchstens 1. Was fehlt, ist unbekannt oder Alkohol. */
export function shares(kcal: number, { protein, carbs, fat }: Mix): Mix {
  const all = Math.max(kcal, protein * 4 + carbs * 4 + fat * 9)
  return all > 0 ? { protein: (protein * 4) / all, carbs: (carbs * 4) / all, fat: (fat * 9) / all } : { protein: 0, carbs: 0, fat: 0 }
}

export const per100Of = (e: Entry): Per100 => ({
  kcal: e.kcal_100, protein: e.protein_100, carbs: e.carbs_100, fat: e.fat_100,
  sugar: e.sugar_100, fiber: e.fiber_100, sat_fat: e.sat_fat_100, salt: e.salt_100,
})

export const pickPer100 = (o: Per100): Per100 => Object.fromEntries(NUTRIENTS.map((k) => [k, o[k] ?? null])) as Per100

/** Lebensmittelgruppen aus dem BLS-Code, die genauere Angabe gewinnt. */
const BLS_ICONS: Record<string, Icon> = {
  B: 'bread', C: 'pasta_rice', C13: 'bowl', C5: 'bowl', D: 'sweet', E: 'pasta_rice', E1: 'egg', F: 'fruit', G: 'vegetable', H: 'vegetable', H1: 'nuts', H2: 'nuts',
  K: 'vegetable', M: 'dairy', N: 'drink', P: 'drink', S: 'sweet', T: 'fish', U: 'meat', V: 'meat', W: 'meat',
  X: 'bowl', X0: 'bread', X1: 'salad', X2: 'salad', X3: 'other', X4: 'soup', X7: 'pasta_rice', X8: 'pasta_rice', Y: 'meat', Y6: 'fish', Y7: 'egg', Y8: 'sweet', Y9: 'bowl',
}
export function iconFor(items: Pick<Item, 'source' | 'source_ref' | 'unit'>[]): Icon {
  if (items.length === 0) return 'other'
  if (items.length > 2) return 'bowl'
  const { source, source_ref: ref, unit } = items[0]
  if (source === 'bls' && ref) return BLS_ICONS[ref.slice(0, 3)] ?? BLS_ICONS[ref.slice(0, 2)] ?? BLS_ICONS[ref[0]] ?? 'other'
  return unit === 'ml' ? 'drink' : 'other'
}

const shortName = (name: string) => name.split(/[,(]/)[0].trim()
export function defaultName(items: { name: string }[]): string {
  const names = items.map((i) => shortName(i.name))
  const text = items.length === 1 ? items[0].name : names.length === 2 ? names.join(' & ') : `${names.slice(0, 2).join(', ')} & mehr`
  return text.slice(0, 120)
}

export const uid = () => crypto.randomUUID()
