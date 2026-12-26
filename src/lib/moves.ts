// Bewegung gegenrechnen. Das Tagesziel enthält die normale Bewegung schon, dazu kommt nur, was darüber hinausgeht.
import { berlin } from './dates.ts'
import { isFull, plan } from './plan.ts'
import type { Settings } from './types.ts'

/** resting: was der Körper in Ruhe am Tag verbraucht. included: Bewegung, die im Tagesziel schon steckt. null, solange das Ziel nicht berechnet ist. */
export function basis(settings: Settings, day: string): { resting: number; included: number } | null {
  if (!isFull(settings)) return null
  const { basal, need } = plan(settings, Number(day.slice(0, 4)))
  return { resting: basal, included: need - basal }
}

/** So viele kcal kommen an diesem Tag zum Ziel dazu, auf Zehner gerundet und nie weniger als 0. */
export function extraOf(burned: number | null | undefined, settings: Settings, day: string): number {
  const base = basis(settings, day)
  return base && burned ? Math.max(0, Math.round((burned - base.included) / 10) * 10) : 0
}

/** Manche Apps zeigen nur den Gesamtverbrauch. Heute steckt darin der Ruheverbrauch bis jetzt, an anderen Tagen der ganze. */
export function activeOf(total: number, settings: Settings, day: string, now = berlin()): number | null {
  const base = basis(settings, day)
  if (!base) return null
  const [hours, minutes] = now.time.split(':').map(Number)
  return Math.max(0, Math.round(total - base.resting * (day === now.day ? (hours * 60 + minutes) / 1440 : 1)))
}
