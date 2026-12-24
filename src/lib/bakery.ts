// Backwaren: vom Bäcker (BLS) und aus Supermärkten (Open Food Facts), immer mit dem Gewicht eines Stücks.
import { BAKERY, FRESH } from '../data/bakery.ts'
import { type ShopItem, SHOPS, TYPICAL } from '../data/shops.ts'
import { pickPer100, portion, uid } from './nutrition.ts'
import type { Food, Item, Per100, Source } from './types.ts'

export interface Piece { id: string; name: string; group: string; also: string; grams: number; per100: Per100; source: Source; ref: string; shop?: string
  /** Übliche Werte der Sorte, keine Angabe des Marktes. */
  average?: boolean }

export const BAKERY_CODES = [...new Set(BAKERY.flatMap(([, list]) => list.map(([, code]) => code)))].filter((code) => !(code in TYPICAL))
export const SHOP_NAMES = SHOPS.map(([shop]) => shop)

const per100 = ([kcal, protein, carbs, fat, sugar, fiber, sat_fat, salt]: ShopItem[4]): Per100 => ({ kcal, protein, carbs, fat, sugar, fiber, sat_fat, salt })
const SHOP_PIECES: Piece[] = SHOPS.flatMap(([shop, list]) => list.map(([name, grams, code, fresh, values]) => ({
  id: `${shop}:${code}`, name, group: fresh ? 'Backecke' : 'Aus der Packung', also: '', grams, per100: per100(values), source: 'product' as const, ref: code, shop,
})))

/** Alles auf einmal. Was der Lebensmittelliste fehlt, fehlt auch hier. */
export function allPieces(foods: Food[]): Piece[] {
  const known = new Map(foods.map((f) => [f.code, f]))
  const baker = BAKERY.flatMap(([group, list]) => list.flatMap(([name, code, grams, also = '']): Piece[] => {
    const food = known.get(code), typical = TYPICAL[code]
    const piece = { id: name, name, group, also, grams, ref: code }
    return typical ? [{ ...piece, per100: per100(typical), source: 'product' }] : food ? [{ ...piece, per100: pickPer100(food), source: 'bls' }] : []
  }))
  const fresh = FRESH.flatMap(([shop, list]) => list.flatMap(([name, like, grams]) => {
    const same = baker.find((p) => p.name === like)
    return same ? [{ ...same, id: `${shop}:${name}`, name, group: 'Backecke', also: '', grams: grams ?? same.grams, shop, average: true }] : []
  }))
  return [...baker, ...fresh, ...SHOP_PIECES]
}

export const pieceKcal = (p: Piece) => portion(p.per100.kcal, p.grams)
export const itemFromPiece = (p: Piece, pieces = 1): Item => ({
  key: uid(), name: p.shop ? `${p.name} (${p.shop})` : p.name, amount: p.grams, pieces, unit: 'g', per100: p.per100, source: p.source, source_ref: p.ref,
})

const flat = (s: string) => s.toLowerCase().replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue').replaceAll('ß', 'ss').normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim()
/** Auch die Mehrzahl trifft: Semmeln, Brezeln, Croissants, Schnecken. */
const stem = (w: string) => (w.length > 5 ? w.replace(/(en|n|s)$/, '') : w)
const BAKED = /broetch|semmel|schripp|weck|rundst|bre[zt]|laugen|croissant|hoernchen|schneck|berliner|krapf|kreppel|donut|doughnut|muffin|plunder|baguette|backeck/

/** Findet auch, wie es anderswo heißt: Semmel, Schrippe, Weckle. sure: Hier ist sicher Gebäck gemeint. */
export function findPieces(query: string, all: Piece[]): { list: Piece[]; sure: boolean } {
  const text = flat(query)
  const asked = text.split(' ').filter(Boolean).map(stem)
  if (text.length < 2) return { list: [], sure: false }
  // „Lidl Croissant“ meint zuerst das Croissant
  const start = asked.filter((w) => !SHOP_NAMES.some((s) => flat(s) === w)).join(' ')
  const hits = all.flatMap((p) => {
    // Dieselben Werte nicht für jeden Markt wiederholen, außer jemand nennt den Markt
    if (p.average && !text.includes(flat(p.shop!))) return []
    const name = ` ${flat(p.name)}`, rest = ` ${flat(`${p.also} ${p.shop ?? ''}`)}`
    if (!asked.every((w) => name.includes(w.length > 2 ? w : ` ${w}`) || rest.includes(` ${w}`))) return []
    return [{ p, rank: !start ? 0 : stem(name.trim()) === start ? 3 : rest.includes(` ${start}`) ? 2 : name.startsWith(` ${start}`) ? 1 : 0 }]
  }).sort((a, b) => b.rank - a.rank)
  return { list: hits.map((h) => h.p), sure: hits[0]?.rank === 3 || BAKED.test(text) }
}
