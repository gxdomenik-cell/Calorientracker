import { ArrowRight, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { useApp, useData } from '../app.tsx'
import { WeightChart, WeightSheet } from '../components/Daily.tsx'
import { Picture } from '../components/Picture.tsx'
import { Notice, Segments, useCount } from '../components/ui.tsx'
import { loadDaily, loadDiaryDays, loadEntries, loadWeights } from '../lib/api.ts'
import { addDays, addMonths, dateLong, dateShort, monthDays, monthName, range, today, weekdayShort, weekStart } from '../lib/dates.ts'
import { dec, grams, int } from '../lib/format.ts'
import { average, onTarget, sumByDay } from '../lib/history.ts'
import { extraOf } from '../lib/moves.ts'
import { shares } from '../lib/nutrition.ts'
import { streak } from '../lib/streak.ts'

const FIELDS = [['Eiweiß', 'protein'], ['Kohlenhydrate', 'carbs'], ['Fett', 'fat']] as const

/** Runde Obergrenze für die Achse. */
export function niceMax(n: number): number {
  const step = n > 4000 ? 1000 : 500
  return Math.max(step, Math.ceil(n / step) * step)
}

function WeightCard() {
  const { settings } = useApp()
  const [picked, setPicked] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const list = useData('weights', loadWeights).data ?? []
  const point = list[picked ?? list.length - 1]
  const kg = point?.weight_kg ?? settings.weight_kg
  const change = point && list.length > 1 ? point.weight_kg - list[0].weight_kg : 0
  return (
    <section className="card weight-card" aria-label="Gewicht">
      <header>
        <p className="chart-value" aria-live="polite"><strong>{kg === null ? '–' : dec(kg)}</strong><span>kg{point && point.day !== today() && ` am ${dateShort(point.day)}`}</span></p>
        <button type="button" className="button compact" onClick={() => setOpen(true)}><Plus size={18} strokeWidth={2.6} />Gewicht</button>
      </header>
      {list.length > 0 && <WeightChart list={list} target={settings.target_kg} picked={picked} onPick={setPicked} />}
      <p className="chart-foot">
        {list.length > 1 && <span>{Math.abs(change) < 0.05 ? 'gleich' : `${change < 0 ? '−' : '+'}${dec(Math.abs(change))} kg`} seit {dateShort(list[0].day)}</span>}
        {settings.target_kg !== null && <span>Ziel {dec(settings.target_kg)} kg</span>}
      </p>
      {open && <WeightSheet day={today()} start={list.at(-1)?.weight_kg ?? kg ?? 70} onClose={() => { setOpen(false); setPicked(null) }} />}
    </section>
  )
}

export function History() {
  const { settings } = useApp()
  const now = today()
  const [mode, setMode] = useState<'week' | 'month'>('week')
  const [anchor, setAnchor] = useState(now)
  const [picked, setPicked] = useState<string | null>(null)
  const days = mode === 'week' ? range(weekStart(anchor), 7) : monthDays(anchor)
  const { data, error, retry } = useData(`sum:${days[0]}:${days.length}`, async () => sumByDay(await loadEntries(days[0], days[days.length - 1])))
  const daily = useData(`moves:${days[0]}:${days.length}`, () => loadDaily(days[0], days[days.length - 1])).data
  const run = streak(useData('days', loadDiaryDays).data ?? [], now)
  const sums = data ?? []
  const goal = settings.goal_kcal
  const max = niceMax(Math.max(goal ?? 0, ...sums.map((d) => d.kcal)))
  const of = (d: string) => sums.find((s) => s.day === d)
  const chosen = picked && days.includes(picked) ? picked : null
  const mean = sums.length ? sums.reduce((a, d) => a + d.kcal, 0) / sums.length : 0
  const shown = useCount(chosen ? of(chosen)?.kcal ?? 0 : mean)
  const move = (n: number) => { setPicked(null); setAnchor(mode === 'week' ? addDays(anchor, 7 * n) : addMonths(anchor, n)) }
  const known = chosen ? of(chosen) !== undefined : sums.length > 0
  const hits = goal === null ? null : onTarget(sums, (d) => goal + extraOf(daily?.find((x) => x.day === d)?.burned_kcal, settings, d), now)

  return (
    <main className="page plain-page history">
      <div className="title-row">
        <h1>Verlauf</h1>
        <Segments label="Zeitraum" value={mode} options={[['week', 'Woche'], ['month', 'Monat']]} onChange={(m) => { setMode(m); setPicked(null) }} />
      </div>
      {error && <Notice onRetry={retry}>{error}</Notice>}
      <section className="card" aria-label="Kalorien">
        <div className="period">
          <button type="button" onClick={() => move(-1)} aria-label="Früher"><ChevronLeft size={22} strokeWidth={2.4} /></button>
          <h2>{mode === 'week' ? `${dateShort(days[0])} – ${dateShort(days[6])}` : monthName(days[0])}</h2>
          <button type="button" onClick={() => move(1)} disabled={days.includes(now)} aria-label="Später"><ChevronRight size={22} strokeWidth={2.4} /></button>
        </div>
        <div className="chart-head">
          <p className="chart-value" aria-live="polite">
            <strong>{known ? int(shown) : '–'}</strong>
            <span>{chosen ? `kcal am ${dateLong(chosen)}` : 'kcal im Schnitt'}</span>
          </p>
          {chosen && <a className="round-button" aria-label="Tag öffnen" href={`#/heute${chosen === now ? '' : `?tag=${chosen}`}`}><ArrowRight size={21} strokeWidth={2.4} /></a>}
        </div>
        <div className={`chart${mode === 'month' ? ' month' : ''}`} role="group" aria-label="Kalorien pro Tag">
          {goal !== null && <span className="goal-line" style={{ bottom: `${(goal / max) * 100}%` }}><i>Ziel</i></span>}
          {days.map((d) => {
            const sum = of(d)
            const mix = sum && shares(sum.kcal, { protein: sum.protein.value, carbs: sum.carbs.value, fat: sum.fat.value })
            return (
              <button key={d} type="button" aria-pressed={d === chosen} onClick={() => setPicked(d === chosen ? null : d)}
                aria-label={`${dateLong(d)}: ${sum ? `${int(sum.kcal)} kcal` : 'kein Eintrag'}`}>
                <span style={{ height: `${((sum?.kcal ?? 0) / max) * 100}%` }}>{mix && FIELDS.map(([, key]) => mix[key] > 0 && <i key={key} className={key} style={{ height: `${mix[key] * 100}%` }} />)}</span>
              </button>
            )
          })}
        </div>
        <div className="chart-labels" aria-hidden="true">
          {days.map((d, i) => <span key={d} className={d === now ? 'now' : ''}>{mode === 'week' ? weekdayShort(d) : i % 7 === 0 ? `${i + 1}.` : ''}</span>)}
        </div>
        <ul className="legend" aria-label={chosen ? 'Nährstoffe an diesem Tag' : 'Nährstoffe im Schnitt'}>
          {FIELDS.map(([name, key]) => (
            <li key={key} className={key}><strong>{chosen ? (of(chosen) ? grams(of(chosen)![key]) : '–') : sums.length ? grams(average(sums, key)) : '–'}</strong><span>{name}</span></li>
          ))}
        </ul>
      </section>
      <div className="tiles">
        <section className="card fact"><Picture name="fire" size={48} /><p><strong>{run.current}</strong><span>{run.current === 1 ? 'Tag' : 'Tage'} in Folge</span></p></section>
        {hits && hits.of > 0 ? <section className="card fact"><Picture name="target" size={48} /><p><strong>{hits.hit}<small> von {hits.of}</small></strong><span>Tagen im Ziel</span></p></section>
          : <section className="card fact"><Picture name="trophy" size={48} /><p><strong>{run.best}</strong><span>{run.best === 1 ? 'Tag' : 'Tage'} Rekord</span></p></section>}
      </div>
      <WeightCard />
    </main>
  )
}
