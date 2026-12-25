import { type Base, type Kit, KITS, type Part, TYPICAL_PARTS } from '../data/kit.ts'
import { pickPer100, portion, total, type Total, uid } from './nutrition.ts'
import { per100 } from './pieces.ts'
import type { Food, Item, Per100 } from './types.ts'

const parts = (kit: Kit) => kit.groups.flatMap(([, list]) => list)
export const KIT_CODES = [...new Set(KITS.flatMap((k) => [...k.bases.map((b) => b.code), ...parts(k).map(([, code]) => code)]))].filter((c): c is string => c !== null && !(c in TYPICAL_PARTS))
export const kitOf = (id: string | null) => KITS.find((k) => k.id === id) ?? KITS[0]
export const partOf = (kit: Kit, name: string): Part | undefined => parts(kit).find(([n]) => n === name)

/** Eine Portion in Gramm, auf einer großen Pizza liegt mehr. */
export const partGrams = (part: Part, base: Base) => Math.round(part[2] * (base.factor ?? 1))
const NAMES: Partial<Record<Base['form'], string>> = { wrap: 'Dürüm', tray: 'Dönerbox', salad: 'Burger ohne Brötchen' }
export const kitName = (kit: Kit, base: Base) => NAMES[base.form] ?? kit.name

/** Alles, was draufliegt, als Zutaten. chosen in der Reihenfolge des Antippens, doppelt heißt zwei Portionen. */
export function kitItems(kit: Kit, base: Base, chosen: string[], foods: Food[]): Item[] {
  const values = (code: string): { per100: Per100; source: Item['source'] } | null => {
    if (code in TYPICAL_PARTS) return { per100: per100(TYPICAL_PARTS[code]), source: 'product' }
    const food = foods.find((f) => f.code === code)
    return food ? { per100: pickPer100(food), source: 'bls' } : null
  }
  const item = (name: string, code: string, amount: number, pieces: number): Item[] => {
    const found = values(code)
    return found ? [{ key: uid(), name, amount, pieces, unit: 'g', ...found, source_ref: code }] : []
  }
  const breads: Record<Base['form'], string> = { pocket: 'Fladenbrot', wrap: 'Dürüm-Fladen', tray: 'Pommes', bun: base.name, salad: '', pizza: 'Pizzateig', sub: 'Sub-Brot', longsub: 'Sub-Brot' }
  return [
    ...(base.code ? item(breads[base.form], base.code, base.grams, 1) : []),
    ...[...new Set(chosen)].flatMap((name) => { const part = partOf(kit, name); return part ? item(name, part[1], partGrams(part, base), chosen.filter((n) => n === name).length) : [] }),
  ]
}
export const itemsKcal = (items: Item[]): Total => total(items.map((i) => { const one = portion(i.per100.kcal, i.amount); return one === null ? null : one * (i.pieces ?? 1) }))
