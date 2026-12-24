import { MEAL_PICTURES } from '../lib/pictures.ts'
import { type Meal, MEAL_NAMES, MEALS } from '../lib/types.ts'
import { Picture } from './Picture.tsx'

/** Die vier Mahlzeiten mit Bild. Beim eigenen Rezept dürfen mehrere gewählt sein. */
export function MealTabs({ value, onPick, label = 'Mahlzeit' }: { value: Meal[]; onPick: (m: Meal) => void; label?: string }) {
  return (
    <div className="card meal-tabs" role="group" aria-label={label}>
      {MEALS.map((m) => (
        <button key={m} type="button" aria-pressed={value.includes(m)} onClick={() => onPick(m)}>
          <Picture name={MEAL_PICTURES[m]} size={40} /><span>{MEAL_NAMES[m]}</span>
        </button>
      ))}
    </div>
  )
}
