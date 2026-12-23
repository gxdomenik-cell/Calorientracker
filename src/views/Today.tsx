import { ChevronDown, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { useApp, useData } from '../app.tsx'
import { FoodPicture, Picture } from '../components/Picture.tsx'
import { Cane, LivePanda, Notice, useCount } from '../components/ui.tsx'
import { loadEntries, loadProducts } from '../lib/api.ts'
import { addDays, dateLong, dayTitle, range, today, weekdayLetter, weekStart } from '../lib/dates.ts'
import { grams, int, NA } from '../lib/format.ts'
import { groupEntries, mealSections, total } from '../lib/nutrition.ts'
import { groupImage, MEAL_PICTURES } from '../lib/pictures.ts'
import { go, type Target, targetQuery } from '../lib/router.ts'
import { type Entry, type Meal, MEAL_NAMES } from '../lib/types.ts'

function Macro({ name, food, entries, field, goal, left }: {
  name: string; food: string; entries: Entry[]; field: 'protein' | 'carbs' | 'fat'; goal: number | null; left: boolean
}) {
  const sum = total(entries.map((e) => e[field]))
  const rest = (goal ?? 0) - sum.value
  const text = !sum.known ? NA : !left || goal === null ? grams(sum)
    : rest < -0.5 ? `${int(-rest)}\u00a0g drüber` : `${sum.missing ? 'höchst. ' : ''}${int(Math.max(0, rest))}\u00a0g`
  return (
    <li>
      <Picture name={food} size={44} />
      <strong className={text.length > 7 ? 'long' : ''}>{text}</strong>
      <span>{name}</span>
      {goal !== null && <i className="mini-bar"><b style={{ width: `${Math.min(100, (sum.value / goal) * 100)}%` }} /></i>}
    </li>
  )
}

export function Today({ day }: { day: string }) {
  const { settings } = useApp()
  const picker = useRef<HTMLInputElement>(null)
  const swipe = useRef<number | null>(null)
  const [mode, setMode] = useState<'left' | 'eaten'>('left')
  const start = weekStart(day)
  const { data, error, retry } = useData(`week:${start}`, () => loadEntries(start, addDays(start, 6)))
  const products = useData('products', loadProducts)
  const entries = (data ?? []).filter((e) => e.day === day)
  const { filled, empty } = mealSections(groupEntries(entries))
  const kcal = total(entries.map((e) => e.kcal)).value
  const goal = settings.goal_kcal
  const rest = goal === null ? 0 : Math.round(goal) - Math.round(kcal)
  const showLeft = goal !== null && mode === 'left'
  const shown = useCount(showLeft ? Math.abs(rest) : kcal)
  const select = (d: string) => go(d === today() ? '/heute' : `/heute?tag=${d}`, true)
  const add = (meal?: Meal) => go(`/scan${targetQuery({ day: day === today() ? undefined : day, meal } as Target)}`)
  const openPicker = () => {
    try { picker.current?.showPicker() } catch { picker.current?.focus(); picker.current?.click() }
  }

  return (
    <main className="page today">
      <section className="field-top">
        <h1 className="day-title">
          <button type="button" onClick={openPicker} aria-label={`${dayTitle(day)}, anderen Tag wählen`}>{dayTitle(day)}<ChevronDown size={24} strokeWidth={2.6} /></button>
          <input ref={picker} type="date" tabIndex={-1} aria-hidden="true" value={day} onChange={(e) => e.target.value && select(e.target.value)} />
        </h1>
        <div className="week" role="group" aria-label="Woche, wischen zum Wechseln"
          onTouchStart={(e) => { swipe.current = e.touches[0].clientX }}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - (swipe.current ?? e.changedTouches[0].clientX)
            if (Math.abs(dx) > 50) select(addDays(day, dx < 0 ? 7 : -7))
          }}>
          {range(start, 7).map((d) => (
            <button key={d} type="button" onClick={() => select(d)} aria-pressed={d === day} aria-label={dateLong(d)} className={data?.some((e) => e.day === d) ? 'has' : ''}>
              <span>{weekdayLetter(d)}</span><strong>{Number(d.slice(8))}</strong>
            </button>
          ))}
        </div>
        <div className="hero">
          {goal === null ? (
            <div className="hero-number">
              <strong>{int(shown)}</strong><span>kcal gegessen</span>
              <a className="button compact" href="#/start">Ziel berechnen</a>
            </div>
          ) : (
            <button type="button" className="hero-number" onClick={() => setMode(showLeft ? 'eaten' : 'left')}>
              <strong className={shown >= 9999.5 ? 'long' : ''}>{int(shown)}</strong>
              <span>kcal {showLeft ? (rest >= 0 ? 'übrig' : 'drüber') : 'gegessen'}</span>
            </button>
          )}
          <LivePanda />
        </div>
        <Cane left={goal ? rest / goal : 1} label={goal ? `${int(kcal)} von ${int(goal)} kcal gegessen` : 'Noch kein Tagesziel'} />
      </section>
      <div className="sheet-top">
        <ul className="macros" aria-label="Nährstoffe">
          <Macro name="Eiweiß" food="friedegg" entries={entries} field="protein" goal={settings.goal_protein} left={showLeft} />
          <Macro name="Kohlenhydrate" food="bread" entries={entries} field="carbs" goal={settings.goal_carbs} left={showLeft} />
          <Macro name="Fett" food="avocado" entries={entries} field="fat" goal={settings.goal_fat} left={showLeft} />
        </ul>
        {error && <Notice onRetry={retry}>{error}</Notice>}
        {filled.map(({ meal, groups }) => (
          <section key={meal} className="meal" aria-label={MEAL_NAMES[meal]}>
            <header>
              <h2>{MEAL_NAMES[meal]}</h2>
              <button type="button" className="plus" onClick={() => add(meal)} aria-label={`Zu ${MEAL_NAMES[meal]} hinzufügen`}><Plus size={20} strokeWidth={2.6} /></button>
            </header>
            {groups.map((g) => (
              <a key={g.id} className="food-row" href={`#/eintrag/${g.id}`}>
                <FoodPicture name={g.name} icon={g.icon} src={groupImage(g, products.data)} />
                <strong>{g.name}</strong>
                <span>{int(g.kcal)}<small> kcal</small></span>
              </a>
            ))}
          </section>
        ))}
        {data === undefined && !error ? <p className="empty" role="status">Lädt …</p> : empty.length > 0 && (
          <div className="empty-meals">
            {empty.map((meal) => (
              <button key={meal} type="button" onClick={() => add(meal)} aria-label={`${MEAL_NAMES[meal]} hinzufügen`}>
                <Picture name={MEAL_PICTURES[meal]} size={46} /><span>{MEAL_NAMES[meal]}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
