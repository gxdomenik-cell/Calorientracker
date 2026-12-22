import { CalendarDays, CirclePlus } from 'lucide-react'
import { useRef } from 'react'
import { useApp, useData } from '../app.tsx'
import { Tile } from '../components/FoodIcon.tsx'
import { Bar, BrandHeader, Notice } from '../components/ui.tsx'
import { loadEntries } from '../lib/api.ts'
import { addDays, berlin, dateLong, dayTitle, range, today, weekdayShort, weekStart } from '../lib/dates.ts'
import { int } from '../lib/format.ts'
import { groupEntries, mealSections, total } from '../lib/nutrition.ts'
import { go, type Target } from '../lib/router.ts'
import { MEAL_NAMES } from '../lib/types.ts'

export function Diary({ day, onAdd }: { day: string; onAdd: (t: Target) => void }) {
  const { settings } = useApp()
  const picker = useRef<HTMLInputElement>(null)
  const swipe = useRef<number | null>(null)
  const { data, error, retry } = useData(`day:${day}`, () => loadEntries(day, day))
  const entries = data ?? []
  const { filled, empty } = mealSections(groupEntries(entries))
  const kcal = total(entries.map((e) => e.kcal)).value
  const goal = settings.goal_kcal
  const select = (d: string) => go(`/tagebuch${d === today() ? '' : `?tag=${d}`}`, true)
  const openPicker = () => {
    try { picker.current?.showPicker() } catch { picker.current?.focus(); picker.current?.click() }
  }

  return (
    <main className="page diary-page">
      <BrandHeader />
      <div className="title-row">
        <h1>Tagebuch</h1>
        <span className="date-picker">
          <button type="button" onClick={openPicker} aria-label="Datum auswählen"><CalendarDays size={35} strokeWidth={1.6} /></button>
          <input ref={picker} type="date" tabIndex={-1} aria-hidden="true" value={day} onChange={(e) => e.target.value && select(e.target.value)} />
        </span>
      </div>
      <div className="card week" role="group" aria-label="Woche, wischen zum Wechseln"
        onTouchStart={(e) => { swipe.current = e.touches[0].clientX }}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - (swipe.current ?? e.changedTouches[0].clientX)
          if (Math.abs(dx) > 50) select(addDays(day, dx < 0 ? 7 : -7))
        }}>
        {range(weekStart(day), 7).map((d) => (
          <button key={d} type="button" onClick={() => select(d)} aria-pressed={d === day} aria-label={dateLong(d)}>
            <span>{weekdayShort(d)}</span><strong>{Number(d.slice(8))}</strong>
          </button>
        ))}
      </div>
      <section className="card day-sum" aria-label="Tagessumme">
        <p><strong>{dayTitle(day)}</strong><strong>{int(kcal)} kcal</strong></p>
        {goal !== null && <Bar value={kcal} max={goal} label="Anteil am Tagesziel" />}
      </section>
      {error && <Notice onRetry={retry}>{error}</Notice>}
      {filled.map(({ meal, groups }) => (
        <section key={meal} className="card meal" aria-label={MEAL_NAMES[meal]}>
          <div className="meal-head">
            <h2>{MEAL_NAMES[meal]}</h2>
            <button type="button" className="plus" onClick={() => onAdd({ day, meal })} aria-label={`Zu ${MEAL_NAMES[meal]} hinzufügen`}><CirclePlus size={27} strokeWidth={1.6} /></button>
          </div>
          {groups.map((g) => (
            <a key={g.id} className="meal-row" href={`#/eintrag/${g.id}`}>
              <Tile icon={g.icon} size={46} />
              <span className="meal-text"><strong>{g.name}</strong><small>{berlin(g.eatenAt).time}</small></span>
              <strong className="meal-kcal">{int(g.kcal)} kcal</strong>
            </a>
          ))}
        </section>
      ))}
      {data === undefined && !error ? <p className="empty" role="status">Wird geladen …</p> : empty.map((meal) => (
        <button key={meal} type="button" className="add-meal" onClick={() => onAdd({ day, meal })}>
          <CirclePlus size={28} strokeWidth={1.6} /><span>{MEAL_NAMES[meal]} hinzufügen</span>
        </button>
      ))}
    </main>
  )
}
