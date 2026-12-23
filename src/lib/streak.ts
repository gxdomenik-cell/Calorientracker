import { addDays } from './dates.ts'

/** Tage am Stück mit Einträgen. Heute darf noch leer sein, ohne dass die Serie reißt. */
export function streak(days: string[], now: string): { current: number; best: number } {
  const set = new Set(days)
  const run = (from: string, step: 1 | -1) => {
    let n = 0
    while (set.has(addDays(from, n * step))) n++
    return n
  }
  const best = [...set].filter((d) => !set.has(addDays(d, -1))).map((d) => run(d, 1))
  return { current: run(set.has(now) ? now : addDays(now, -1), -1), best: Math.max(0, ...best) }
}
