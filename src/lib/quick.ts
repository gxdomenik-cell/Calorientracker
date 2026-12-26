import { useState } from 'react'
import { useApp } from '../app.tsx'
import { deleteGroup, messageOf, saveMeal } from './api.ts'
import { berlin, suggestMeal } from './dates.ts'
import { newDraft } from './draft.ts'
import { whole } from './nutrition.ts'
import type { Target } from './router.ts'
import { type Icon, type Item, type Meal, MEAL_NAMES, MEALS } from './types.ts'

/** Etwas Bekanntes mit fertigen Mengen: ein Liebling oder schon einmal gegessen. */
export interface Ready { name: string; icon: Icon; items: Item[]; kcal: number; image?: string | null; favorite?: string; /** Name des Stammlokals. */ place?: string }

export const mealOf = (target: Target): Meal => MEALS.find((m) => m === target.meal) ?? suggestMeal(berlin().time)

/** Trägt mit einem Tipp ein, ein zweiter Tipp nimmt es zurück. */
export function useQuick() {
  const { user, changed, toast, drunk } = useApp()
  // Was hier schon eingetragen wurde: Tag, Mahlzeit und Name zur Nummer im Tagebuch
  const [added, setAdded] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const keyOf = (r: Ready, target: Target) => `${target.day ?? berlin().day}:${mealOf(target)}:${r.favorite ?? r.name}`

  const toggle = async (r: Ready, target: Target) => {
    if (busy) return
    setBusy(true)
    const key = keyOf(r, target)
    try {
      if (added[key]) {
        await deleteGroup(added[key])
        setAdded(({ [key]: _gone, ...rest }) => rest)
        toast('Wieder entfernt')
      } else {
        const groupId = crypto.randomUUID()
        await saveMeal(user, { ...newDraft({ ...target, meal: mealOf(target) }, r.items, r.name, r.icon), groupId })
        setAdded((a) => ({ ...a, [key]: groupId }))
        if (!drunk(r.items.map((i) => ({ ...i, amount: whole(i), group_name: r.name })))) toast(`Eingetragen: ${MEAL_NAMES[mealOf(target)]}`)
        navigator.vibrate?.(10)
      }
      changed()
    } catch (e) {
      toast(messageOf(e))
    } finally {
      setBusy(false)
    }
  }
  return { added: Object.values(added), isAdded: (r: Ready, target: Target) => keyOf(r, target) in added, toggle }
}
