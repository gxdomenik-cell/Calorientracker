// Kleine Überraschung: Wer ein Monster einträgt, sammelt Karten. Ohne ein einziges Monster ist davon nirgends etwas zu sehen.
import type { Entry } from './types.ts'

/** can: Farbe der Dose, mark: Gesicht darauf, from und to: Hintergrund der Karte, pic: Bild neben der Dose. */
export interface Sort { id: string; name: string; can: string; mark: string; from: string; to: string; pic: string }
export type Sip = Pick<Entry, 'id' | 'name' | 'group_name' | 'amount' | 'pieces' | 'unit' | 'day' | 'kcal_100'>
export interface Card { sort: Sort; count: number; first: string; kcal: number }

type Row = [rule: RegExp, id: string, name: string, can: string, mark: string, from: string, to: string, pic: string]
/** Die erste passende Zeile gewinnt, deshalb stehen die allgemeinen Namen unten. */
const SORTS: Row[] = [
  [/mango ?loco/, 'mango-loco', 'Mango Loco', '#1C6FB8', '#FFC22E', '#FFD36B', '#E2701A', 'mango'],
  [/pacific/, 'pacific', 'Pacific Punch', '#B3202C', '#FFD9A0', '#FF9D7A', '#A01E33', 'cherry'],
  [/pipeline|pineline/, 'pipeline', 'Pipeline Punch', '#E8578C', '#FFF1C9', '#FFC1D6', '#D2447C', 'orange'],
  [/\brio\b/, 'rio', 'Rio Punch', '#1E9A63', '#FFE25A', '#FFE98A', '#1B8E5E', 'kiwi'],
  [/viking/, 'viking', 'Viking Berry', '#26468F', '#BFE0FF', '#9CC4FF', '#2A3F8C', 'blueberry'],
  [/bad ?apple/, 'bad-apple', 'Bad Apple', '#3A0F16', '#F24A3D', '#F58A6C', '#7C1420', 'apple'],
  [/monarch/, 'monarch', 'Monarch', '#E98A2B', '#2B1608', '#FFD59A', '#D2651B', 'peach'],
  [/khaoti|chaoti/, 'khaotic', 'Khaotic', '#F07F1E', '#FFF3C4', '#FFCB7D', '#C64F12', 'orange'],
  [/ripper/, 'ripper', 'Ripper', '#F2C21B', '#3B2A06', '#FFEC9A', '#D69A0D', 'pineapple'],
  [/aussie|lemonade/, 'aussie', 'Aussie Lemonade', '#F4D33B', '#1F5A8A', '#FFF3A6', '#D9A816', 'lemon'],
  [/mixxd|mixed/, 'mixxd', 'Mixxd Punch', '#5A2A86', '#F3C6FF', '#D6A8F5', '#572581', 'grapes'],
  [/assault/, 'assault', 'Assault', '#2B2B2E', '#F0392B', '#F4877B', '#8E1A1A', 'cherry'],
  [/nitro/, 'nitro', 'Nitro', '#123B3A', '#59E0C8', '#A5F0E2', '#14655F', 'feather'],
  [/lando/, 'lando', 'Lando Norris', '#16202B', '#D8F32B', '#EBF98E', '#4F7A12', 'trophy'],
  [/vr ?\/? ?46|rossi/, 'vr46', 'VR46', '#F3E11B', '#1B3FA0', '#FFF59A', '#2447A8', 'bike'],
  [/doctor/, 'doctor', 'The Doctor', '#F5C90F', '#C4271C', '#FFE98A', '#D98A0B', 'orange'],
  [/top speed/, 'top-speed', 'Top Speed', '#C9CED4', '#E23B2E', '#F1F4F7', '#8A3A34', 'fire'],
  [/rehab.*(berry|beer)/, 'rehab-berry', 'Rehab Wild Berry', '#7A2C6B', '#FFD0F0', '#EDB3E0', '#6C2560', 'blueberry'],
  [/rehab.*(peach|pfirsich)/, 'rehab-peach', 'Rehab Peach', '#F0A15E', '#6B2A0B', '#FFDDBB', '#CF6E2E', 'tea'],
  [/rehab/, 'rehab', 'Rehab Tea', '#E8C94A', '#5A3B06', '#FFF0B0', '#B98A17', 'tea'],
  [/espresso|java|coffee|kaffee|latte/, 'espresso', 'Espresso', '#4A2C1A', '#F1D9B5', '#E3C49C', '#5B341C', 'coffee'],
  [/peachy/, 'peachy', 'Peachy Keen', '#F9B79C', '#A33E1F', '#FFE2D3', '#E07F5A', 'peach'],
  [/ruby|fantasy/, 'ruby', 'Ruby Red', '#E5495A', '#FFE3DE', '#FFB9B6', '#C02A44', 'orange'],
  [/fiesta/, 'fiesta', 'Ultra Fiesta', '#22A7C4', '#FFE05C', '#A9EBF3', '#D9791C', 'mango'],
  [/\bros[ae]\b/, 'rosa', 'Ultra Rosá', '#F2A9BE', '#9C2850', '#FFDCE6', '#DB6C90', 'strawberry'],
  [/paradise/, 'paradise', 'Ultra Paradise', '#7CC24A', '#F4FFD8', '#D9F3AE', '#4D9130', 'kiwi'],
  [/ultra gold|\bgold\b/, 'gold', 'Ultra Gold', '#D9A92E', '#FFF7D6', '#FFE9A3', '#B07B10', 'pineapple'],
  [/beast/, 'beast', 'Ultra Beast', '#D8DEE3', '#4B5AA8', '#EEF3F8', '#5B6BB4', 'leopard'],
  [/sunrise/, 'sunrise', 'Ultra Sunrise', '#F58B2C', '#FFF2C2', '#FFD796', '#DB5F17', 'sun'],
  [/violet|purple/, 'violet', 'Ultra Violet', '#8C62C9', '#F1E3FF', '#DCC5FA', '#6B3FB0', 'grapes'],
  [/watermelon|wassermelone/, 'watermelon', 'Ultra Watermelon', '#E8505B', '#D9F7C2', '#FFC0C2', '#3F9447', 'melon'],
  [/strawberry|erdbeer/, 'strawberry', 'Strawberry Dreams', '#F48BA6', '#FFF4E4', '#FFD3DE', '#D84E74', 'strawberry'],
  [/ultra red/, 'ultra-red', 'Ultra Red', '#C92A35', '#FFE0DC', '#FFABA5', '#A31826', 'cherry'],
  [/ultra blue/, 'ultra-blue', 'Ultra Blue', '#3C8FD6', '#EAF6FF', '#BFE2FF', '#2767AF', 'blueberry'],
  [/ultra black/, 'ultra-black', 'Ultra Black', '#1E1F24', '#D9DDE6', '#C9CEDA', '#3A3D49', 'cherry'],
  [/absolut/, 'absolutely', 'Absolutely Zero', '#DDE7EE', '#2C7FC4', '#E4F3FF', '#4287BE', 'water'],
  [/ultra/, 'ultra', 'Ultra White', '#EEF1F3', '#7D8B96', '#FFFFFF', '#93A5B1', 'lemon'],
  [/zero|sugar ?free|zuckerfrei/, 'zero', 'Zero Sugar', '#23262A', '#F2F6F2', '#DDEBD2', '#4B6B45', 'moon'],
]
const ORIGINAL: Sort = { id: 'original', name: 'Original', can: '#15181A', mark: '#8BE03A', from: '#C4F08E', to: '#3E8A1E', pic: 'fire' }
/** Farben für Sorten, die hier noch niemand kennt. */
const OTHERS = [['#2A7F86', '#D6FFF6', '#A9EFE6', '#1F6A72'], ['#7D3FA0', '#FFE3B0', '#E2BFF5', '#6A2F8C'], ['#C4572B', '#FFF0C9', '#FFCFA8', '#A64320'], ['#3558A6', '#FFD7E4', '#BCD0FF', '#2C4990'], ['#A02C54', '#D4FFD9', '#F7B9CE', '#8A2447']]
const OTHER_PICS = ['candy', 'pineapple', 'orange', 'cherry', 'grapes']

const NOISE = /\b(monster|energy|drinks?|energydrinks?|original|classic|klassisch|juiced|juice'?d|punch|green|dosen?|cans?|flavou?r|geschmack|the|eu|bg|de|\d+([.,]\d+)?|m?l|pack|x)\b/g
/** Süßes und Knabberzeug mit Monster im Namen. */
const FOOD = /munch|backe|\bbake|keks|cookie|alarm|capri|pudding|quark|joghurt|chips|muffin|burger|gummi|riegel|kuchen|slush/
const fold = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
const title = (text: string) => text.replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase())

/** Welche Sorte Monster das ist, null für alles andere. */
export function sortOf(e: Pick<Sip, 'name' | 'group_name' | 'unit'>): Sort | null {
  const group = fold(e.group_name ?? '')
  let text = fold(e.name)
  // Eine KI nennt die Zutat manchmal nur „Energy Drink“, die Mahlzeit aber „Monster“
  if (!/\bmonster\b/.test(text) && /energy|energie/.test(text) && /\bmonster\b/.test(group)) text = group
  if (!/\bmonster\b/.test(text) || FOOD.test(text)) return null
  const row = SORTS.find(([rule]) => rule.test(text))
  if (row) {
    const [, id, name, can, mark, from, to, pic] = row
    return { id, name, can, mark, from, to, pic }
  }
  const rest = text.replace(NOISE, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  if (!rest) return ORIGINAL
  // Unbekannte Sorte: nur Getränke, sonst zählte jedes Gericht mit Monster im Namen
  if (e.unit !== 'ml') return null
  const n = [...rest].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 7) % OTHERS.length
  const [can, mark, from, to] = OTHERS[n]
  return { id: `neu-${rest.replaceAll(' ', '-')}`, name: title(rest).slice(0, 28), can, mark, from, to, pic: OTHER_PICS[n] }
}

/** Eine Dose hat 500 ml. Auch eine kleinere gibt eine Karte. */
export const cansOf = ({ amount, pieces = 1 }: Pick<Entry, 'amount' | 'pieces'>) => pieces * Math.max(1, Math.round(amount / pieces / 500))

/** Je mehr Dosen einer Sorte, desto edler ihre Karte. Es zählt alles seit der ersten Dose. */
export const TIERS = [
  { id: 'normal', name: 'Normal', from: 1 }, { id: 'bronze', name: 'Bronze', from: 5 }, { id: 'silver', name: 'Silber', from: 15 }, { id: 'gold', name: 'Gold', from: 30 }, { id: 'rainbow', name: 'Rainbow', from: 50 },
] as const
export const tierIndex = (count: number) => Math.max(0, TIERS.findLastIndex((t) => count >= t.from))
export const tierOf = (count: number) => TIERS[tierIndex(count)]

/** Alle Karten in der Reihenfolge, in der sie dazukamen. sips: vom ältesten zum neuesten. */
export function collect(sips: Omit<Sip, 'id'>[]): Card[] {
  const cards = new Map<string, Card>()
  for (const sip of sips) {
    const sort = sortOf(sip)
    if (!sort) continue
    const card = cards.get(sort.id)
    if (card) { card.count += cansOf(sip); card.kcal = sip.kcal_100 } else cards.set(sort.id, { sort, count: cansOf(sip), first: sip.day, kcal: sip.kcal_100 })
  }
  return [...cards.values()]
}

export type Drunk = Pick<Sip, 'name' | 'group_name' | 'unit' | 'amount' | 'pieces'>
/** before: Karten dieser Sorte vor dem Eintragen. */
export interface Win { cards: { sort: Sort; gained: number; before: number }[]; first: boolean }
/** Was beim Speichern dazukommt. old: die Zeilen derselben Mahlzeit vor dem Bearbeiten, had: alles bisher Gesammelte. */
export function winOf(fresh: Drunk[], old: Drunk[], had: Sip[]): Win | null {
  const count = (list: Drunk[]) => {
    const sums = new Map<string, { sort: Sort; n: number }>()
    for (const d of list) {
      const sort = sortOf(d)
      if (sort) sums.set(sort.id, { sort, n: (sums.get(sort.id)?.n ?? 0) + cansOf(d) })
    }
    return sums
  }
  const was = count(old)
  const owned = collect(had)
  const cards = [...count(fresh).values()].map(({ sort, n }) => ({ sort, gained: n - (was.get(sort.id)?.n ?? 0), before: owned.find((c) => c.sort.id === sort.id)?.count ?? 0 })).filter((c) => c.gained > 0)
  return cards.length ? { cards, first: owned.length === 0 } : null
}
