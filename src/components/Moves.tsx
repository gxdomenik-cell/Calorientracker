import { ChevronRight, Plus } from 'lucide-react'
import { useApp, useData } from '../app.tsx'
import { type Daily, loadDaily } from '../lib/api.ts'
import { addDays, weekStart } from '../lib/dates.ts'
import { int } from '../lib/format.ts'
import { extraOf } from '../lib/moves.ts'
import { targetQuery } from '../lib/router.ts'
import { Picture } from './Picture.tsx'

/** Wasser, Gewicht und Bewegung einer Woche. goalOf: Tagesziel samt dem, was über die normale Bewegung hinaus verbrannt wurde. */
export function useWeek(day: string) {
  const { settings } = useApp()
  const start = weekStart(day)
  const { data, error } = useData(`daily:${start}`, () => loadDaily(start, addDays(start, 6)))
  const of = (d: string) => data?.find((x) => x.day === d)
  const extra = (d: string) => extraOf(of(d)?.burned_kcal, settings, d)
  return { ready: data !== undefined || error !== undefined, data, of, extra, goalOf: (d: string) => (settings.goal_kcal === null ? null : settings.goal_kcal + extra(d)) }
}

export const hasMoved = (d: Daily | undefined) => d !== undefined && [d.steps, d.burned_kcal, d.pulse].some((n) => typeof n === 'number')

/** Zeile auf der Startseite. */
export function MoveRow({ data, day }: { data: Daily | undefined; day?: string }) {
  const { steps, burned_kcal: burned } = data ?? {}
  const moved = hasMoved(data)
  return (
    <a className="card caffeine-row move-row" href={`#/bewegung${targetQuery({ day })}`}>
      <Picture name="shoe" size={44} />
      <strong>{typeof steps === 'number' ? <><b>{int(steps)}</b> Schritte</> : 'Bewegung'}</strong>
      {typeof burned === 'number' && <span><b>{int(burned)}</b> kcal</span>}
      {moved ? <ChevronRight size={20} aria-hidden="true" /> : <i className="plus"><Plus size={20} strokeWidth={2.6} /></i>}
    </a>
  )
}
