import { findProduct, lookupBarcode, type OffProduct } from './api.ts'
import { itemFromProduct, productFromOff } from './draft.ts'
import type { Item } from './types.ts'

/** Ergebnis zu einem Strichcode: fertig zum Eintragen, oder unvollständig bzw. unbekannt (product null). */
export type Found = { item: Item } | { code: string; product: OffProduct | null }

export async function findByCode(code: string): Promise<Found> {
  const own = await findProduct(code)
  if (own) return { item: itemFromProduct(own) }
  const result = await lookupBarcode(code)
  if (!result.found) return { code, product: null }
  const p = result.product
  const complete = [p.kcal, p.protein, p.carbs, p.fat].every((v) => v !== null)
  return complete && !p.prepared ? { item: itemFromProduct(productFromOff(p), true) } : { code, product: p }
}
