import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useApp, useData } from '../app.tsx'
import { BrandHeader, Notice } from '../components/ui.tsx'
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
  const move = (n: number) => { setPicked(null); setAnchor(mode === 'week' ? addDays(anchor, 7 * n) : addMonths(anchor, n)) }
  const isLast = days.includes(now)

  return (
    <main className="page history-page">
      <BrandHeader />
      <div className="title-row"><h1>Verlauf</h1></div>
      <div className="chips wide" role="group" aria-label="Zeitraum">
        {([['week', 'Woche'], ['month', 'Monat']] as const).map(([m, label]) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setPicked(null) }}>{label}</button>
        ))}
      </div>
      <section className="card chart-card">
        <div className="period">
          <button type="button" className="icon-button" onClick={() => move(-1)} aria-label="Früher"><ChevronLeft size={24} /></button>
          <h2>{mode === 'week' ? `${dateShort(days[0])} – ${dateShort(days[6])}` : monthName(days[0])}</h2>
          <button type="button" className="icon-button" onClick={() => move(1)} disabled={isLast} aria-label="Später"><ChevronRight size={24} /></button>
        </div>
        <p className="chart-value" aria-live="polite">
          {chosen ? <><strong>{of(chosen) ? `${int(of(chosen)!.kcal)} kcal` : 'Kein Eintrag'}</strong><span>{dateLong(chosen)}</span></>
            : <><strong>{sums.length ? `${int(mean)} kcal` : 'Noch keine Einträge'}</strong><span>{sums.length ? 'Durchschnitt pro Tag' : 'in diesem Zeitraum'}</span></>}
        </p>
        <div className="chart" role="group" aria-label="Kalorien pro Tag">
          <span className="axis" style={{ bottom: '100%' }}>{int(max)}</span>
          {goal !== null && <span className="goal-line" style={{ bottom: `${(goal / max) * 100}%` }}><i>Ziel</i></span>}
          {days.map((d) => {
            const kcal = of(d)?.kcal ?? 0
            return (
              <button key={d} type="button" className={d === chosen ? 'picked' : ''} aria-pressed={d === chosen} onClick={() => setPicked(d === chosen ? null : d)}
                aria-label={`${dateLong(d)}: ${of(d) ? `${int(kcal)} kcal` : 'kein Eintrag'}`}>
                <span style={{ height: `${(kcal / max) * 100}%` }} />
              </button>
            )
          })}
        </div>
        <div className={`chart-labels${mode === 'month' ? ' many' : ''}`} aria-hidden="true">
          {days.map((d, i) => <span key={d} className={d === now ? 'now' : ''}>{mode === 'week' ? weekdayShort(d) : i % 7 === 0 ? `${i + 1}.` : ''}</span>)}
        </div>
      </section>
      {error && <Notice onRetry={retry}>{error}</Notice>}
      <section className="card averages">
        <h2>Durchschnitt pro Tag</h2>
        <dl>
          {([['Eiweiß', 'protein'], ['Kohlenhydrate', 'carbs'], ['Fett', 'fat']] as const).map(([name, key]) => (
            <div key={key}><dt>{name}</dt><dd>{sums.length ? grams(average(sums, key)) : '–'}</dd></div>
          ))}
        </dl>
        <p className="muted small">{sums.length === 1 ? 'Gezählt wird 1 Tag mit Einträgen.' : `Gezählt werden ${sums.length} Tage mit Einträgen.`}</p>
      </section>
      <a className="button secondary" href={`#/tagebuch?tag=${chosen ?? (isLast ? now : days[0])}`}>{chosen ? 'Diesen Tag im Tagebuch öffnen' : 'Zum Tagebuch'}</a>
    </main>
  )
}
