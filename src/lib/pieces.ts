// Was man an einer Theke antippt: Backwaren, Imbiss, Getränke. Immer mit der Menge eines Stücks.
import type { Values } from '../data/drinks.ts'
import { pickPer100, portion, uid } from './nutrition.ts'
import type { Food, Item, Per100, Source, Unit } from './types.ts'

/** label: „groß“, „Stück“. Ohne Wort steht nur die Menge da. */
export interface Size { amount: number; label?: string }
export type SizeInput = number | readonly [amount: number, label: string]
export interface Piece {
  id: string; name: string; group: string; also: string
  /** Menge eines Stücks in der ersten Größe. */
  amount: number; unit: Unit; per100: Per100; source: Source; ref: string
  sizes?: Size[]
  /** Markt oder Kette. */
  shop?: string
  /** Übliche Werte der Sorte, keine Angabe des Marktes. */
  average?: boolean
  /** Den Namen gibt es nur dort, so etwas findet die Suche auch ohne Markt. */
  own?: boolean
}

export const per100 = ([kcal, protein, carbs, fat, sugar, fiber, sat_fat, salt]: Values): Per100 => ({ kcal, protein, carbs, fat, sugar, fiber, sat_fat, salt })
export const sizeOf = (s: SizeInput): Size => (typeof s === 'number' ? { amount: s } : { amount: s[0], label: s[1] })

/** Baut die Karten einer Theke. Was der Lebensmittelliste fehlt, fehlt auch hier. */
export function fromList(groups: readonly (readonly [title: string, list: readonly (readonly [name: string, code: string, sizes: readonly SizeInput[], also?: string])[]])[], packed: Readonly<Record<string, Values>>, unit: Unit, foods: Food[]): Piece[] {
  const known = new Map(foods.map((f) => [f.code, f]))
  return groups.flatMap(([group, list]) => list.flatMap(([name, code, inputs, also = '']): Piece[] => {
    const food = known.get(code)
    const sizes = inputs.map(sizeOf)
    const piece = { id: name, name, group, also, amount: sizes[0].amount, unit, ref: code, ...(sizes.length > 1 || sizes[0].label ? { sizes } : {}) }
    return code in packed ? [{ ...piece, per100: per100(packed[code]), source: 'product' }] : food ? [{ ...piece, per100: pickPer100(food), source: 'bls' }] : []
  }))
}
export const codesOf = (groups: readonly (readonly [string, readonly (readonly [string, string, ...unknown[]])[]])[], packed: object) =>
  [...new Set(groups.flatMap(([, list]) => list.map(([, code]) => code)))].filter((code) => !(code in packed))

const liters = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 })
/** „0,33 l“, „60 ml“, „350 g“ */
export const amountText = (amount: number, unit: Unit) => (unit === 'ml' && amount >= 200 ? `${liters.format(amount / 1000)}\u00a0l` : `${liters.format(amount)}\u00a0${unit}`)

export const pieceKcal = (p: Piece, amount = p.amount) => portion(p.per100.kcal, amount)
export const itemFromPiece = (p: Piece, pieces = 1, amount = p.amount): Item => ({
  key: uid(), name: p.shop ? `${p.name} (${p.shop})` : p.name, amount, pieces, unit: p.unit, per100: p.per100, source: p.source, source_ref: p.ref,
})

const flat = (s: string) => s.toLowerCase().replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue').replaceAll('ß', 'ss').normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').replace(/\bmc donald/g, 'mcdonald').trim()
/** Auch die Mehrzahl trifft: Semmeln, Brezeln, Croissants, Schnecken. */
const stem = (w: string) => (w.length > 5 ? w.replace(/(en|n|s)$/, '') : w)

/** Findet auch, wie es anderswo heißt: Semmel, Schrippe, Weckle. sure: Hier ist sicher etwas aus dieser Theke gemeint, typical hilft dabei. */
export function findPieces(query: string, all: Piece[], typical?: RegExp): { list: Piece[]; sure: boolean } {
  const text = flat(query)
  const asked = text.split(' ').filter(Boolean).map(stem)
  if (text.length < 2) return { list: [], sure: false }
  const tight = (s: string) => flat(s).replaceAll(' ', '')
  const shops = new Set(all.flatMap((p) => (p.shop ? flat(p.shop).split(' ').map(stem) : [])))
  // „Lidl Croissant“ meint zuerst das Croissant
  const start = asked.filter((w) => !shops.has(w)).join(' ')
  const hits = all.flatMap((p) => {
    // Dieselben Werte nicht für jeden Markt wiederholen, außer jemand nennt den Markt
    if (p.average && !p.own && !tight(query).includes(tight(p.shop!))) return []
    const name = ` ${flat(p.name)}`, rest = ` ${flat(`${p.also} ${p.shop ?? ''}`)}`
    if (!asked.every((w) => name.includes(w.length > 2 ? w : ` ${w}`) || rest.includes(` ${w}`))) return []
    return [{ p, rank: !start ? 0 : stem(name.trim()) === start ? 3 : rest.includes(` ${start}`) ? 2 : name.startsWith(` ${start}`) ? 1 : 0 }]
  }).sort((a, b) => b.rank - a.rank)
  return { list: hits.map((h) => h.p), sure: hits[0]?.rank === 3 || typical?.test(text) === true }
}
