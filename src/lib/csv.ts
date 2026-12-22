import { berlin } from './dates.ts'
import { type Entry, MEAL_NAMES } from './types.ts'

const HEAD = ['Datum', 'Uhrzeit', 'Mahlzeit', 'Gericht', 'Lebensmittel', 'Menge', 'Einheit', 'kcal', 'Eiweiß g', 'Kohlenhydrate g', 'Fett g',
  'Zucker g', 'Ballaststoffe g', 'ges. Fett g', 'Salz g', 'Quelle']
const SOURCES = { bls: 'BLS', product: 'Packung', ai_estimate: 'KI-Schätzung', manual: 'Eigene Angabe' }

const number = (n: number | null) => (n === null ? '' : String(Math.round(n * 100) / 100).replace('.', ','))
function cell(text: string): string {
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text // sonst hält Excel den Text für eine Formel
  return /[";\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** Deutsche CSV: Semikolon, Dezimalkomma, UTF-8 mit Kennung für Excel. Fehlende Werte bleiben leer. */
export function entriesToCsv(entries: Entry[]): string {
  const part = (e: Entry, per: number | null) => number(per === null ? null : (per * e.amount) / 100)
  const rows = entries.map((e) => [
    e.day, berlin(e.eaten_at).time, MEAL_NAMES[e.meal], cell(e.group_name ?? ''), cell(e.name), number(e.amount), e.unit,
    number(e.kcal), number(e.protein), number(e.carbs), number(e.fat), part(e, e.sugar_100), part(e, e.fiber_100), part(e, e.sat_fat_100), part(e, e.salt_100),
    SOURCES[e.source],
  ].join(';'))
  return `\uFEFF${[HEAD.join(';'), ...rows].join('\r\n')}\r\n`
}

export async function shareFile(name: string, text: string) {
  const file = new File([text], name, { type: 'text/csv' })
  // In der installierten iPhone-App klappt Speichern nur über das Teilen-Menü
  if (navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] })
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
