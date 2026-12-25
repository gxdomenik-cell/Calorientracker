import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { INGREDIENTS, RECIPES } from '../../src/data/recipes.ts'
import { budgetFor, builtIn, dishWeight, INGREDIENT_CODES, nextMeal, ownDish, perPortion, pieceText, portionText, rawWeight, scaled, servingOf, suggest } from '../../src/lib/dishes.ts'
import type { GoalType } from '../../src/lib/plan.ts'
import { type Entry, type Food, type Meal, MEALS } from '../../src/lib/types.ts'
import { pictureName, stillLife } from '../../src/lib/pictures.ts'
import { parseFoods } from '../../supabase/functions/kz-import-foods/parse.ts'

const foods = parseFoods(readFileSync('data/bls.csv', 'utf8')) as Food[]
const dishes = builtIn(foods.filter((f) => INGREDIENT_CODES.includes(f.code)))
const eaten = (meal: Meal, kcal: number, protein = 0) => ({ meal, kcal, protein, day: '2026-12-23', name: 'x' }) as Entry
const ideas = (goal_type: GoalType, goal_kcal: number, meal: Meal, more: Partial<Parameters<typeof suggest>[1]> = {}) =>
  suggest(dishes, { settings: { goal_type, goal_kcal, goal_protein: Math.round(goal_kcal * 0.07) }, entries: [], meal, day: '2026-12-23', ...more })

describe('Mitgelieferte Rezepte', () => {
  it('haben vollständige Nährwerte aus der Lebensmittelliste', () => {
    expect(dishes).toHaveLength(RECIPES.length)
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length)
    for (const d of dishes) {
      const { kcal, protein, carbs, fat } = perPortion(d)
      for (const t of [kcal, protein, carbs, fat]) expect(t.missing, d.name).toBe(false)
      expect(kcal.value, d.name).toBeGreaterThan(140)
      expect(kcal.value, d.name).toBeLessThan(950)
      // Kalorien und Nährstoffe passen zusammen
      expect(Math.abs(protein.value * 4 + carbs.value * 4 + fat.value * 9 - kcal.value) / kcal.value, d.name).toBeLessThan(0.16)
      expect(d.steps.length, d.name).toBeGreaterThan(0)
    }
  })
  it('nutzen für jede Zutat einen passenden Eintrag', () => {
    const name = (key: keyof typeof INGREDIENTS) => foods.find((f) => f.code === INGREDIENTS[key][0])!.name
    for (const key of ['reis', 'nudeln', 'linsen', 'haehnchen', 'lachs', 'kartoffel', 'hackfleisch', 'gnocchi'] as const) expect(name(key), key).toMatch(/roh|reif$/)
    for (const key of ['kichererbsen', 'kidney', 'mais', 'thunfisch'] as const) expect(name(key), key).toContain('abgetropft')
    expect(new Set(Object.values(INGREDIENTS).map(([code]) => code)).size).toBe(Object.keys(INGREDIENTS).length)
  })
  it('fallen weg, wenn eine Zutat fehlt, statt falsch zu rechnen', () => {
    const without = builtIn(foods.filter((f) => f.code !== INGREDIENTS.lachs[0]))
    expect(without.some((d) => d.id === 'ofenlachs')).toBe(false)
    expect(without.some((d) => d.id === 'shakshuka')).toBe(true)
  })
  it('bieten für jede Mahlzeit genug Auswahl', () => {
    for (const m of MEALS) expect(dishes.filter((d) => d.meals.includes(m)).length, m).toBeGreaterThanOrEqual(10)
  })
})

describe('Portionen', () => {
  it('rechnet Zutaten um', () => {
    const dish = dishes.find((d) => d.id === 'haehnchen-reis')!
    const half = servingOf(dish, 0.5)
    expect(half.map((i) => i.amount)).toEqual([80, 35, 100, 38, 7.5, 2.5, 1])
    const whole = servingOf(dish, 1).reduce((a, i) => a + (i.per100.kcal! * i.amount) / 100, 0)
    expect(whole).toBeCloseTo(perPortion(dish).kcal.value, -1)
    expect(scaled(0.1, 1)).toBe(0.5)
  })
  it('kennt ein plausibles Gewicht des fertigen Gerichts', () => {
    for (const r of RECIPES) {
      const dish = dishes.find((d) => d.id === r.id)!
      const water = r.steps.join(' ').match(/(\d+) ml Wasser/)
      const possible = rawWeight(dish.items) + Number(water?.[1] ?? 0) + 2 * ((r.items.reis ?? 0) + (r.items.nudeln ?? 0))
      expect(dishWeight(dish), r.name).toBeLessThanOrEqual(possible)
      expect(dishWeight(dish), r.name).toBeGreaterThan(possible * 0.7)
      // Wo Wasser, Reis oder Nudeln dazukommen, reicht die Summe der Zutaten nicht
      if (water || r.items.reis || r.items.nudeln) expect(r.cooked, r.name).toBeDefined()
    }
  })
  it('nennt Stück und Löffel nur, wenn es aufgeht', () => {
    expect(portionText(1.5)).toBe('1½ Portionen')
    expect(portionText(0.5)).toBe('½ Portion')
    expect(pieceText(360, [240, 'Dose', 'Dosen'])).toBe('1½ Dosen')
    expect(pieceText(120, [240, 'Dose', 'Dosen'])).toBe('½ Dose')
    expect(pieceText(100, [240, 'Dose', 'Dosen'])).toBeNull()
    expect(pieceText(100, null)).toBeNull()
  })
  it('macht aus einem eigenen Rezept dieselbe Form, unbekannte Werte bleiben unbekannt', () => {
    const per100 = { kcal: 100, protein: null, carbs: 10, fat: 1, sugar: null, fiber: null, sat_fat: null, salt: null }
    const dish = ownDish({ id: 'a', name: 'Suppe', meals: ['abend'], portions: 4, minutes: null, weight: null, steps: 'Eins\n\n Zwei ', items: [{ name: 'Brühe', amount: 800, unit: 'ml', per100, source: 'manual', source_ref: null }] })
    expect(dish.steps).toEqual(['Eins', 'Zwei'])
    expect(dishWeight(dish)).toBe(800)
    expect(dishWeight({ ...dish, cooked: 1300 })).toBe(1300)
    expect(perPortion(dish)).toMatchObject({ kcal: { value: 200 }, protein: { known: false } })
  })
})

describe('Vorschläge', () => {
  it('kennt die nächste offene Mahlzeit', () => {
    expect(nextMeal([], '08:00')).toBe('fruehstueck')
    expect(nextMeal([eaten('fruehstueck', 400)], '08:00')).toBe('mittag')
    expect(nextMeal([], '16:00')).toBe('abend')
    expect(nextMeal([eaten('abend', 400)], '19:00')).toBe('snack')
    expect(nextMeal([], '23:00')).toBe('snack')
  })
  it('teilt auf, was vom Tag übrig ist', () => {
    expect(budgetFor(2000, [], 'mittag')).toBeCloseTo(700)
    // Frühstück ausgelassen: etwas mehr, aber nicht alles
    expect(budgetFor(2000, [], 'mittag', 'mittag')).toBeCloseTo(875)
    // Viel gegessen: Der Rest reicht nur noch für wenig
    expect(budgetFor(2000, [eaten('fruehstueck', 700), eaten('mittag', 900)], 'abend', 'abend')).toBeCloseTo(300)
    expect(budgetFor(2000, [eaten('mittag', 2500)], 'abend', 'abend')).toBe(0)
  })
  it('trifft die freien Kalorien, je nach Ziel', () => {
    for (const [goal, kcal] of [['lose', 1500], ['maintain', 2100], ['gain', 2600], ['bulk', 3300]] as const) for (const meal of ['fruehstueck', 'mittag', 'abend'] as const) {
      const budget = budgetFor(kcal, [], meal)
      for (const i of ideas(goal, kcal, meal).slice(0, 4)) {
        expect(i.dish.meals).toContain(meal)
        expect(Math.abs(i.kcal - budget) / budget, `${goal} ${meal} ${i.dish.name}`).toBeLessThan(0.32)
      }
    }
  })
  it('bringt beim Abnehmen Leichteres als beim Zunehmen, bei gleichen Kalorien', () => {
    const density = (goal: GoalType) => ideas(goal, 2200, 'mittag').slice(0, 5).reduce((a, i) => a + i.kcal / (perPortion(i.dish).weight * i.portions), 0)
    expect(density('lose')).toBeLessThan(density('gain'))
    expect(ideas('lose', 1500, 'mittag').every((i) => i.portions <= 1.5)).toBe(true)
  })
  it('wechselt täglich und stellt gerade Gegessenes zurück', () => {
    const names = (day: string, recent: string[] = []) => ideas('maintain', 2100, 'abend', { day, recent }).slice(0, 6).map((i) => i.dish.name)
    expect(names('2026-12-23')).toEqual(names('2026-12-23'))
    expect(new Set([...names('2026-12-23'), ...names('2026-12-24'), ...names('2026-12-25')]).size).toBeGreaterThan(6)
    const [first] = names('2026-12-23')
    expect(names('2026-12-23', [first])[0]).not.toBe(first)
  })
  it('klappt auch ohne Ziel und wenn nichts mehr übrig ist', () => {
    const none = suggest(dishes, { settings: { goal_type: null, goal_kcal: null, goal_protein: null }, entries: [], meal: 'snack', day: '2026-12-23' })
    expect(none.every((i) => i.portions === 1)).toBe(true)
    const [light] = ideas('lose', 1500, 'abend', { entries: [eaten('mittag', 1600)] })
    expect(light.kcal).toBeLessThan(380)
  })
})

describe('Bilder', () => {
  it('verwechselt keine Wörter, die in anderen stecken', () => {
    const pairs = { Rucola: 'herb', 'Schwein Kochschinken': 'bacon', Rotwein: 'wine', Erdbeeren: 'strawberry', Heidelbeeren: 'blueberry', 'Thunfisch im eigenen Saft': 'fish', Apfelsaft: 'apfelsaft', Kokosmilch: 'coconut', 'Skyr-Bowl mit Banane': 'bowl', 'Coca-Cola': 'cola', Haferriegel: 'cookie' }
    for (const [name, picture] of Object.entries(pairs)) expect(pictureName(name), name).toBe(picture)
  })
  it('zeigt zu jedem Rezept das Gericht und Zutaten', () => {
    for (const d of dishes) {
      const list = stillLife(d.name, d.icon, d.items)
      expect(list, d.name).not.toContain('plate')
      expect(new Set(list).size).toBe(list.length)
    }
  })
})
