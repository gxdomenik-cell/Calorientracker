import type { OffProduct } from './api.ts'
import type { Food } from './types.ts'

const words = (s: string) => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replaceAll('ß', 'ss').split(/[^a-z0-9]+/).filter(Boolean)
const flat = (s: string) => words(s).join('')
/** Diese Alltagswörter heißen in der Lebensmittelliste anders, die Suche kennt sie trotzdem. */
const BASIC = /^(ei|eier|nudeln?|pasta|spaghetti|penne|makkaroni|fusilli|mohren?|mohrruben?|brokkoli)$/

/**
 * Was steht oben? Bei „Milka“ die Marke, bei „Skyr“ das Lebensmittel.
 * Ungefähre Treffer aus der Lebensmittelliste verschwinden, wenn eindeutig eine Marke gemeint ist: „Milka“ ist keine Milch.
 */
export function arrange(query: string, foods: Food[], products: OffProduct[]): { foods: Food[]; brandsFirst: boolean } {
  const asked = words(query).filter((w) => w.length > 2)
  const text = flat(query)
  if (asked.length === 0 || products.length === 0) return { foods, brandsFirst: false }
  const known = foods.some((f) => asked.some((w) => BASIC.test(w) || flat(f.name).includes(w)))
  const brand = products.slice(0, 3).some((p) => p.brand && (text.startsWith(flat(p.brand)) || flat(p.brand).startsWith(text)))
  const exact = asked.every((w) => flat(`${products[0].brand ?? ''} ${products[0].name}`).includes(w))
  const brandsFirst = brand || (exact && !known)
  return { foods: brandsFirst && !known ? [] : foods, brandsFirst }
}
