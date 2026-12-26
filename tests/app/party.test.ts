import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseFoods } from '../../demo/data.ts'
import { BAKERY } from '../../src/data/bakery.ts'
import { INGREDIENTS } from '../../src/data/recipes.ts'
import { party, TREATS } from '../../src/lib/party.ts'
import type { Food } from '../../src/lib/types.ts'

const foods = parseFoods(readFileSync('data/bls.csv', 'utf8')) as unknown as Food[]
describe('Panda-Party', () => {
  it('rechnet mit den Werten der Lebensmittelliste und den Stückgewichten der App', () => {
    const pieces = new Set([...Object.values(INGREDIENTS).flatMap(([code, , piece]) => (piece ? [`${code} ${piece[0]}`] : [])), ...BAKERY.flatMap(([, list]) => list.map(([, code, amount]) => `${code} ${amount}`))])
    for (const t of TREATS) {
      expect(t.kcal, t.names).toBe(foods.find((f) => f.code === t.code)?.kcal)
      if (t.piece) expect(pieces, t.names).toContain(`${t.code} ${t.piece}`)
      if (t.picture !== 'bamboo') expect(readdirSync('src/assets/food')).toContain(`${t.picture}.webp`)
    }
  })
  it('nennt nur, was wirklich hineinpasst, und lässt genau so viel regnen', () => {
    expect(party(1240, 1)).toMatchObject({ count: '13', names: 'Bananen', rain: Array(13).fill('banana') })
    expect(party(1240, 0)).toMatchObject({ count: '7,2\u00a0kg', names: 'Bambus' })
    expect(party(1240, TREATS.length).names).toBe('Bambus')
    // Für zwei Bananen reicht es nicht, dann eben etwas anderes
    expect(party(150, 1).names).not.toBe('Bananen')
    for (let i = 0; i < TREATS.length; i++) for (const left of [40, 300, 1240, 3900]) expect(party(left, i).rain.length).toBeLessThanOrEqual(34)
  })
  it('feiert auch ohne Ziel und ohne übrige Kalorien, dann ohne Zahl', () => {
    for (const left of [null, 0, -350, 5]) expect(party(left, 3)).toMatchObject({ count: 'Panda-', names: 'Party!' })
  })
})
