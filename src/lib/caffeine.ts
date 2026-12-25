// Koffein-Zähler. Die Lebensmittelliste kennt kein Koffein, deshalb stehen die Mengen hier.
// Quellen: Näherungswerte des Bundesinstituts für Risikobewertung (nach EFSA 2015), bei Marken die Angabe der Packung (Open Food Facts, ODbL).
import { total, type Total } from './nutrition.ts'
import type { Entry, Item } from './types.ts'

/** Milligramm je 100 ml, oder je Tasse, wenn die Größe nichts ausmacht. null: enthält Koffein, aber wie viel ist unbekannt. */
type Dose = number | { cup: number } | null
const [COFFEE, ESPRESSO, BLACK, GREEN, COLA, MIX, ENERGY, MATE] = [45, 133, 22.5, 15, 10.6, 6.6, 32, 20]
/** Cappuccino und Latte macchiato: eine Portion Espresso mit Milch. */
const SHOT = { cup: 80 }

const BLS: Record<string, Dose> = {
  N410100: COFFEE, N410200: COFFEE, N410300: COFFEE, N410400: COFFEE, N410500: COFFEE, N410600: COFFEE, N410800: COFFEE, N411100: ESPRESSO, N411200: ESPRESSO, N414000: SHOT, N418000: SHOT,
  N412900: null, N416000: null, N419000: null, N420100: null, Y997043: null, N630000: BLACK, N630200: BLACK, N630300: BLACK, N630400: BLACK, N630500: BLACK, N630600: BLACK, N630700: BLACK, N630800: BLACK,
  N610100: GREEN, N611000: null, N019000: null, M206300: null, M2H7300: null, N330000: COLA, N331000: COLA, N390100: MIX, P1A3000: null, P1A1100: null, P9A7100: null,
}
const list = (mg: number, codes: string) => codes.split(' ').map((code) => [code, mg] as const)
const PACKED: Record<string, number> = Object.fromEntries([
  ...list(6.6, '4066600103448 4008287949544'), ...list(10, '5449000131836 5449000214799 5000112604450 4048517783425'), ...list(10.7, '4062139025114'), ...list(12, '9120047340011'), ...list(13, '9002490278984'),
  ...list(14.2, '4335619036840'), ...list(16, '7394376623769 7394376623820 4260407955600 4070308099002'), ...list(18, '4260031874278'), ...list(20, '4002846034504 4029764001807 4280001274044 4002846034894 4002846936501 4262525410092'),
  ...list(21, '4262426520302'), ...list(22, '4029764001814 4388860668797 4337256246125 4337256263351'), ...list(23, '7640150491001 7640150491407'), ...list(25, '4260107220015'), ...list(27, '4316268716314'),
  ...list(30, '5060335635242 42391951 4260416220010 4311501671627 5060751212249 42413660 4047247339773 5060947541153 4337256555333 4062139026210 4002846956004'), ...list(31, '4060800160683 4062139004454'),
  ...list(31.5, '5760466997225'), ...list(31.8, '4260287187498 4061462652479'), ...list(34, '4002334110314 4002334118860'), ...list(35, '20036850 20036935 4337256188968'), ...list(37, '5760466920490 5711953117879 4002334118853'),
  ...list(44, '4061461317317'), ...list(47, '4335619016200'), ...list(52, '4337256187930 4311501106754'), ...list(55, '4023600017458'), ...list(54.5, '7340131603842'), ...list(56.3, '0889392010190'),
])
const FREE = /koffeinfrei|entkoffeiniert|(ohne|zero|null|no|sans) (koffein|caff?[eé]ine?)|caff?[eé]ine? ?free|decaf/
/** Fertige Getränke mit Namen, der die Sorte verrät. */
const NAMES: [RegExp, Dose][] = [
  [/\benergy|energydrink|\bmonster\b|red[ -]?bull|rockstar|\bbooster\b|28 black|kong strong|effect\b/, ENERGY], [/\bmate\b/, MATE], [/\bspezi\b|mezzo ?mix|schwip|cola[- ]?(mix|orange)/, MIX],
  [/fritz.?kola/, 25], [/\bcola\b|\bcoke\b|\bpepsi\b|\bkola\b/, COLA],
]
/** Selbst zubereitet. Bei gekauften Kaffeegetränken schwankt es zu stark. */
const MADE: [RegExp, Dose][] = [
  [/^(doppelter )?espresso\b/, ESPRESSO], [/^(cappuccino|latte( macchiato)?|flat white|café latte|milchkaffee)\b/, SHOT], [/^(filter|bohnen)?kaffee\b(?! ?kuchen)|^(café crème|americano)/, COFFEE], [/^(schwarz(er )?tee|earl grey)/, BLACK], [/^(grün(er )?tee)/, GREEN],
]
const VAGUE = /kaffee|coffee|espresso|cappuccino|macchiato|\blatte\b|matcha|eistee|ice ?tea|guarana/
const SOLID = /kuchen|torte|eis\b|pudding|joghurt|quark|schokolade|bonbon|gummi|creme|pulver|bohnen|keks|riegel|müsli|kaugummi|sirup/

type Drunk = Pick<Item | Entry, 'name' | 'unit' | 'source' | 'source_ref'>
function doseOf({ name, unit, source, source_ref: ref }: Drunk): Dose {
  if (source === 'bls') return ref !== null && ref in BLS ? BLS[ref] : 0
  if (ref !== null && ref in PACKED) return PACKED[ref]
  const text = name.toLowerCase()
  if (FREE.test(text) || SOLID.test(text)) return 0
  const made = source !== 'product' && MADE.find(([rule]) => rule.test(text))
  if (made) return made[1]
  if (unit !== 'ml') return 0
  return NAMES.find(([rule]) => rule.test(text))?.[1] ?? (VAGUE.test(text) ? null : 0)
}
/** amount: Menge eines Stücks. Ergebnis in Milligramm, null heißt: steckt drin, Menge unbekannt. */
export function caffeine(drink: Drunk, amount: number, pieces = 1): number | null {
  const dose = doseOf(drink)
  return dose === null ? null : typeof dose === 'number' ? (dose * amount * pieces) / 100 : dose.cup * pieces
}
/** Koffein aller Einträge. In der Datenbank steht die Menge aller Stück zusammen. */
export const caffeineOf = (entries: Entry[]): Total => total(entries.map((e) => caffeine(e, e.amount / (e.pieces ?? 1), e.pieces ?? 1)))
