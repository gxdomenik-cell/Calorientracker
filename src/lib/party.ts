// Panda-Party auf der Startseite: Die übrigen Kalorien werden zu Essen.
import { dec, int } from './format.ts'

/** Kalorien je 100 g aus der Lebensmittelliste (ein Test vergleicht sie), Gewicht eines Stücks aus Rezepten und Bäckerei. Ohne Stück zählen Kilos. */
export const TREATS: { picture: string; names: string; code: string; kcal: number; piece?: number }[] = [
  { picture: 'bamboo', names: 'Bambus', code: 'H610100', kcal: 17 },
  { picture: 'banana', names: 'Bananen', code: 'F503100', kcal: 79, piece: 115 },
  { picture: 'berliner', names: 'Berliner', code: 'D7A6400', kcal: 321, piece: 75 },
  { picture: 'strawberry', names: 'Erdbeeren', code: 'F301100', kcal: 38 },
  { picture: 'pretzel', names: 'Brezeln', code: 'B723000', kcal: 282, piece: 85 },
  { picture: 'carrot', names: 'Karotten', code: 'G620100', kcal: 40, piece: 100 },
  { picture: 'croissant', names: 'Croissants', code: 'D771600', kcal: 426, piece: 55 },
  { picture: 'apple', names: 'Äpfel', code: 'F110100', kcal: 58, piece: 150 },
]
/** Mehr fällt nicht vom Himmel, auch wenn mehr hineinpasst. */
const MOST = 34

export interface Party { count: string; names: string; rain: string[] }
/** left: übrige Kalorien, null ohne Ziel oder an einem anderen Tag. turn: die wievielte Party, jedes Mal gibt es etwas anderes. */
export function party(left: number | null, turn: number): Party {
  const fits = TREATS.flatMap((t) => {
    const amount = ((left ?? 0) / t.kcal) * 100
    const n = t.piece ? Math.floor(amount / t.piece) : Math.floor(amount / 100) / 10
    return n >= (t.piece ? 2 : 0.1) ? [{ ...t, n }] : []
  })
  const treat = fits[turn % fits.length]
  if (!treat) return { count: 'Panda-', names: 'Party!', rain: Array.from({ length: 26 }, (_, i) => ['heart', 'bamboo', 'fire', 'strawberry', 'bamboo'][i % 5]) }
  const drops = treat.piece ? Math.min(MOST, treat.n) : 26
  return { count: treat.piece ? int(treat.n) : `${dec(treat.n)}\u00a0kg`, names: treat.names, rain: Array.from({ length: drops }, () => treat.picture) }
}
