import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseFoods } from '../../demo/data.ts'
import { allDrinks } from '../../src/lib/drinks.ts'
import { fluid, fluidOf } from '../../src/lib/fluid.ts'
import type { Entry, Food } from '../../src/lib/types.ts'

const foods = parseFoods(readFileSync('data/bls.csv', 'utf8')) as unknown as Food[]
const named = (name: string) => foods.find((f) => f.name === name)!
const make = (e: Partial<Entry>) => ({ name: '', unit: 'g', source: 'product', source_ref: null, amount: 100, kcal_100: 40, group_id: 'a', ...e }) as Entry
const bls = (name: string, amount = 200, group_id = 'a') => make({ name, source: 'bls', source_ref: named(name).code, kcal_100: named(name).kcal!, amount, group_id })
const packed = (name: string, unit: 'g' | 'ml', kcal_100: number) => fluid(make({ name, unit, kcal_100 })) > 0

describe('Was in den Wasserzähler gehört', () => {
  it('jedes Getränk der Getränke-Seite zählt mit seiner ganzen Menge', () => {
    for (const d of allDrinks(foods)) expect(fluid(make({ name: d.name, unit: d.unit, source: d.source, source_ref: d.ref, kcal_100: d.per100.kcal!, amount: 330 })), d.name).toBe(330)
  })
  it('kennt die Getränke der Lebensmittelliste und lässt Pulver, Zitrone und Joghurt weg', () => {
    for (const name of ['Trinkwasser', 'Colagetränk koffeinhaltig', 'Apfelsaft', 'Orangennektar', 'Kaffee (Getränk)', 'Kräutertee (Getränk)', 'Pilsner Bier', 'Rotwein trocken', 'Buttermilch', 'Haferdrink ungesüßt', 'Smoothie gelb (Früchte)', 'Kokoswasser (Fruchtwasser)'])
      expect(fluid(bls(name)), name).toBe(200)
    for (const name of ['Instantkaffeepulver', 'Zitronensaft', 'Kokosmilch/Kokosnussmilch', 'Joghurt mild, mind. 3,5 % Fett', 'Kondensmilch 10 % Fett', 'Wassermelone roh', 'Weinsauerkraut roh', 'Vollmilchschokolade'])
      expect(fluid(bls(name)), name).toBe(0)
  })
  it('unterscheidet bei Packungen Getränke von allem anderen in Millilitern', () => {
    for (const name of ['Coca-Cola', 'Reis Drink Calcium (Alnatura)', 'Tomatensaft', 'Eistee Pfirsich', 'Gletschereis - Himbeere (Red Bull)', 'Capri-Sun Orange']) expect(packed(name, 'ml', 40), name).toBe(true)
    for (const name of ['Sojasauce', 'Tomatenketchup', 'Vanilleeis', 'Eis am Stiel', 'Ahornsirup', 'Kokosmilch', 'Senf mittelscharf', 'Hafer Cuisine', 'Rinderfond', 'Apfelessig naturtrüb']) expect(packed(name, 'ml', 40), name).toBe(false)
    expect(packed('Cœur de Tournesol', 'ml', 828)).toBe(false)
    for (const name of ['Müllermilch', 'Kefir mild', 'Mango Lassi']) expect(packed(name, 'g', 70), name).toBe(true)
    for (const [name, kcal] of [['Edel-Vollmilch', 560], ['Kaffee Knusper', 540], ['Schwein Schnitzel', 100], ['Getrocknete Tomate', 90], ['Gehackte Tomaten in Tomatensaft', 25], ['Milch Reis Schoko', 105]] as const) expect(packed(name, 'g', kcal), name).toBe(false)
  })
  it('Milch zum Brot ist getrunken, Milch im Müsli nicht', () => {
    const milk = 'Vollmilch frisch, 3,5 % Fett, pasteurisiert'
    expect(fluidOf([bls('Weizenbrötchen', 110), bls(milk, 250)])).toBe(250)
    expect(fluidOf([bls(milk, 250), make({ name: 'Haferflocken', source: 'ai_estimate' })])).toBe(0)
    expect(fluidOf([bls(milk, 30), bls('Weizenbrötchen', 110)])).toBe(0)
    // Zwei Mahlzeiten stören sich nicht
    expect(fluidOf([bls(milk, 250), make({ name: 'Haferflocken', group_id: 'b' }), make({ name: 'Cola', unit: 'ml', amount: 1000, pieces: 2, group_id: 'b' })])).toBe(1250)
  })
})
