import { berlin, suggestMeal } from './dates.ts'
import { defaultName, iconFor, pickPer100, uid } from './nutrition.ts'
import type { MealDraft, OffProduct } from './api.ts'
import type { Target } from './router.ts'
import { type Favorite, type Food, type Icon, type Item, MEALS, type Meal, type Product, type ProductInput } from './types.ts'

/** Noch nicht gespeicherte Mahlzeit. Lebt nur im Arbeitsspeicher. */
export interface Draft extends MealDraft { photo?: boolean; fatQuestion?: string | null }

let current: Draft | null = null
export const getDraft = () => current
export const setDraft = (d: Draft | null) => { current = d }

/** Das gewählte Foto liegt nur hier und wird nach der Auswertung verworfen. */
let photo: Blob | null = null
export const setPhoto = (f: Blob | null) => { photo = f }
export const takePhoto = () => { const f = photo; photo = null; return f }

export function newDraft(target: Target, items: Item[], name?: string, icon?: Icon): Draft {
  const now = berlin()
  const meal = MEALS.find((m) => m === target.meal) ?? suggestMeal(now.time)
  return { name: name ?? defaultName(items), icon: icon ?? iconFor(items), meal: meal as Meal, day: target.day ?? now.day, time: now.time, items }
}

export const itemFromFood = (f: Food): Item => ({
  key: uid(), name: f.name, amount: 100, unit: 'g', per100: pickPer100(f), source: 'bls', source_ref: f.code,
})

export const itemFromProduct = (p: ProductInput | Product, save = false): Item => ({
  key: uid(), name: p.brand && !p.name.toLowerCase().includes(p.brand.toLowerCase()) ? `${p.name} (${p.brand})` : p.name,
  amount: p.serving ?? 100, unit: p.base_unit, per100: pickPer100(p),
  source: p.source === 'manual' ? 'manual' : 'product', source_ref: p.barcode, product: save ? p : undefined,
})

export const itemsFromFavorite = (f: Favorite): Item[] =>
  f.items.map(({ icon: _icon, ...i }) => ({ ...i, key: uid(), per100: pickPer100(i.per100) }))

export const productFromOff = ({ prepared: _p, ...p }: OffProduct): ProductInput => ({ ...p, source: 'off' })
