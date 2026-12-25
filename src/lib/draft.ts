import type { MealDraft, MealScan, OffProduct } from './api.ts'
import { berlin, suggestMeal } from './dates.ts'
import { defaultName, EMPTY, iconFor, per100Of, pickPer100, pieceOf, portion, total, uid, whole } from './nutrition.ts'
import type { Ready } from './quick.ts'
import type { Target } from './router.ts'
import { type Entry, type Favorite, type FavoriteItem, type Food, type Icon, type Item, MEALS, type Meal, type Product, type ProductInput } from './types.ts'

/** Noch nicht gespeicherte Mahlzeit. Lebt nur im Arbeitsspeicher, auch das Foto. */
export interface Draft extends MealDraft { photo?: Blob; fatQuestion?: string | null }

let current: Draft | null = null
export const getDraft = () => current
export const setDraft = (d: Draft | null) => { current = d }

/** Angefangenes Rezept, damit ein Tipp auf Zurück nichts wegwirft. Nur im Arbeitsspeicher. */
export interface RecipeDraft {
  name: string; meals: Meal[]; portions: number; minutes: number | null; steps: string; items: Item[]
  /** Fertiges Gewicht im Verhältnis zu den Zutaten. So stimmt es noch, wenn sich eine Menge ändert. */
  yield: number | null
}
let recipe: { key: string; draft: RecipeDraft } | null = null
export const getRecipeDraft = (key: string) => (recipe?.key === key ? recipe.draft : null)
export const setRecipeDraft = (r: typeof recipe) => { recipe = r }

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
  source: p.source === 'manual' ? 'manual' : 'product', source_ref: p.barcode, product: save ? p : undefined, image: p.image_url,
})

export const itemsFromFavorite = (f: Favorite): Item[] =>
  f.items.map(({ icon: _icon, meal: _meal, ...i }) => ({ ...i, key: uid(), per100: pickPer100(i.per100) }))
export const favoriteItems = (items: Item[], icon: Icon, meal: Meal): FavoriteItem[] =>
  items.map(({ name, amount, pieces, unit, per100, source, source_ref }) => ({ name, amount, pieces, unit, per100, source, source_ref, icon, meal }))
export const readyOf = (f: Favorite): Ready => ({
  name: f.name, icon: f.items[0]?.icon ?? iconFor(f.items), items: itemsFromFavorite(f), favorite: f.id, kcal: total(f.items.map((i) => portion(i.per100.kcal, whole(i)))).value,
})

/** Schon einmal Gegessenes noch einmal, mit denselben Mengen. */
export const itemsFromEntries = (list: Entry[]): Item[] =>
  list.map((e) => ({ key: uid(), name: e.name, ...pieceOf(e), unit: e.unit, per100: per100Of(e), source: e.source, source_ref: e.source_ref }))

/** Kleine Packungen trinkt oder isst man meist ganz, große nicht. */
const wholePack = (p: OffProduct) => (p.size !== null && p.size <= (p.base_unit === 'ml' ? 500 : 100) ? p.size : null)
export const productFromOff = ({ prepared: _p, size: _s, own: _o, image, ...p }: OffProduct): ProductInput =>
  ({ ...p, serving: wholePack({ ...p, prepared: _p, size: _s, image }) ?? p.serving, image_url: image, source: 'off' })

/** Andere Sorte wählen, Menge behalten. */
export const switchProduct = (item: Item, p: OffProduct): Item => ({
  ...itemFromProduct(productFromOff(p), !p.own), key: item.key, id: item.id, amount: item.amount, pieces: item.pieces, choices: item.choices, sure: true,
})

export const itemsFromScan = (scan: Pick<MealScan, 'items'>): Item[] => scan.items.map((i) => {
  const base: Item = {
    key: uid(), name: i.food_name ?? i.name, amount: Math.round(i.grams), unit: i.unit ?? 'g',
    per100: i.per100 ?? EMPTY, source: i.source, source_ref: i.source_ref, range: [i.grams_min, i.grams_max],
  }
  const [first] = i.products ?? []
  return first ? { ...switchProduct({ ...base, choices: i.products }, first), sure: i.sure } : base
})

/** Foto noch einmal auswerten, mit einem Hinweis der Person. */
let again: { photo: Blob; hint: string } | null = null
export const setAgain = (a: typeof again) => { again = a }
export const takeAgain = () => { const a = again; again = null; return a }
