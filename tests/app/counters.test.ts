import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseFoods } from '../../demo/data.ts'
import { CHAINS } from '../../src/data/chains.ts'
import { DRINKS, PACKED } from '../../src/data/drinks.ts'
import { KITS, TYPICAL_PARTS } from '../../src/data/kit.ts'
import { SNACKS, TYPICAL_SNACKS } from '../../src/data/snacks.ts'
import { caffeine, caffeineOf } from '../../src/lib/caffeine.ts'
import { allDrinks, DRINK_CODES } from '../../src/lib/drinks.ts'
import { itemsKcal, KIT_CODES, kitItems, kitName, kitOf } from '../../src/lib/kit.ts'
import { amountText, findPieces, itemFromPiece, pieceKcal } from '../../src/lib/pieces.ts'
import { pictureName } from '../../src/lib/pictures.ts'
import { allSnacks, SNACK_CODES } from '../../src/lib/snacks.ts'
import type { Entry, Food } from '../../src/lib/types.ts'

const foods = parseFoods(readFileSync('data/bls.csv', 'utf8')) as unknown as Food[]
const codes = new Set(foods.map((f) => f.code))
const [head, ...rows] = readFileSync('data/products.tsv', 'utf8').trim().split('\n').map((l) => l.split('\t'))
const products = new Map(rows.map((r) => [r[0], Object.fromEntries(head.map((k, i) => [k, r[i]]))]))
const drinks = allDrinks(foods), snacks = allSnacks(foods)
const names = (query: string, all = snacks) => findPieces(query, all).list.map((p) => p.name)

describe('Imbiss, Getränke und Baukasten', () => {
  it('kennt zu jeder Zeile einen Eintrag in der Lebensmittelliste', () => {
    for (const list of [SNACK_CODES, DRINK_CODES, KIT_CODES]) expect(list.filter((c) => !codes.has(c))).toEqual([])
    expect(snacks.filter((p) => !p.shop)).toHaveLength(SNACKS.flatMap(([, l]) => l).length)
    expect(drinks).toHaveLength(DRINKS.flatMap(([, l]) => l).length)
  })
  it('nimmt bei Marken genau die Werte der Packung', () => {
    for (const [code, values] of Object.entries({ ...PACKED, ...TYPICAL_SNACKS, ...TYPICAL_PARTS })) {
      const p = products.get(code)!
      expect(values, code).toEqual(['kcal', 'protein', 'carbs', 'fat', 'sugar', 'fiber', 'sat_fat', 'salt'].map((k) => (p[k] === '' || p[k] === undefined ? null : Number(p[k]))))
    }
  })
  it('hat stimmige Werte, Größen und eigene Bilder', () => {
    for (const p of [...snacks, ...drinks]) {
      expect(p.per100.kcal, p.id).toBeGreaterThanOrEqual(0)
      expect(p.per100.kcal, p.id).toBeLessThan(480)
      for (const s of p.sizes ?? [{ amount: p.amount }]) expect(s.amount, p.id).toBeGreaterThanOrEqual(17)
      expect.soft(['plate', 'soda'], `${p.name}: ${pictureName(p.name)}`).not.toContain(pictureName(p.name))
      expect.soft(existsSync(`src/assets/food/${pictureName(p.name)}.webp`), p.name).toBe(true)
    }
    for (const kit of KITS) for (const [, parts] of kit.groups) for (const [name, , , , picture] of parts) expect.soft(existsSync(`src/assets/food/${picture}.webp`), `${name}: ${picture}`).toBe(true)
  })
  it('rechnet die Ketten mit ihren eigenen Angaben', () => {
    const kcal = (id: string, size = 0) => { const p = snacks.find((s) => s.id === id)!; return Math.round(pieceKcal(p, p.sizes?.[size].amount)!) }
    // Je Portion, wie es Burger King und Subway veröffentlichen
    expect(kcal('Burger King:Whopper')).toBe(612)
    expect(kcal('Burger King:King Pommes')).toBe(313)
    expect(kcal('Burger King:King Nuggets', 2)).toBe(904)
    expect(kcal('Subway:Chicken Teriyaki Sub')).toBe(270)
    expect(kcal('Subway:Italian B.M.T. Sub', 1)).toBe(738)
    expect(kcal('Subway:BBQ Rib Wrap')).toBe(576)
    const chains = CHAINS.flatMap(([, groups]) => groups.flatMap(([, list]) => list))
    expect(chains.length).toBeGreaterThan(130)
    for (const [name, , , [energy, protein, carbs, fat, , fiber]] of chains) {
      const sum = 4 * protein + 4 * carbs + 9 * fat + 2 * (fiber ?? 0)
      expect(Math.abs(sum - energy), name).toBeLessThanOrEqual(Math.max(6, sum * 0.1))
    }
    expect(new Set(snacks.map((p) => p.id)).size).toBe(snacks.length)
    // Ohne eigene Angabe steht „Übliche Werte“ dabei
    expect(snacks.filter((p) => p.average).map((p) => p.id)).toEqual(['McDonald’s:Cheeseburger', 'McDonald’s:Doppel-Cheeseburger', 'McDonald’s:McChicken', 'KFC:Zinger Burger', 'KFC:Twister', 'KFC:Filet Bites', 'KFC:Krautsalat'])
  })
  it('findet die Ketten in der Suche', () => {
    const found = (q: string) => findPieces(q, snacks).list.map((p) => `${p.name}${p.shop ? `, ${p.shop}` : ''}`)
    expect(found('Whopper')[0]).toBe('Whopper, Burger King')
    expect(found('big mac')).toEqual(['Big Mac, McDonald’s'])
    for (const q of ['McDonalds Cheeseburger', "mcdonald's cheeseburger", 'Mc Donalds Cheeseburger']) expect(found(q)[0], q).toBe('Cheeseburger, McDonald’s')
    expect(found('Cheeseburger').slice(0, 2)).toEqual(['Cheeseburger', 'Cheeseburger, Burger King'])
    expect(found('Cheeseburger')).not.toContain('Cheeseburger, McDonald’s')
    expect(found('McChicken')).toEqual(['McChicken, McDonald’s'])
    expect(found('Subway Thunfisch')[0]).toBe('Tuna Sub, Subway')
    expect(itemFromPiece(snacks.find((p) => p.id === 'Subway:Tuna Sub')!, 1, 454)).toMatchObject({ name: 'Tuna Sub (Subway)', amount: 454, source: 'product', source_ref: 'subway.com' })
  })
  it('zeigt im Tagebuch die passenden Bilder', () => {
    const pairs = {
      Döner: 'doner', 'Falafel im Brot': 'doner', Falafel: 'falafel', Lahmacun: 'lahmacun', Gyros: 'gyros', Cheeseburger: 'cheeseburger', 'Doppel-Cheeseburger': 'doppelburger', Chickenburger: 'chickenburger', Fischburger: 'fischbroetchen',
      Currywurst: 'currywurst', 'Currywurst mit Pommes': 'currywurst', 'Bratwurst im Brötchen': 'hotdog', 'Chicken Nuggets': 'nuggets', Pommes: 'fries', 'Pommes mit Mayo': 'pommesschale', 'Pizza Salami': 'pizza', Krautsalat: 'krautsalat', Kartoffelsalat: 'salad',
      'Schnitzel mit Panade': 'schnitzel', Kaffee: 'coffee', 'Kaffee mit Milch': 'coffee', Cappuccino: 'cappuccino', 'Latte macchiato': 'latte', Espresso: 'espresso', Eiskaffee: 'eiskaffee', Kakao: 'kakao', 'Schwarzer Tee': 'schwarztee', Kräutertee: 'kraeutertee',
      'Coca-Cola': 'cola', 'Cola Zero': 'cola', 'Coca-Cola Zero (Coca-Cola)': 'cola', Spezi: 'colamix', Orangenlimo: 'orangenlimo', Sprite: 'zitronenlimo', 'Club-Mate': 'mate', 'Monster Energy': 'dose', 'Monster Energy Ultra': 'doseweiss', 'Monster Mango Loco': 'doseblau', 'Red Bull': 'dosegelb',
      Pils: 'pils', 'Bitburger Pils': 'pils', Weizen: 'weizen', 'Alkoholfreies Weizen': 'weizen', Radler: 'radler', Rotwein: 'wine', Weißwein: 'weisswein', Rosé: 'rose', Sekt: 'sektglas', Apfelschorle: 'schorle', Smoothie: 'smoothie', 'Milch 3,5 %': 'milk', Ayran: 'ayran',
      'Whopper (Burger King)': 'burger', 'King Pommes (Burger King)': 'fries', 'King Salat (Burger King)': 'salad', 'Big Mac (McDonald’s)': 'doppelburger', 'McFlurry (McDonald’s)': 'softeis', 'Hot Wings (KFC)': 'chicken', 'Tuna Sub (Subway)': 'subthunfisch', 'Salami Sub (Subway)': 'subwurst', 'Chicken Teriyaki Sub (Subway)': 'subhuhn', Sub: 'subbrot', 'Tuna Wrap (Subway)': 'wraprolle', Wrap: 'burrito', 'Tuna Salat (Subway)': 'salad',
      // Das darf davon nicht berührt sein
      Subventionen: 'plate', Schokobrownie: 'cake',
      Weizenbrötchen: 'broetchen', Pilzpfanne: 'pan', Schokolade: 'chocolate', Kakaopulver: 'chocolate', 'Smoothie-Bowl': 'bowl', 'Rote Grütze': 'plate', Biergarten: 'plate', Senfgurke: 'cucumber', 'Berliner Pilsner': 'pils', Kaffeesahne: 'coffee', 'Leberkäsebrötchen mit Senf': 'belegt',
    }
    for (const [name, picture] of Object.entries(pairs)) expect.soft(pictureName(name), name).toBe(picture)
  })
  it('findet Gerichte und Getränke auch unter Zweitnamen', () => {
    expect(names('Kebap')).toContain('Döner')
    expect(names('Türkische Pizza')[0]).toBe('Lahmacun')
    expect(names('Fritten')).toContain('Pommes')
    expect(names('Hendl')).toEqual(['Halbes Hähnchen'])
    expect(names('Fanta', drinks)).toEqual(['Orangenlimo'])
    expect(names('Weißbier', drinks)[0]).toBe('Weizen')
    expect(names('Kaffee', drinks)[0]).toBe('Kaffee')
    expect(findPieces('Döner', snacks).sure).toBe(true)
    expect(findPieces('Milch', drinks).sure).toBe(false)
  })
  it('trägt die gewählte Größe ein', () => {
    const cola = drinks.find((p) => p.name === 'Coca-Cola')!
    expect(cola.sizes!.map((s) => amountText(s.amount, 'ml'))).toEqual(['0,33\u00a0l', '0,5\u00a0l', '1\u00a0l', '0,2\u00a0l'])
    expect(amountText(60, 'ml')).toBe('60\u00a0ml')
    expect(itemFromPiece(cola, 2, 500)).toMatchObject({ name: 'Coca-Cola', amount: 500, pieces: 2, unit: 'ml', source: 'product', source_ref: '5449000214911' })
    expect(pieceKcal(cola, 500)).toBe(210)
  })
})

describe('Baukasten', () => {
  it('rechnet jede Zutat mit und fasst Doppeltes zusammen', () => {
    const kit = kitOf('burger'), [bun, , bare] = kit.bases
    const items = kitItems(kit, bun, ['Rindfleisch', 'Cheddar', 'Rindfleisch'], foods)
    expect(items.map((i) => [i.name, i.amount, i.pieces])).toEqual([['Burger-Brötchen', 75, 1], ['Rindfleisch', 120, 2], ['Cheddar', 20, 1]])
    expect(Math.round(itemsKcal(items).value)).toBe(Math.round(0.75 * 293 + 2.4 * 299 + 0.2 * 387))
    expect(kitItems(kit, bare, ['Tomate'], foods).map((i) => i.name)).toEqual(['Tomate'])
    expect(kitItems(kit, bare, [], foods)).toEqual([])
  })
  it('legt auf eine große Pizza mehr Belag', () => {
    const kit = kitOf('pizza'), amounts = kit.bases.map((b) => kitItems(kit, b, ['Salami'], foods).map((i) => i.amount))
    expect(amounts).toEqual([[230, 40], [170, 30], [330, 58]])
  })
  it('bleibt bei üblichen Mengen in einem glaubwürdigen Bereich', () => {
    const start = Object.fromEntries(KITS.map((k) => [k.id, Math.round(itemsKcal(kitItems(k, k.bases[0], [...k.start], foods)).value)]))
    expect(start.doener).toBeGreaterThan(550); expect(start.doener).toBeLessThan(900)
    expect(start.burger).toBeGreaterThan(550); expect(start.burger).toBeLessThan(850)
    expect(start.pizza).toBeGreaterThan(900); expect(start.pizza).toBeLessThan(1300)
    expect(start.sub).toBeGreaterThan(300); expect(start.sub).toBeLessThan(600)
  })
  it('kennt jede Zutat nur einmal und gibt Dürüm und Box einen eigenen Namen', () => {
    for (const kit of KITS) {
      const parts = kit.groups.flatMap(([, list]) => list.map(([name]) => name))
      expect(new Set(parts).size, kit.id).toBe(parts.length)
      expect(kit.start.every((n) => parts.includes(n)), kit.id).toBe(true)
    }
    expect(KITS[0].bases.map((b) => kitName(KITS[0], b))).toEqual(['Döner', 'Dürüm', 'Dönerbox'])
    expect(kitOf('quatsch').id).toBe('doener')
  })
  it('hat zu jeder Zutat eine Zeichnung', async () => {
    const stage = readFileSync('src/components/KitStage.tsx', 'utf8')
    const sauces = /SAUCES[^{]*\{([\s\S]*?)\n\}/.exec(stage)![1]
    for (const kit of KITS) for (const [, parts] of kit.groups) for (const [name, , , look] of parts) {
      if (look === 'tomatosauce' || new RegExp(`\\b${look}:`).test(sauces)) continue
      const file = kit.id === 'burger' || kit.id === 'sub' ? `row-${look}` : `bit-${look}`
      expect.soft(existsSync(`src/assets/kit/${file}.webp`), `${kit.id} ${name}: ${file}`).toBe(true)
    }
  })
})

describe('Koffein', () => {
  const drink = (name: string, more: Partial<Entry> = {}) => ({ name, unit: 'ml' as const, source: 'product' as const, source_ref: null, ...more })
  const piece = (name: string) => { const p = drinks.find((d) => d.name === name)!; return (ml: number) => caffeine({ name, unit: 'ml', source: p.source, source_ref: p.ref }, ml) }
  it('kennt die Getränke der App', () => {
    expect(piece('Kaffee')(200)).toBe(90)
    expect(piece('Espresso')(60)).toBeCloseTo(80, 0)
    expect(piece('Cappuccino')(300)).toBe(80)
    expect(piece('Schwarzer Tee')(200)).toBe(45)
    expect(piece('Monster Energy')(500)).toBe(160)
    expect(piece('Red Bull')(250)).toBe(80)
    expect(piece('Club-Mate')(500)).toBe(100)
    expect(piece('Coca-Cola')(500)).toBeCloseTo(53)
    for (const none of ['Kaffee ohne Koffein', 'Kräutertee', 'Orangenlimo', 'Sprite', 'Apfelsaft', 'Pils', 'Ayran']) expect(piece(none)(500), none).toBe(0)
    for (const vague of ['Kakao', 'Eiskaffee', 'Eistee']) expect(piece(vague)(300), vague).toBeNull()
  })
  it('erkennt Produkte an Strichcode oder Name', () => {
    expect(caffeine(drink('Macchiato', { source_ref: '4002334118860' }), 250)).toBe(85)
    expect(caffeine(drink('Monster Energy Assault'), 500)).toBe(160)
    expect(caffeine(drink('Cola Zero koffeinfrei'), 330)).toBe(0)
    expect(caffeine(drink('Pepsi Max'), 500)).toBeCloseTo(53)
    expect(caffeine(drink('Mezzo Mix'), 500)).toBeCloseTo(33)
    expect(caffeine(drink('Iced Coffee'), 250)).toBeNull()
  })
  it('zählt nichts mit, das kein Getränk ist', () => {
    for (const [name, unit] of [['Kaffeekuchen', 'g'], ['Cola-Gummi', 'g'], ['Tomate', 'g'], ['Kaffeeeis', 'ml'], ['Wasser', 'ml'], ['Monsterbacke Joghurt', 'g']] as const) expect(caffeine({ ...drink(name), unit }, 200), name).toBe(0)
    expect(caffeine({ name: 'Kaffeekuchen', unit: 'g', source: 'ai_estimate', source_ref: null }, 100)).toBe(0)
    expect(caffeine({ name: 'Kaffee', unit: 'ml', source: 'ai_estimate', source_ref: null }, 200)).toBe(90)
  })
  it('rechnet Stück und Lücken im Tag zusammen', () => {
    const entry = (name: string, code: string, amount: number, pieces = 1) => ({ name, unit: 'ml', source: 'bls', source_ref: code, amount, pieces }) as Entry
    expect(caffeineOf([entry('Cappuccino', 'N414000', 400, 2), entry('Kaffee', 'N410100', 200)])).toMatchObject({ value: 250, missing: false })
    expect(caffeineOf([entry('Eistee', 'N019000', 500)])).toMatchObject({ value: 0, missing: true })
    expect(caffeineOf([])).toMatchObject({ value: 0, missing: false })
  })
})
