import type { Total } from './nutrition.ts'

const whole = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 })
const one = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })
const two = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2, useGrouping: false })

export const int = (n: number) => whole.format(n)
export const NA = 'k. A.'
/** Gramm mit höchstens einer Nachkommastelle. */
export const dec = (n: number | null) => (n === null ? NA : one.format(n))
export const plain = (n: number | null) => (n === null ? '' : two.format(n))

/** "92 g", "mind. 62 g" bei Lücken, "k. A." wenn gar nichts bekannt ist. */
export function grams(t: Total, digits = 0): string {
  if (!t.known) return NA
  return `${t.missing ? 'mind. ' : ''}${digits ? one.format(t.value) : int(t.value)}\u00a0g`
}

/** Liest "12,5", "12.5" und "2.500". Leer oder ungültig ergibt null. */
export function parseNumber(text: string): number | null {
  let t = text.trim().replace(/\s/g, '')
  if (/^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/.test(t)) t = t.replaceAll('.', '')
  if (!/^(\d+([.,]\d*)?|[.,]\d+)$/.test(t)) return null
  return Number(t.replace(',', '.'))
}
