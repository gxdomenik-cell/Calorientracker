import { DRINKS, PACKED } from '../data/drinks.ts'
import { codesOf, fromList, type Piece } from './pieces.ts'
import type { Food } from './types.ts'

export const DRINK_CODES = codesOf(DRINKS, PACKED)
export const DRINK_GROUPS = DRINKS.map(([title]) => title)
export const allDrinks = (foods: Food[]): Piece[] => fromList(DRINKS, PACKED, 'ml', foods)
