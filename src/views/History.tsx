import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useApp, useData } from '../app.tsx'
import { Picture } from '../components/Picture.tsx'
import { Notice, Segments, useCount } from '../components/ui.tsx'
import { loadEntries } from '../lib/api.ts'
import { addDays, addMonths, dateLong, dateShort, monthDays, monthName, range, today, weekdayShort, weekStart } from '../lib/dates.ts'
import { grams, int } from '../lib/format.ts'
import { average, sumByDay } from '../lib/history.ts'

/** Runde Obergrenze für die Achse. */
export function niceMax(n: number): number {
  const step = n > 4000 ? 1000 : 500
  return Math.max(step, Math.ceil(n / step) * step)
}

export function History() {
  const { settings } = useApp()
  const now = today()
  const [mode, setMode] = useState<'week' | 'month'>('week')
  const [anchor, setAnchor] = useState(now)
  const [picked, setPicked] = useState<string | null>(null)
  const days = mode === 'week' ? range(weekStart(anchor), 7) : monthDays(anchor)
  const { data, error, retry } = useData(`sum:${days[0]}:${days.length}`, async () => sumByDay(await loadEntries(days[0], days[days.length - 1])))
  const sums = data ?? []
  const goal = settings.goal_kcal
  const max = niceMax(Math.max(goal ?? 0, ...sums.map((d) => d.kcal)))
  const of = (d: string) => sums.find((s) => s.day === d)
  const chosen = picked && days.includes(picked) ? picked : null
  const mean = sums.length ? sums.reduce((a, d) => a + d.kcal, 0) / sums.length : 0
  const shown = useCount(chosen ? of(chosen)?.kcal ?? 0 : mean)
  const move = (n: number) => { setPicked(null); setAnchor(mode === 'week' ? addDays(anchor, 7 * n) : addMonths(anchor, n)) }
  const isLast = days.includes(now)
  const known = chosen ? of(chosen) !== undefined : sums.length > 0

  return (
    <main className="page history">
      <section className="field-top">
        <div className="title-row">
          <h1>Verlauf</h1>
          <Segments label="Zeitraum" value={mode} options={[['week', 'Woche'], ['month', 'Monat']]} onChange={(m) => { setMode(m); setPicked(null) }} />
        </div>
        <p className="chart-value" aria-live="polite">
          <strong>{known ? int(shown) : '–'}</strong>
          <span>{chosen ? `kcal am ${dateLong(chosen)}` : 'kcal im Schnitt'}</span>
        </p>
        <div className="chart-box">
          <div className={`chart ${mode}`} role="group" aria-label="Kalorien pro Tag" style={{ '--joint': `${(500 / max) * 100}cqh` } as React.CSSProperties}>
            {goal !== null && <span className="goal-line" style={{ bottom: `${(goal / max) * 100}%` }}><i>Ziel</i></span>}
            {days.map((d) => {
              const kcal = of(d)?.kcal ?? 0
              return (
                <button key={d} type="button" aria-pressed={d === chosen} onClick={() => setPicked(d === chosen ? null : d)}
                  aria-label={`${dateLong(d)}: ${of(d) ? `${int(kcal)} kcal` : 'kein Eintrag'}`}>
                  <span style={{ height: `${(kcal / max) * 100}%` }} />
                </button>
              )
            })}
          </div>
          <div className="chart-labels" aria-hidden="true">
            {days.map((d, i) => <span key={d} className={d === now ? 'now' : ''}>{mode === 'week' ? weekdayShort(d) : i % 7 === 0 ? `${i + 1}.` : ''}</span>)}
          </div>
        </div>
        <div className="period">
          <button type="button" onClick={() => move(-1)} aria-label="Früher"><ChevronLeft size={24} strokeWidth={2.4} /></button>
          <h2>{mode === 'week' ? `${dateShort(days[0])} – ${dateShort(days[6])}` : monthName(days[0])}</h2>
          <button type="button" onClick={() => move(1)} disabled={isLast} aria-label="Später"><ChevronRight size={24} strokeWidth={2.4} /></button>
        </div>
      </section>
      <div className="sheet-top">
        {error && <Notice onRetry={retry}>{error}</Notice>}
        <ul className="macros" aria-label={chosen ? 'Nährstoffe an diesem Tag' : 'Nährstoffe im Schnitt'}>
          {([['Eiweiß', 'protein', 'friedegg'], ['Kohlenhydrate', 'carbs', 'bread'], ['Fett', 'fat', 'avocado']] as const).map(([name, key, pic]) => {
            const text = chosen ? (of(chosen) ? grams(of(chosen)![key]) : '–') : sums.length ? grams(average(sums, key)) : '–'
            return <li key={key}><Picture name={pic} size={44} /><strong className={text.length > 7 ? 'long' : ''}>{text}</strong><span>{name}</span></li>
          })}
        </ul>
        {chosen && <a className="button quiet" href={`#/heute${chosen === now ? '' : `?tag=${chosen}`}`}>Tag öffnen<ArrowRight size={20} /></a>}
      </div>
    </main>
  )
}
