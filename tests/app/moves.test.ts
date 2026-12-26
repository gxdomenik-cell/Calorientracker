import { describe, expect, it } from 'vitest'
import { onTarget } from '../../src/lib/history.ts'
import { activeOf, basis, extraOf } from '../../src/lib/moves.ts'
import type { Settings } from '../../src/lib/types.ts'

const none = { value: 0, missing: false, known: true }
const me = { goal_type: 'lose', sex: 'male', birth_year: 1996, height_cm: 180, weight_kg: 80, target_kg: 75, activity: 'light', pace: 0.5, goal_kcal: 1900 } as Settings
const DAY = '2026-12-26'

describe('Bewegung gegenrechnen', () => {
  it('zählt nur dazu, was über die normale Bewegung im Ziel hinausgeht', () => {
    // Grundumsatz 1780, davon 37,5 % normale Bewegung
    expect(basis(me, DAY)).toEqual({ resting: 1780, included: 668 })
    expect(extraOf(400, me, DAY)).toBe(0)
    expect(extraOf(668, me, DAY)).toBe(0)
    expect(extraOf(900, me, DAY)).toBe(230)
    expect(extraOf(900, { ...me, activity: 'low' }, DAY)).toBe(540)
  })
  it('zieht nie etwas ab und rät nicht, wenn etwas fehlt', () => {
    for (const nothing of [null, undefined, 0]) expect(extraOf(nothing, me, DAY)).toBe(0)
    expect(extraOf(900, { ...me, activity: null }, DAY)).toBe(0)
    expect(activeOf(2400, { ...me, height_cm: null }, DAY)).toBeNull()
  })
  it('nimmt aus dem Gesamtverbrauch den Ruheverbrauch heraus, heute nur bis jetzt', () => {
    expect(activeOf(2400, me, '2026-12-25', { day: DAY, time: '12:00' })).toBe(620)
    expect(activeOf(1400, me, DAY, { day: DAY, time: '12:00' })).toBe(510)
    expect(activeOf(500, me, DAY, { day: DAY, time: '20:00' })).toBe(0)
  })
  it('wertet einen Tag mit viel Bewegung gegen das höhere Ziel', () => {
    const days = [{ day: '2026-12-24', kcal: 2400, protein: none, carbs: none, fat: none }]
    expect(onTarget(days, () => 1900, DAY)).toEqual({ hit: 0, of: 1 })
    expect(onTarget(days, (d) => (d === '2026-12-24' ? 2400 : 1900), DAY)).toEqual({ hit: 1, of: 1 })
  })
})
