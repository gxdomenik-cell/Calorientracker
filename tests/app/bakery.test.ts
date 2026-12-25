import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseFoods } from '../../demo/data.ts'
import { BAKERY, FRESH } from '../../src/data/bakery.ts'
import { SHOPS, TYPICAL } from '../../src/data/shops.ts'
import { allPieces, BAKED, BAKERY_CODES } from '../../src/lib/bakery.ts'
import { findPieces as find, itemFromPiece, type Piece, pieceKcal } from '../../src/lib/pieces.ts'
import { pictureName } from '../../src/lib/pictures.ts'
import type { Food } from '../../src/lib/types.ts'

const foods = parseFoods(readFileSync('data/bls.csv', 'utf8')) as unknown as Food[]
const all = allPieces(foods)
const findPieces = (query: string, pieces: Piece[]) => find(query, pieces, BAKED)
const names = (query: string) => findPieces(query, all).list.map((p) => (p.shop ? `${p.name} (${p.shop})` : p.name))

describe('Backwaren', () => {
  it('kennt zu jeder Sorte vom Bäcker den Eintrag in der Lebensmittelliste', () => {
    const codes = new Set(foods.map((f) => f.code))
    expect(BAKERY_CODES.filter((c) => !codes.has(c))).toEqual([])
    expect(all.filter((p) => !p.shop)).toHaveLength(BAKERY.flatMap(([, list]) => list).length)
  })
  it('hat nur stimmige Werte und Gewichte', () => {
    for (const p of all) {
      const { kcal, protein, carbs, fat } = p.per100
      expect(kcal, p.id).toBeGreaterThan(150)
      expect(kcal, p.id).toBeLessThan(620)
      expect(Math.abs(4 * protein! + 4 * carbs! + 9 * fat! - kcal!) / kcal!, `${p.id} rechnet sich`).toBeLessThan(0.13)
      expect(p.amount, p.id).toBeGreaterThanOrEqual(30)
      expect(p.amount, p.id).toBeLessThanOrEqual(200)
    }
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length)
    expect(pieceKcal(all[0])).toBe(168)
    expect(all.find((p) => p.name === 'Franzbrötchen')).toMatchObject({ source: 'product', per100: { kcal: 428 } })
  })
  it('hat Backwaren aus allen großen Supermärkten', () => {
    expect(SHOPS.map(([shop]) => shop)).toEqual(['Kaufland', 'Lidl', 'Aldi', 'Rewe', 'Edeka', 'Penny', 'Netto', 'Globus'])
    for (const [shop, list] of SHOPS) expect(list.length, shop).toBeGreaterThan(8)
  })
  it('findet Brötchen unter allen Namen, die sie in Deutschland haben', () => {
    for (const word of ['Brötchen', 'broetchen', 'Semmel', 'Semmeln', 'Schrippe', 'Schrippen', 'Weck', 'Weckle', 'Rundstück', 'Schnittbrötchen']) {
      expect(names(word)[0], word).toBe('Brötchen')
      expect(findPieces(word, all).sure, word).toBe(true)
    }
    expect(names('Brezel')[0]).toBe('Laugenbrezel')
    expect(names('Brezn')[0]).toBe('Laugenbrezel')
    expect(names('Krapfen')[0]).toBe('Berliner')
    expect(names('Kreppel')[0]).toBe('Berliner')
    expect(names('Croissants')[0]).toBe('Croissant')
    expect(names('Zimtschnecken')[0]).toBe('Zimtschnecke')
    expect(names('Leberkässemmel')[0]).toBe('Leberkäsebrötchen')
  })
  it('findet den Supermarkt dazu', () => {
    expect(names('Lidl Croissant')[0]).toBe('Croissant (Lidl)')
    expect(names('Croissants Lidl')).toContain('Buttercroissant (Lidl)')
    expect(findPieces('Laugenbrezel Lidl', all).list.map((p) => [p.name, p.shop, p.group, p.amount])).toEqual([['Laugenbrezel', 'Lidl', 'Backecke', 88], ['Laugenbrezel', 'Lidl', 'Aus der Packung', 87]])
    expect(names('Kaufland')).toHaveLength(SHOPS[0][1].length + FRESH[0][1].length)
  })
  it('zeigt Backecken ohne eigene Angaben mit üblichen Werten und nur, wenn der Markt genannt ist', () => {
    const fresh = all.filter((p) => p.average)
    expect(fresh).toHaveLength(FRESH.flatMap(([, list]) => list).length)
    for (const p of fresh) expect(p.source === 'bls' ? BAKERY_CODES.includes(p.ref) : p.ref in TYPICAL, p.id).toBe(true)
    expect(findPieces('Laugenbrezel', all).list.filter((p) => p.average)).toEqual([])
  })
  it('drängt sich nicht vor, wenn etwas anderes gemeint ist', () => {
    expect(names('Brot')).toEqual([])
    expect(names('Milka')).toEqual([])
    expect(names('Ei').every((n) => /^Ei/.test(n))).toBe(true)
    for (const word of ['Käse', 'Mohn', 'Dinkel', 'Quark', 'Apfel', 'Pfannkuchen', 'Salami', 'Lidl']) expect(findPieces(word, all).sure, word).toBe(false)
  })
  it('trägt das Gewicht eines Stücks ein, die Anzahl extra', () => {
    const item = itemFromPiece(findPieces('Croissant Lidl', all).list.find((p) => p.source === 'product')!, 3)
    expect(item).toMatchObject({ name: 'Croissant (Lidl)', amount: 50, pieces: 3, unit: 'g', source: 'product', source_ref: '20006259' })
    expect(itemFromPiece(all[0])).toMatchObject({ name: 'Brötchen', amount: 60, pieces: 1, source: 'bls', source_ref: 'B511000' })
  })
  it('zeigt zu jeder Sorte das richtige Bild', () => {
    const pairs = {
      Brötchen: 'broetchen', Kaiserbrötchen: 'kaiser', Körnerbrötchen: 'koerner', Kürbiskernbrötchen: 'kuerbiskern', Mohnbrötchen: 'mohnbroetchen', Sesambrötchen: 'sesambroetchen', Sonnenblumenbrötchen: 'sonnenblume',
      Roggenbrötchen: 'roggen', Dinkelbrötchen: 'dinkel', Vollkornbrötchen: 'vollkorn', Zwiebelbrötchen: 'zwiebelbroetchen', Baguettebrötchen: 'baguette', Laugenbrezel: 'pretzel', Butterbrezel: 'pretzel', Laugenstange: 'laugenstange',
      'Käse-Laugenstange': 'laugenstange', Laugenbrötchen: 'laugenbroetchen', Laugenecke: 'laugenecke', Croissant: 'croissant', Schokocroissant: 'croissant', Franzbrötchen: 'franzbroetchen', Berliner: 'berliner', Donut: 'donut',
      Zimtschnecke: 'schnecke', Nussschnecke: 'nussschnecke', Mohnschnecke: 'mohnschnecke', Puddingschnecke: 'puddingschnecke', Quarkplunder: 'puddingschnecke', Apfeltasche: 'apfeltasche', Milchbrötchen: 'milchbroetchen',
      Rosinenbrötchen: 'rosinenbroetchen', Schokobrötchen: 'schokobroetchen', Schokomuffin: 'muffin', Quarkbällchen: 'quarkbaellchen', Amerikaner: 'amerikaner', Nussecke: 'nussecke', Schweineohr: 'schweineohr',
      Leberkäsebrötchen: 'belegt', 'Salami-Baguette': 'belegt', Matjesbrötchen: 'fischbroetchen', 'Ei-Baguette': 'belegt', Eiweißbrötchen: 'koerner', 'Kernige Steinofenbrötchen': 'koerner', 'Käse-Speck-Stange': 'kaesebroetchen', Pizzastange: 'pizzastange', Börek: 'blaetterteig', 'Spinat-Käse-Tasche': 'blaetterteig',
      'Weizenbrötchen mit Mohn': 'mohnbroetchen', 'Laugenbrezel (Lidl)': 'pretzel', Semmelknödel: 'plate', Semmelbrösel: 'plate', 'Berliner Landbrot': 'bread', Bratwurstschnecke: 'hotdog', 'Burger-Brötchen': 'burgerbun', Käsebrezel: 'pretzel', Laugencroissant: 'croissant', Hörnchennudeln: 'spaghetti',
    }
    for (const [name, picture] of Object.entries(pairs)) expect.soft(pictureName(name), name).toBe(picture)
    for (const p of all) expect.soft(pictureName(p.name), p.id).not.toBe('plate')
  })
})
