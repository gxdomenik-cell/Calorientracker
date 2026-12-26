import type { OffProduct } from './api.ts'
import type { Body } from './plan.ts'

export const NUTRIENTS = ['kcal', 'protein', 'carbs', 'fat', 'sugar', 'fiber', 'sat_fat', 'salt'] as const
export type Nutrient = (typeof NUTRIENTS)[number]
/** Werte je 100 g oder 100 ml. null heißt: nicht bekannt, nie 0. */
export type Per100 = Record<Nutrient, number | null>

export const MEALS = ['fruehstueck', 'mittag', 'abend', 'snack'] as const
export type Meal = (typeof MEALS)[number]
export const MEAL_NAMES: Record<Meal, string> = {
  fruehstueck: 'Frühstück', mittag: 'Mittagessen', abend: 'Abendessen', snack: 'Snack',
}

export const ICONS = ['bowl', 'bread', 'fruit', 'vegetable', 'meat', 'fish', 'egg', 'dairy', 'pasta_rice', 'soup', 'salad',
  'fastfood', 'sweet', 'nuts', 'drink', 'other'] as const
export type Icon = (typeof ICONS)[number]

export type Unit = 'g' | 'ml'
export type Source = 'bls' | 'product' | 'ai_estimate' | 'manual'

export interface Entry {
  id: string
  day: string
  meal: Meal
  name: string
  /** Die ganze Menge, also alle Stück zusammen. */
  amount: number
  pieces?: number
  unit: Unit
  kcal_100: number
  protein_100: number | null
  carbs_100: number | null
  fat_100: number | null
  sugar_100: number | null
  fiber_100: number | null
  sat_fat_100: number | null
  salt_100: number | null
  kcal: number
  protein: number | null
  carbs: number | null
  fat: number | null
  source: Source
  source_ref: string | null
  created_at: string
  eaten_at: string
  group_id: string
  group_name: string | null
  icon: Icon
}

export type Food = { code: string; name: string } & Per100

export type ProductInput = {
  barcode: string | null
  name: string
  brand: string | null
  base_unit: Unit
  serving: number | null
  source: 'off' | 'label' | 'manual'
  /** Packungsbild bei Open Food Facts, nie ein eigenes Foto. */
  image_url?: string | null
} & Per100
export type Product = ProductInput & { id: string; updated_at: string }

/** Eine Zutat in der Prüfansicht, noch nicht gespeichert. */
export interface Item {
  key: string
  id?: string
  name: string
  /** Menge für ein Stück. */
  amount: number
  /** Wie oft, ohne Angabe einmal. */
  pieces?: number
  unit: Unit
  per100: Per100
  source: Source
  source_ref: string | null
  range?: [number, number]
  /** Mögliche Sorten aus dem Foto. sure: eindeutig gelesen. */
  choices?: OffProduct[]
  sure?: boolean
  image?: string | null
  /** Wird beim Speichern in den eigenen Bestand übernommen. */
  product?: ProductInput
}

export interface Favorite { id: string; name: string; items: FavoriteItem[]; /** Gehört als Gericht zu diesem Stammlokal. */ place_id?: string | null }
/** Ein Stammlokal. Seine Gerichte sind Lieblinge mit place_id. */
export interface Place { id: string; name: string; picture: string }
export type FavoriteItem = Omit<Item, 'key' | 'id' | 'range' | 'product' | 'choices' | 'sure' | 'image'> & { icon?: Icon; meal?: Meal }

/** Ein eigenes Rezept, so wie es gespeichert wird. */
export interface OwnRecipe {
  id: string
  name: string
  meals: Meal[]
  portions: number
  minutes: number | null
  steps: string | null
  /** Gramm, die das fertige Gericht wiegt. Leer heißt: Summe der Zutaten. */
  weight: number | null
  items: FavoriteItem[]
}

export interface Settings extends Body {
  display_name: string | null
  goal_kcal: number | null
  goal_protein: number | null
  goal_carbs: number | null
  goal_fat: number | null
  /** Freunde sehen, was es heute gab. Von sich aus sieht es niemand. */
  share_food: boolean
  /** Beim nächsten Öffnen einmal nach dem Wunschgewicht fragen. */
  ask_target: boolean
}
