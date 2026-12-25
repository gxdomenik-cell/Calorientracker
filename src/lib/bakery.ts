// Backwaren: vom Bäcker (BLS) und aus Supermärkten (Open Food Facts), immer mit dem Gewicht eines Stücks.
import { BAKERY, FRESH } from '../data/bakery.ts'
import { SHOPS, TYPICAL } from '../data/shops.ts'
import { codesOf, fromList, per100, type Piece } from './pieces.ts'
import type { Food } from './types.ts'

export const BAKERY_CODES = codesOf(BAKERY, TYPICAL)
export const SHOP_NAMES = SHOPS.map(([shop]) => shop)

const SHOP_PIECES: Piece[] = SHOPS.flatMap(([shop, list]) => list.map(([name, amount, code, fresh, values]) => ({
  id: `${shop}:${code}`, name, group: fresh ? 'Backecke' : 'Aus der Packung', also: '', amount, unit: 'g' as const, per100: per100(values), source: 'product' as const, ref: code, shop,
})))

/** Alles auf einmal. Was der Lebensmittelliste fehlt, fehlt auch hier. */
export function allPieces(foods: Food[]): Piece[] {
  const baker = fromList(BAKERY.map(([group, list]) => [group, list.map(([name, code, amount, also]) => [name, code, [amount], also])]), TYPICAL, 'g', foods)
  const fresh = FRESH.flatMap(([shop, list]) => list.flatMap(([name, like, amount]) => {
    const same = baker.find((p) => p.name === like)
    return same ? [{ ...same, id: `${shop}:${name}`, name, group: 'Backecke', also: '', amount: amount ?? same.amount, shop, average: true }] : []
  }))
  return [...baker, ...fresh, ...SHOP_PIECES]
}
/** Bei diesen Wörtern ist sicher Gebäck gemeint. */
export const BAKED = /broetch|semmel|schripp|weck|rundst|bre[zt]|laugen|croissant|hoernchen|schneck|berliner|krapf|kreppel|donut|doughnut|muffin|plunder|baguette|backeck/
