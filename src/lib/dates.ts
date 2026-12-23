import type { Meal } from './types.ts'

const ZONE = 'Europe/Berlin'
const partsFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

/** Tag und Uhrzeit in Berlin, egal wo das Handy gerade steht. */
export function berlin(at: Date | string = new Date()): { day: string; time: string } {
  const p = Object.fromEntries(partsFormat.formatToParts(new Date(at)).map((x) => [x.type, x.value]))
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }
}

export const today = () => berlin().day

/** Wandelt Berliner Tag und Uhrzeit in einen Zeitpunkt um, auch rund um die Zeitumstellung. */
export function fromBerlin(day: string, time: string): string {
  const wanted = Date.parse(`${day}T${time}:00Z`)
  let guess = wanted
  for (let i = 0; i < 2; i++) {
    const shown = berlin(new Date(guess))
    guess += wanted - Date.parse(`${shown.day}T${shown.time}:00Z`)
  }
  return new Date(guess).toISOString()
}

const utc = (day: string) => new Date(`${day}T12:00:00Z`)
export function addDays(day: string, n: number): string {
  const d = utc(day)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
/** Montag der Woche. */
export const weekStart = (day: string) => addDays(day, -((utc(day).getUTCDay() + 6) % 7))
export const range = (from: string, count: number) => Array.from({ length: count }, (_, i) => addDays(from, i))
export function monthDays(day: string): string[] {
  const [y, m] = day.split('-').map(Number)
  return range(`${day.slice(0, 7)}-01`, new Date(Date.UTC(y, m, 0)).getUTCDate())
}
export function addMonths(day: string, n: number): string {
  const d = new Date(`${day.slice(0, 7)}-01T12:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() + n)
  return d.toISOString().slice(0, 10)
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('de-DE', { timeZone: 'UTC', ...options })
  return (day: string) => f.format(utc(day))
}
export const weekdayShort = (day: string) => format({ weekday: 'short' })(day).replace('.', '')
/** Ein Buchstabe, für die schmale Wochenleiste. */
export const weekdayLetter = (day: string) => weekdayShort(day)[0]
export const dateLong = format({ weekday: 'long', day: 'numeric', month: 'long' })
export const dateShort = format({ day: 'numeric', month: 'short' })
export const monthName = format({ month: 'long', year: 'numeric' })

export function dayTitle(day: string, now = today()): string {
  if (day === now) return 'Heute'
  if (day === addDays(now, -1)) return 'Gestern'
  if (day === addDays(now, 1)) return 'Morgen'
  return format({ weekday: 'short', day: 'numeric', month: 'long' })(day)
}

/** Vorschlag nach Uhrzeit "HH:MM". */
export function suggestMeal(time: string): Meal {
  if (time <= '10:00') return 'fruehstueck'
  if (time >= '11:30' && time <= '14:30') return 'mittag'
  if (time >= '17:30' && time <= '21:00') return 'abend'
  return 'snack'
}
