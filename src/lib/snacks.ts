// Imbiss: Gerichte aus dem Bundeslebensmittelschlüssel, dazu die Ketten mit ihren eigenen Angaben.
import { CHAINS } from '../data/chains.ts'
import { SNACKS, TYPICAL_SNACKS } from '../data/snacks.ts'
import { codesOf, fromList, per100, type Piece, sizeOf } from './pieces.ts'
import type { Food } from './types.ts'

export const SNACK_CODES = codesOf(SNACKS, TYPICAL_SNACKS)
export const CHAIN_NAMES = CHAINS.map(([shop]) => shop)
/** Wie die Leute sie auch nennen. */
const ALSO: Record<string, string> = { 'McDonald’s': 'McDonalds Mc Donalds Mcces Mäckes', 'Burger King': 'BK Burgerking', KFC: 'Kentucky Fried Chicken' }
/** Was es dort gibt, wozu sich aber keine Angabe findet: gerechnet mit dem gleichen Gericht einer anderen Kette oder vom Imbiss. */
const LIKE: readonly (readonly [shop: string, name: string, like: string, also?: string])[] = [
  ['McDonald’s', 'Cheeseburger', 'Burger King:Cheeseburger'], ['McDonald’s', 'Doppel-Cheeseburger', 'Burger King:Double Cheeseburger', 'Double'], ['McDonald’s', 'McChicken', 'Burger King:Crispy Chicken', 'Chickenburger'],
  ['KFC', 'Zinger Burger', 'Burger King:Crispy Chicken', 'Chickenburger'], ['KFC', 'Twister', 'Burger King:Crispy Chicken Tortilla', 'Wrap'], ['KFC', 'Filet Bites', 'Burger King:King Nuggets', 'Nuggets'], ['KFC', 'Krautsalat', 'Krautsalat', 'Coleslaw'],
]

const CHAIN_PIECES: Piece[] = CHAINS.flatMap(([shop, groups]) => groups.flatMap(([group, list]) => list.map(([name, ref, inputs, values, also = '']): Piece => {
  const sizes = inputs.map(sizeOf)
  return { id: `${shop}:${name}`, name, group, also: `${also} ${ALSO[shop] ?? ''}`, amount: sizes[0].amount, unit: 'g', per100: per100(values), source: 'product', ref, shop, ...(sizes.length > 1 || sizes[0].label ? { sizes } : {}) }
})))

/** Alles auf einmal. Was der Lebensmittelliste fehlt, fehlt auch hier. */
export function allSnacks(foods: Food[]): Piece[] {
  const known = [...fromList(SNACKS, TYPICAL_SNACKS, 'g', foods), ...CHAIN_PIECES]
  const usual = LIKE.flatMap(([shop, name, like, also = '']): Piece[] => {
    const same = known.find((p) => p.id === like)
    // McChicken heißt nur dort so, einen Cheeseburger gibt es überall
    return same ? [{ ...same, id: `${shop}:${name}`, name, group: 'Weitere', also: `${also} ${ALSO[shop] ?? ''}`, shop, average: true, own: !known.some((p) => p.name === name) }] : []
  })
  return [...known, ...usual]
}
