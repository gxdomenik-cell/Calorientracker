import { ChevronRight, Clock } from 'lucide-react'
import { useMemo } from 'react'
import { useApp, useData } from '../app.tsx'
import { loadEntries, loadIngredients, loadRecipes } from '../lib/api.ts'
import { addDays, berlin } from '../lib/dates.ts'
import { budgetFor, builtIn, type Dish, nextMeal, ownDish, perPortion, portionText, suggest } from '../lib/dishes.ts'
import { int, NA } from '../lib/format.ts'
import { stillLife } from '../lib/pictures.ts'
import { targetQuery, type Target } from '../lib/router.ts'
import type { Icon, Meal } from '../lib/types.ts'
import { useWeek } from './Moves.tsx'
import { Picture } from './Picture.tsx'

/** Alle Rezepte, die eigenen zuerst. */
export function useDishes() {
  const foods = useData('ingredients', loadIngredients)
  const own = useData('recipes', loadRecipes)
  const dishes = useMemo(() => [...(own.data ?? []).map(ownDish), ...builtIn(foods.data ?? [])], [own.data, foods.data])
  return { dishes, ready: foods.data !== undefined && own.data !== undefined, error: foods.error ?? own.error, retry: () => { foods.retry(); own.retry() } }
}

/** Was passt an diesem Tag? Ohne Mahlzeit gilt die nächste, die noch offen ist. */
export function useIdeas(day: string, wanted?: Meal) {
  const { settings } = useApp()
  const all = useDishes()
  const now = berlin()
  const goal = useWeek(day).goalOf(day)
  const near = useData('near', () => loadEntries(addDays(day, -3), day))
  const entries = (near.data ?? []).filter((e) => e.day === day)
  // Kommende Tage sind noch ganz offen
  const next = day === now.day ? nextMeal(entries, now.time) : 'fruehstueck'
  const meal = wanted ?? next
  const recent = [...new Set((near.data ?? []).filter((e) => e.day <= day).map((e) => e.group_name ?? e.name))]
  return {
    ...all, meal, ready: all.ready && (near.data !== undefined || near.error !== undefined),
    /** Kalorien, die für diese Mahlzeit gedacht sind. */
    budget: goal ? budgetFor(goal, entries, meal, next) : null,
    ideas: suggest(all.dishes, { settings: { ...settings, goal_kcal: goal }, entries, meal, next, day, recent }),
  }
}

const TINTS: Partial<Record<Icon, string>> = {
  salad: 'green', vegetable: 'green', fruit: 'green', bread: 'cream', bowl: 'cream', pasta_rice: 'cream', sweet: 'cream', nuts: 'cream', egg: 'cream',
  fish: 'blue', dairy: 'blue', drink: 'blue', meat: 'rose', soup: 'rose', fastfood: 'rose',
}
export function Still({ dish, size, parts: count }: { dish: Pick<Dish, 'name' | 'icon' | 'items'>; size: number; parts?: number }) {
  const [main, ...parts] = stillLife(dish.name, dish.icon, dish.items, count)
  return (
    <span className={`still ${TINTS[dish.icon] ?? ''}`} aria-hidden="true">
      {parts.map((p) => <Picture key={p} name={p} size={size * 0.48} />)}
      <Picture name={main} size={size} className="main" />
    </span>
  )
}

export const dishLink = (dish: Dish, target: Target, portions = 1) => `#/rezept/${dish.id}${targetQuery(target, portions === 1 ? {} : { portion: String(portions) })}`

export function DishCard({ dish, target, portions = 1 }: { dish: Dish; target: Target; portions?: number }) {
  const { kcal } = perPortion(dish)
  return (
    <a className="dish-card" href={dishLink(dish, target, portions)}>
      <Still dish={dish} size={84} />
      <strong>{dish.name}</strong>
      <small>{kcal.known ? `${int(kcal.value * portions)} kcal` : NA}{dish.minutes !== null && <span><Clock size={15} strokeWidth={2.4} aria-hidden="true" />{dish.minutes}{'\u00a0'}min</span>}</small>
      {portions !== 1 && <em>{portionText(portions)}</em>}
    </a>
  )
}

const RAIL_TITLES: Record<Meal, string> = { fruehstueck: 'Ideen fürs Frühstück', mittag: 'Ideen fürs Mittagessen', abend: 'Ideen fürs Abendessen', snack: 'Ideen für einen Snack' }
/** Wischbare Vorschläge für die nächste Mahlzeit. Ist kaum noch etwas übrig, bleibt die Leiste weg. */
export function IdeaRail({ day }: { day: string }) {
  const { ideas, ready, meal, budget } = useIdeas(day)
  if (!ready || ideas.length === 0 || (budget !== null && budget < 80)) return null
  return (
    <section className="ideas" aria-label={RAIL_TITLES[meal]}>
      <div className="list-head"><h2>{RAIL_TITLES[meal]}</h2><a className="link" href={`#/rezepte${targetQuery({ meal })}`}>Alle</a></div>
      <div className="rail">
        {ideas.slice(0, 6).map(({ dish, portions }) => <DishCard key={dish.id} dish={dish} portions={portions} target={{ meal }} />)}
        <a className="dish-card all" href={`#/rezepte${targetQuery({ meal })}`}><ChevronRight size={28} strokeWidth={2.4} /><strong>Alle Rezepte</strong></a>
      </div>
    </section>
  )
}
