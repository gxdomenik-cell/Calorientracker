import { ChevronDown, Plus } from 'lucide-react'
import { useRef } from 'react'
import { useApp, useData } from '../app.tsx'
import { Water, Weight } from '../components/Daily.tsx'
import { CaffeineRow } from '../components/Caffeine.tsx'
import { IdeaRail } from '../components/Dishes.tsx'
import { FavoriteRail } from '../components/Favorites.tsx'
import { FoodPicture, Picture } from '../components/Picture.tsx'
import { hasMoved, MoveRow, useWeek } from '../components/Moves.tsx'
import { MiniRing, Ring } from '../components/Rings.tsx'
import { Scene } from '../components/Scene.tsx'
import { MacroDots, Notice, useCount } from '../components/ui.tsx'
import { loadDiaryDays, loadEntries, loadProducts } from '../lib/api.ts'
import { caffeineOf } from '../lib/caffeine.ts'
import { addDays, dateLong, dayTitle, range, today, weekdayLetter, weekStart } from '../lib/dates.ts'
import { fluidOf } from '../lib/fluid.ts'
import { grams, int } from '../lib/format.ts'
import { groupEntries, total } from '../lib/nutrition.ts'
import { groupImage, MEAL_PICTURES } from '../lib/pictures.ts'
import { go, type Target, targetQuery } from '../lib/router.ts'
import { streak } from '../lib/streak.ts'
import { type Entry, type Meal, MEAL_NAMES, MEALS } from '../lib/types.ts'

function Macro({ name, food, entries, field, goal }: { name: string; food: string; entries: Entry[]; field: 'protein' | 'carbs' | 'fat'; goal: number | null }) {
  const sum = total(entries.map((e) => e[field]))
  const plain = goal !== null && sum.known && !sum.missing
  return (
    <li className={`card ${field}`}>
      <MiniRing share={goal ? sum.value / goal : 0}><Picture name={food} size={36} /></MiniRing>
      <strong className={plain ? '' : 'long'}>{plain ? <>{int(sum.value)}<small>{'\u00a0/\u00a0'}{int(goal)}{'\u00a0'}g</small></> : grams(sum)}</strong>
      <span>{name}</span>
    </li>
  )
}

export function Today({ day }: { day: string }) {
  const { settings } = useApp()
  const swipe = useRef<number | null>(null)
  const start = weekStart(day)
  const now = today()
  const { data, error, retry } = useData(`week:${start}`, () => loadEntries(start, addDays(start, 6)))
  const { data: daily, of, extra, goalOf } = useWeek(day)
  const products = useData('products', loadProducts)
  const run = streak(useData('days', loadDiaryDays).data ?? [], now).current
  const entries = (data ?? []).filter((e) => e.day === day)
  const groups = groupEntries(entries)
  const sumOf = (list: Entry[]) => total(list.map((e) => e.kcal)).value
  const kcal = sumOf(entries)
  const goal = goalOf(day)
  const bonus = extra(day)
  const rest = goal === null ? 0 : Math.round(goal) - Math.round(kcal)
  const shown = useCount(goal === null ? kcal : Math.abs(rest))
  const select = (d: string) => go(d === now ? '/heute' : `/heute?tag=${d}`, true)
  const add = (meal?: Meal) => go(`/suche${targetQuery({ day: day === now ? undefined : day, meal } as Target)}`)

  return (
    <main className="page today">
      <section className="scene">
        <header className="title-row">
          <div className="day-title">
            <h1>{dayTitle(day)}<ChevronDown size={24} strokeWidth={2.6} aria-hidden="true" /></h1>
            {/* Liegt unsichtbar über dem Tag: So öffnet der Fingertipp selbst den Kalender, auch wo ein Programm das nicht darf */}
            <input type="date" aria-label="Anderen Tag wählen" value={day} onChange={(e) => e.target.value && select(e.target.value)}
              onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* Der Browser öffnet ihn von allein */ } }} />
          </div>
          {run > 0 && <a className="streak" href="#/verlauf" aria-label={`${run} ${run === 1 ? 'Tag' : 'Tage'} in Folge`}><Picture name="fire" size={26} />{run}</a>}
        </header>
        <div className="week" role="group" aria-label="Woche, wischen zum Wechseln"
          onTouchStart={(e) => { swipe.current = e.touches[0].clientX }}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - (swipe.current ?? e.changedTouches[0].clientX)
            if (Math.abs(dx) > 50) select(addDays(day, dx < 0 ? 7 : -7))
          }}>
          {range(start, 7).map((d) => {
            const eaten = (data ?? []).filter((e) => e.day === d)
            return (
              <button key={d} type="button" onClick={() => select(d)} aria-pressed={d === day} aria-label={dateLong(d)} className={d > now ? 'later' : ''}>
                <span>{weekdayLetter(d)}</span><MiniRing size={40} share={eaten.length === 0 ? 0 : goalOf(d) ? sumOf(eaten) / goalOf(d)! : 1}><strong>{Number(d.slice(8))}</strong></MiniRing>
              </button>
            )
          })}
        </div>
        <Scene left={day === now && goal !== null ? rest : null} />
      </section>
      <div className="stack">
        <section className="card balance" aria-label="Kalorien">
          {goal !== null && <p className="side"><strong>{int(kcal)}</strong><span>gegessen</span></p>}
          <Ring share={goal ? kcal / goal : 0} label={goal ? `${int(kcal)} von ${int(goal)} kcal gegessen` : 'Noch kein Tagesziel'}>
            <p className="hero-number"><strong className={shown >= 9999.5 ? 'long' : ''}>{int(shown)}</strong><span>kcal {goal === null ? 'gegessen' : rest >= 0 ? 'übrig' : 'drüber'}</span></p>
          </Ring>
          {goal !== null ? <p className="side"><strong>{int(goal)}</strong><span>Ziel</span>{bonus > 0 && <small className="bonus" aria-label={`davon ${int(bonus)} kcal durch Bewegung`}><Picture name="shoe" size={20} />+{int(bonus)}</small>}</p> : <a className="button compact" href="#/start">Ziel berechnen</a>}
        </section>
        <ul className="macros" aria-label="Nährstoffe">
          <Macro name="Eiweiß" food="friedegg" entries={entries} field="protein" goal={settings.goal_protein} />
          <Macro name="Kohlenhydrate" food="bread" entries={entries} field="carbs" goal={settings.goal_carbs} />
          <Macro name="Fett" food="avocado" entries={entries} field="fat" goal={settings.goal_fat} />
        </ul>
        {error && <Notice onRetry={retry}>{error}</Notice>}
        {day <= now && <FavoriteRail key={day} day={day === now ? undefined : day} />}
        {data === undefined && !error ? <p className="empty" role="status">Lädt …</p> : MEALS.map((meal) => {
          const own = groups.filter((g) => g.meal === meal)
          if (own.length === 0) return (
            <button key={meal} type="button" className="card meal-empty" onClick={() => add(meal)} aria-label={`${MEAL_NAMES[meal]} hinzufügen`}>
              <Picture name={MEAL_PICTURES[meal]} size={44} /><strong>{MEAL_NAMES[meal]}</strong><i className="plus"><Plus size={20} strokeWidth={2.6} /></i>
            </button>
          )
          return (
            <section key={meal} className="card meal" aria-label={MEAL_NAMES[meal]}>
              <header>
                <h2>{MEAL_NAMES[meal]}</h2>
                {own.length > 1 && <span>{int(own.reduce((a, g) => a + g.kcal, 0))} kcal</span>}
                <button type="button" className="plus" onClick={() => add(meal)} aria-label={`Zu ${MEAL_NAMES[meal]} hinzufügen`}><Plus size={20} strokeWidth={2.6} /></button>
              </header>
              {own.map((g) => (
                <a key={g.id} className="food-row" href={`#/eintrag/${g.id}`}>
                  <i className="food-tile"><FoodPicture name={g.name} icon={g.icon} src={groupImage(g, products.data)} size={46} /></i>
                  <strong>{g.entries.length === 1 && (g.entries[0].pieces ?? 1) > 1 && `${g.entries[0].pieces} × `}{g.name}</strong>
                  <span>{int(g.kcal)}<small> kcal</small></span>
                  <MacroDots of={g.entries} />
                </a>
              ))}
            </section>
          )
        })}
        {day === now && <IdeaRail day={day} />}
        {day <= now && <div className="tiles"><Water key={day} day={day} saved={daily && (of(day)?.water_ml ?? 0)} drunk={fluidOf(entries)} /><Weight day={day} /></div>}
        {hasMoved(of(day)) && <MoveRow data={of(day)} day={day === now ? undefined : day} />}
        <CaffeineRow sum={caffeineOf(entries)} day={day === now ? undefined : day} />
      </div>
    </main>
  )
}
