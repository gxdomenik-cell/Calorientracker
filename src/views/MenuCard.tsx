import { Camera, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useData } from '../app.tsx'
import { Still } from '../components/Dishes.tsx'
import { useWeek } from '../components/Moves.tsx'
import { Loading, PageHeader, Panda } from '../components/ui.tsx'
import { loadEntries } from '../lib/api.ts'
import { dayTitle, today } from '../lib/dates.ts'
import { newDraft, setDraft } from '../lib/draft.ts'
import { int } from '../lib/format.ts'
import { about, getMenu, type MenuDish, sortMenu } from '../lib/menu.ts'
import { total } from '../lib/nutrition.ts'
import { openIfBlocked } from '../lib/phone.ts'
import { mealOf } from '../lib/quick.ts'
import { go, type Target, targetQuery } from '../lib/router.ts'

/** Eine fotografierte Speisekarte, sortiert danach, was heute noch reinpasst. */
export function MenuCard({ target }: { target: Target }) {
  const [dishes] = useState(getMenu)
  const day = target.day ?? today()
  const week = useWeek(day), goal = week.goalOf(day)
  const eaten = useData(`day:${day}`, () => loadEntries(day, day))
  useEffect(() => { if (!dishes) go(`/scan${targetQuery(target, { art: 'karte' })}`, true) }, [dishes])
  if (!dishes) return null
  const ready = week.ready && (eaten.data !== undefined || eaten.error !== undefined)
  const rest = goal === null || !eaten.data ? null : Math.round(goal - total(eaten.data.map((e) => e.kcal)).value)
  const { fits, over } = sortMenu(dishes, rest)
  const choose = (d: MenuDish) => { setDraft(newDraft({ ...target, meal: mealOf(target) }, d.items, d.name, d.icon)); go('/mahlzeit') }
  const row = (d: MenuDish) => (
    <li key={d.id}>
      <button type="button" className="card menu-dish" onClick={() => choose(d)}>
        <Still dish={d} size={62} parts={2} />
        <span className="menu-text">
          <strong>{d.name}</strong>
          <span className="menu-kcal"><b>≈ {int(about(d.kcal))}</b> kcal{d.protein.known && <small>{int(d.protein.value)} g Eiweiß</small>}</span>
          {rest !== null && <span className="menu-bar" aria-hidden="true"><i className={d.kcal > rest ? 'over' : ''} style={{ width: `${Math.min(100, (d.kcal / Math.max(rest, d.kcal, 1)) * 100)}%` }} /></span>}
        </span>
        <ChevronRight size={20} className="more" aria-hidden="true" />
      </button>
    </li>
  )
  const label = day === today() ? 'heute' : `am ${dayTitle(day)}`
  return (
    <main className="page sub menu-page">
      <PageHeader title="Speisekarte"><a className="round-button" href={`#/scan${targetQuery(target, { art: 'karte' })}`} onClick={openIfBlocked} aria-label="Neue Speisekarte fotografieren"><Camera size={22} strokeWidth={2.3} /></a></PageHeader>
      {!ready ? <Loading text="Lädt …" /> : <>
        <div className="card menu-rest"><Panda /><p>{rest === null ? <strong>{dishes.length} {dishes.length === 1 ? 'Gericht' : 'Gerichte'}</strong>
          : <><strong>{int(Math.max(0, rest))} kcal</strong> {day === today() ? 'hast du heute noch übrig' : `sind ${label} noch übrig`}</>}</p><small className="tag">KI-Schätzung</small></div>
        {fits.length > 0 && <section aria-label={rest === null ? 'Gerichte' : 'Passt noch rein'}>{rest !== null && <h2>Passt noch rein</h2>}<ul className="menu-list">{fits.map(row)}</ul></section>}
        {over.length > 0 && <section aria-label="Mehr als übrig ist"><h2>Mehr als übrig ist</h2><ul className="menu-list">{over.map(row)}</ul></section>}
      </>}
    </main>
  )
}
