// Stammlokale: Bild und Markise passen zum Namen, bis jemand selbst wählt.
import type { Favorite } from './types.ts'

export type Tone = 'red' | 'green' | 'gold' | 'blue'
/** Bild, Name für Vorlesehilfen, Farbe der Markise und woran man es am Namen erkennt. */
const KINDS: readonly [picture: string, label: string, tone: Tone, words: RegExp][] = [
  ['doner', 'Döner', 'red', /döner|doener|kebab|kebap|türk|istanbul|ankara|imbiss/],
  ['pizza', 'Pizza', 'green', /pizz|italien|ristorante|trattoria|osteria|napoli|roma\b/],
  ['cheeseburger', 'Burger', 'gold', /burger|diner|grill|steak|american/],
  ['currywurst', 'Currywurst', 'red', /curry ?wurst|wurst|pommes|frit/],
  ['gyros', 'Gyros', 'blue', /griech|gyros|taverna|akropolis|athen|kreta/],
  ['sushi', 'Sushi', 'red', /sushi|japan|poke|tokio|tokyo/],
  ['ramen', 'Nudelsuppe', 'gold', /asia|china|chines|thai|viet|wok|ramen|pho\b|korea|saigon|hanoi/],
  ['spaghetti', 'Pasta', 'green', /pasta|nudel|vapiano/],
  ['schnitzel', 'Schnitzel', 'green', /gast(hof|haus|stätte)|wirt|brauhaus|krug|schnitzel|stube|biergarten|restaurant/],
  ['bento', 'Kantine', 'blue', /kantine|mensa|betrieb|büro|arbeit|schule|kita|casino/],
  ['salad', 'Salat', 'green', /salat|bowl|vegan|veggie/],
  ['coffee', 'Café', 'gold', /caf[eé]|kaffee|coffee|bäcke|back|konditor|starbucks/],
]
export const PLACE_PICTURES = KINDS.map(([picture, label]) => ({ picture, label }))
export const pictureFor = (name: string): string => KINDS.find(([, , , words]) => words.test(name.toLowerCase()))?.[0] ?? KINDS[0][0]
export const toneOf = (picture: string): Tone => KINDS.find(([p]) => p === picture)?.[2] ?? 'red'

/** Gerichte eines Lokals. null: Lieblinge ohne Lokal. */
export const dishesAt = (favorites: Favorite[] | undefined, place: string | null): Favorite[] => (favorites ?? []).filter((f) => (f.place_id ?? null) === place)
export const dishCount = (n: number) => (n === 0 ? 'Noch leer' : n === 1 ? '1 Gericht' : `${n} Gerichte`)
