import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { cansOf, collect, type Sip, sortOf, tierOf, winOf } from '../../src/lib/monsters.ts'

const sip = (name: string, more: Partial<Sip> = {}): Sip => ({ id: name, name, group_name: null, amount: 500, unit: 'ml', day: '2026-12-24', kcal_100: 47, ...more })
const id = (name: string, more: Partial<Sip> = {}) => sortOf(sip(name, more))?.id ?? null

describe('Monster erkennen', () => {
  it('kennt die Sorten', () => {
    expect(['Monster Energy Original', 'Monster', 'Monster Energy', 'Monster Energy Ultra', 'Monster Energy Zero Sugar', 'Monster Juiced - Mango Loco', 'Pineline Punch (Monster)', 'Monster Ultra Gold',
      'Monster Energy Ultra Rosá', 'Monster Rehab Tea + Wild Berry', 'Monster Energy Zero Sugar VR 46', 'Lando Norris - Zero Sugar (Monster)', 'The Doctor (Monster)', 'Energy Absolutely Zero (Monster Energy Monster)'].map((n) => id(n)))
      .toEqual(['original', 'original', 'original', 'ultra', 'zero', 'mango-loco', 'pipeline', 'gold', 'rosa', 'rehab-berry', 'vr46', 'lando', 'doctor', 'absolutely'])
  })
  it('lässt alles andere in Ruhe', () => {
    for (const name of ['Red Bull', 'Energy Drink', 'Apfel', 'Monster Munch', 'Monster Doppelkekse', 'Robby Monsterbacke - Früchtequark', 'Capri-Sun Monster-Alarm 10-pack', 'Pufuletti (Naschmonster)', 'Monster-Pfanne'])
      expect(id(name, { unit: name.startsWith('Capri') ? 'ml' : 'g' }), name).toBeNull()
  })
  it('nimmt den Namen der Mahlzeit, wenn die Zutat nur Energy Drink heißt', () => {
    expect(id('Energy Drink', { group_name: 'Monster Pacific Punch' })).toBe('pacific')
    expect(id('Apfel', { group_name: 'Monster und Apfel', unit: 'g' })).toBeNull()
  })
  it('gibt unbekannten Sorten eine eigene Karte, immer dieselbe', () => {
    const [a, b] = [sortOf(sip('Monster Energy Drachenblut 500 ml')), sortOf(sip('Drachenblut (Monster)'))]
    expect(a).toEqual(b)
    expect(a?.name).toBe('Drachenblut')
  })
  it('findet in der Markenliste zu jedem Monster eine bekannte Sorte und sonst nichts', () => {
    const rows = readFileSync('data/products.tsv', 'utf8').split('\n').slice(1).map((l) => l.split('\t')).filter(([, name, brand]) => /monster/i.test(`${name} ${brand}`))
    const found = rows.map(([, name, brand, unit]) => ({ brand, sort: id(name.toLowerCase().includes(brand.toLowerCase()) ? name : `${name} (${brand})`, { unit: unit as 'g' | 'ml' }) }))
    expect(found.length).toBeGreaterThan(30)
    for (const f of found) expect(f.sort !== null, JSON.stringify(f)).toBe(/^Monster/.test(f.brand))
    expect(found.filter((f) => f.sort?.startsWith('neu-'))).toEqual([])
    expect(new Set(found.map((f) => f.sort)).size).toBeGreaterThan(22)
  })
})

describe('Karten', () => {
  it('eine je Dose', () => {
    expect([100, 355, 500, 700, 1000, 1500].map((amount) => cansOf({ amount }))).toEqual([1, 1, 1, 1, 2, 3])
    // 20 mal 500 ml, 20 kleine Dosen, 3 mal ein Liter
    expect([[10000, 20], [5000, 20], [3000, 3]].map(([amount, pieces]) => cansOf({ amount, pieces }))).toEqual([20, 20, 6])
    const cards = collect([sip('Monster', { day: '2026-12-01' }), sip('Apfel'), sip('Monster Energy Ultra', { amount: 1000 }), sip('Monster Energy Original')])
    expect(cards.map((c) => [c.sort.id, c.count, c.first])).toEqual([['original', 2, '2026-12-01'], ['ultra', 2, '2026-12-24']])
  })
  it('werden mit der Zahl der Dosen edler', () => {
    expect([1, 4, 5, 14, 15, 29, 30, 49, 50, 400].map((n) => tierOf(n).name)).toEqual(['Normal', 'Normal', 'Bronze', 'Bronze', 'Silber', 'Silber', 'Gold', 'Gold', 'Rainbow', 'Rainbow'])
  })
  it('beim Speichern zählt nur, was dazukommt', () => {
    expect(winOf([sip('Apfel')], [], [])).toBeNull()
    expect(winOf([sip('Monster'), sip('Apfel')], [], [])).toMatchObject({ first: true, cards: [{ gained: 1, before: 0 }] })
    expect(winOf([sip('Monster')], [sip('Monster')], [sip('Monster')])).toBeNull()
    expect(winOf([sip('Monster', { amount: 1500 })], [sip('Monster')], [sip('Monster')])).toMatchObject({ first: false, cards: [{ gained: 2, before: 1 }] })
    expect(winOf([], [sip('Monster')], [sip('Monster')])).toBeNull()
  })
})
