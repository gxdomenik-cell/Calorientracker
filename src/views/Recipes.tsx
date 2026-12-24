import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useApp } from '../app.tsx'
import { DishCard, useIdeas } from '../components/Dishes.tsx'
import { MealTabs } from '../components/MealTabs.tsx'
import { Picture } from '../components/Picture.tsx'
import { Loading, Notice, PageHeader } from '../components/ui.tsx'
import { dayTitle, today } from '../lib/dates.ts'
import { int } from '../lib/format.ts'
import type { GoalType } from '../lib/plan.ts'
import { go, type Target, targetQuery } from '../lib/router.ts'
import { MEALS } from '../lib/types.ts'

const FITS: Record<GoalType, string> = { lose: 'Passt zum Abnehmen', maintain: 'Passt zum Halten', gain: 'Passt zum Zunehmen', bulk: 'Passt zum Bulking' }
const BEST = 6

export function Recipes({ target }: { target: Target }) {
  const { settings } = useApp()
  const [day] = useState(() => target.day ?? today())
  const { ideas, dishes, meal, budget, ready, error, retry } = useIdeas(day, MEALS.find((m) => m === target.meal))
  const place = { day: target.day, meal }
  const own = dishes.filter((d) => d.own)
  const suggested = ideas.filter((i) => !i.dish.own)
  const best = budget === null ? [] : suggested.slice(0, BEST)
  const rest = suggested.slice(best.length)
  const create = `#/rezept/neu${targetQuery(place)}`
  return (
    <main className="page sub recipes">
      <PageHeader title="Rezepte">{target.day && <span className="pill">{dayTitle(target.day)}</span>}<a className="round-button" href={create} aria-label="Eigenes Rezept anlegen"><Plus size={24} strokeWidth={2.4} /></a></PageHeader>
      <MealTabs value={[meal]} onPick={(m) => go(`/rezepte${targetQuery({ day: target.day, meal: m })}`, true)} />
      {error && <Notice onRetry={retry}>{error}</Notice>}
      {!ready && !error ? <Loading text="Lädt …" /> : <>
        <section aria-label="Deine Rezepte">
          <div className="list-head"><h2>Deine Rezepte</h2></div>
          {own.length > 0
            ? <div className="rail">{[...own].sort((a, b) => Number(b.meals.includes(meal)) - Number(a.meals.includes(meal))).map((d) => <DishCard key={d.id} dish={d} target={place} />)}</div>
            : <a className="card first-recipe" href={create}><Picture name="pan" size={56} /><strong>Eigenes Rezept anlegen</strong><i className="plus"><Plus size={20} strokeWidth={2.6} /></i></a>}
        </section>
        {best.length > 0 && <section aria-label="Vorschläge">
          <div className="list-head"><h2>{settings.goal_type ? FITS[settings.goal_type] : 'Passt zu deinem Ziel'}</h2><small>{budget! >= 80 ? `rund ${int(Math.round(budget! / 10) * 10)} kcal frei` : 'Tagesziel erreicht'}</small></div>
          <div className="dish-grid">{best.map((i) => <DishCard key={i.dish.id} dish={i.dish} portions={i.portions} target={place} />)}</div>
        </section>}
        {rest.length > 0 && <section aria-label="Weitere Rezepte">
          <div className="list-head"><h2>{best.length ? 'Noch mehr Ideen' : 'Ideen'}</h2>{budget === null && <a className="link" href="#/start">Ziel berechnen</a>}</div>
          <div className="dish-grid">{rest.map((i) => <DishCard key={i.dish.id} dish={i.dish} target={place} />)}</div>
        </section>}
      </>}
    </main>
  )
}
