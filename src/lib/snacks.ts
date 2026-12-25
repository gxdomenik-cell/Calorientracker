// Imbiss: Gerichte aus dem Bundeslebensmittelschlüssel, später dazu die Ketten mit ihren eigenen Angaben.
import { SNACKS, TYPICAL_SNACKS } from '../data/snacks.ts'
import { codesOf, fromList, type Piece } from './pieces.ts'
import type { Food } from './types.ts'

export const SNACK_CODES = codesOf(SNACKS, TYPICAL_SNACKS)
export const allSnacks = (foods: Food[]): Piece[] => fromList(SNACKS, TYPICAL_SNACKS, 'g', foods)
