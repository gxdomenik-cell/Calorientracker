import { describe, expect, it } from 'vitest'
import { FLOOR, type FullBody, LOWEST, PACES, perMonth, plan, targetRange, tooThin } from '../../src/lib/plan.ts'

const base: FullBody = { goal_type: 'maintain', sex: 'female', birth_year: 1996, height_cm: 168, weight_kg: 68, target_kg: null, activity: 'light', pace: null }

describe('Tagesziel', () => {
  it('rechnet nach Mifflin-St Jeor', () => {
    // 680 + 1050 - 150 - 161 = 1419, mal 1,375 = 1951
    expect(plan(base, 2026)).toMatchObject({ basal: 1419, need: 1951, kcal: 1950, weeks: null, limited: false })
    expect(plan({ ...base, sex: 'male', weight_kg: 80, height_cm: 180, activity: 'medium' }, 2026)).toMatchObject({ basal: 1780, need: 2759, kcal: 2760 })
  })
  it('zieht beim Abnehmen ab und legt beim Zunehmen drauf', () => {
    expect(plan({ ...base, goal_type: 'lose', target_kg: 63, pace: 0.5 }, 2026)).toMatchObject({ kcal: 1400, weeks: 10, limited: false })
    expect(plan({ ...base, goal_type: 'gain', target_kg: 72, pace: 0.25 }, 2026)).toMatchObject({ kcal: 2230, weeks: 16 })
  })
  it('rechnet auch unter dem gesunden Wert weiter, meldet es aber', () => {
    // Bedarf 2034, minus 1100 am Tag
    const woman: FullBody = { ...base, goal_type: 'lose', weight_kg: 74, target_kg: 68 }
    expect(plan({ ...woman, pace: 1 }, 2026)).toMatchObject({ need: 2034, kcal: 930, pace: 1, weeks: 6, unhealthy: true, limited: false })
    expect(plan({ ...woman, pace: 0.5 }, 2026)).toMatchObject({ kcal: 1480, unhealthy: false, limited: false })
  })
  it('geht nie unter 800 kcal und rechnet die Dauer dann ehrlich', () => {
    // Bedarf 1292
    const p = plan({ ...base, height_cm: 158, weight_kg: 55, target_kg: 50, birth_year: 1966, goal_type: 'lose', activity: 'low', pace: 1 }, 2026)
    expect(p).toMatchObject({ kcal: LOWEST, unhealthy: true, limited: true, weeks: 12 })
    expect(p.pace).toBeCloseTo(0.447, 3)
  })
  it('rechnet zügig mit einem Kilo pro Woche', () => {
    // Bedarf 3117, minus 1100 am Tag
    const man: FullBody = { ...base, goal_type: 'lose', sex: 'male', weight_kg: 100, height_cm: 185, target_kg: 90, activity: 'medium', pace: PACES.lose[2] }
    expect(plan(man, 2026)).toMatchObject({ need: 3117, kcal: 2020, pace: 1, weeks: 10, limited: false })
  })
  it('legt beim Bulking deutlich mehr drauf als beim Zunehmen', () => {
    expect(PACES.bulk.map(perMonth)).toEqual([2, 2.5, 3])
    const [gain, bulk] = (['gain', 'bulk'] as const).map((goal_type) => PACES[goal_type].map((pace) => plan({ ...base, goal_type, pace, target_kg: 74 }, 2026)))
    // Bedarf 1951: 2 bis 3 Kilo im Monat sind 506 bis 759 kcal mehr am Tag
    expect(bulk.map((p) => p.kcal)).toEqual([2460, 2580, 2710])
    expect(Math.min(...bulk.map((p) => p.kcal))).toBeGreaterThan(Math.max(...gain.map((p) => p.kcal)))
    // 6 Kilo mit 3 Kilo im Monat dauern zwei Monate
    expect(bulk[2].weeks).toBe(9)
  })
  it('macht mit jeder Stufe einen Unterschied', () => {
    for (const weight_kg of [65, 74, 90, 120]) for (const sex of ['female', 'male', 'neutral'] as const) {
      const [slow, middle, fast] = PACES.lose.map((pace) => plan({ ...base, goal_type: 'lose', sex, weight_kg, pace }, 2026))
      expect(slow.kcal).toBeGreaterThan(middle.kcal)
      expect(fast.kcal).toBeLessThan(middle.kcal)
      expect(fast.kcal).toBeGreaterThanOrEqual(LOWEST)
      expect(fast.unhealthy).toBe(fast.kcal < FLOOR[sex] - 5)
    }
  })
  it('unterscheidet auch unter 18 Jahren, aber nie unter dem gesunden Mindestwert', () => {
    const teen: FullBody = { ...base, goal_type: 'lose', sex: 'male', birth_year: 2009, height_cm: 180, weight_kg: 110, target_kg: 80, activity: 'light', pace: null }
    const [slow, middle, fast] = PACES.lose.map((pace) => plan({ ...teen, pace }, 2026))
    // Bedarf 2949
    expect([slow.kcal, middle.kcal, fast.kcal]).toEqual([2670, 2400, 1850])
    expect([slow.unhealthy, middle.unhealthy, fast.unhealthy]).toEqual([false, true, true])
    expect(fast).toMatchObject({ pace: 1, weeks: 30, limited: false })
    expect(plan({ ...teen, weight_kg: 70, target_kg: 65, pace: 1 }, 2026)).toMatchObject({ kcal: FLOOR.male, unhealthy: true, limited: true })
  })

  it('verteilt die Kalorien vollständig auf die Nährstoffe', () => {
    for (const goal_type of ['lose', 'maintain', 'gain', 'bulk'] as const) for (const weight_kg of [48, 70, 95, 160]) for (const activity of ['low', 'high'] as const) {
      const p = plan({ ...base, goal_type, weight_kg, activity, pace: 0.25 }, 2026)
      expect(Math.abs(p.protein * 4 + p.carbs * 4 + p.fat * 9 - p.kcal)).toBeLessThan(12)
      expect(p.carbs).toBeGreaterThan(50)
      expect(p.kcal).toBeGreaterThanOrEqual(LOWEST)
    }
  })
  it('rechnet bei Untergewicht kein Abnehmen und erlaubt kein zu niedriges Wunschgewicht', () => {
    expect(tooThin({ ...base, goal_type: 'lose', weight_kg: 50 })).toBe(true)
    expect(tooThin({ ...base, goal_type: 'gain', weight_kg: 50 })).toBe(false)
    expect(targetRange({ ...base, goal_type: 'lose' })).toEqual([52.5, 67.5])
    expect(targetRange({ ...base, goal_type: 'gain' })).toEqual([68.5, 128])
    expect(targetRange({ ...base, goal_type: 'bulk' })).toEqual([68.5, 128])
  })
})
