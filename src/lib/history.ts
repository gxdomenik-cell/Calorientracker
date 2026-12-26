import { type Total, total } from './nutrition.ts'
import type { Entry } from './types.ts'

export interface DaySum { day: string; kcal: number; protein: Total; carbs: Total; fat: Total }

export function sumByDay(entries: Entry[]): DaySum[] {
  const days = new Map<string, Entry[]>()
  for (const e of entries) days.set(e.day, [...(days.get(e.day) ?? []), e])
  return [...days].map(([day, list]) => ({
    day, kcal: total(list.map((e) => e.kcal)).value,
    protein: total(list.map((e) => e.protein)), carbs: total(list.map((e) => e.carbs)), fat: total(list.map((e) => e.fat)),
  })).sort((a, b) => a.day.localeCompare(b.day))
}

/** Durchschnitt nur über Tage mit Einträgen. */
export function average(days: DaySum[], key: 'protein' | 'carbs' | 'fat'): Total {
  const known = days.map((d) => d[key]).filter((t) => t.known)
  if (known.length === 0) return { value: 0, missing: true, known: false }
  return { value: known.reduce((a, t) => a + t.value, 0) / known.length, missing: days.some((d) => d[key].missing), known: true }
}

/** Tage, die höchstens 10 % neben ihrem Ziel liegen. Heute zählt erst mit, wenn das Ziel erreicht ist. */
export function onTarget(days: DaySum[], goalOf: (day: string) => number, now: string): { hit: number; of: number } {
  const hits = (d: DaySum) => Math.abs(d.kcal - goalOf(d.day)) <= goalOf(d.day) * 0.1
  const counted = days.filter((d) => d.day < now || (d.day === now && hits(d)))
  return { hit: counted.filter(hits).length, of: counted.length }
}
