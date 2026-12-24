import { useState } from 'react'
import { useApp } from '../app.tsx'
import { FoodPicker, type Ready } from '../components/FoodPicker.tsx'
import { MealTabs } from '../components/MealTabs.tsx'
import { PageHeader } from '../components/ui.tsx'
import { deleteGroup, messageOf, saveMeal } from '../lib/api.ts'
import { berlin, dayTitle, suggestMeal } from '../lib/dates.ts'
import { newDraft, setDraft } from '../lib/draft.ts'
import { whole } from '../lib/nutrition.ts'
import { go, type Target, targetQuery } from '../lib/router.ts'
import { MEAL_NAMES, MEALS } from '../lib/types.ts'

/** Essen eintragen: oben die Mahlzeit, darunter suchen, scannen oder Bekanntes mit einem Tipp. */
export function SearchFood({ target }: { target: Target }) {
  const { user, changed, toast, drunk } = useApp()
  const meal = MEALS.find((m) => m === target.meal) ?? suggestMeal(berlin().time)
  const place = { day: target.day, meal }
  // Was hier schon eingetragen wurde: Mahlzeit und Name zur Nummer im Tagebuch
  const [added, setAdded] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const keyOf = (r: Ready) => `${meal}:${r.name}`

  const toggle = async (r: Ready) => {
    if (busy) return
    setBusy(true)
    const key = keyOf(r)
    try {
      if (added[key]) {
        await deleteGroup(added[key])
        setAdded(({ [key]: _gone, ...rest }) => rest)
        toast('Wieder entfernt')
      } else {
        const groupId = crypto.randomUUID()
        await saveMeal(user, { ...newDraft(place, r.items, r.name, r.icon), groupId })
        setAdded((a) => ({ ...a, [key]: groupId }))
        if (!drunk(r.items.map((i) => ({ ...i, amount: whole(i), group_name: r.name })))) toast(`Eingetragen: ${MEAL_NAMES[meal]}`)
        navigator.vibrate?.(10)
      }
      changed()
    } catch (e) {
      toast(messageOf(e))
    } finally {
      setBusy(false)
    }
  }
  const count = Object.keys(added).length

  return (
    <main className={`page sub add${count ? ' has-bar' : ''}`}>
      <PageHeader title="Eintragen">{target.day && <span className="pill">{dayTitle(target.day)}</span>}</PageHeader>
      <MealTabs value={[meal]} onPick={(m) => go(`/suche${targetQuery({ day: target.day, meal: m })}`, true)} />
      <FoodPicker onPick={(item) => { setDraft(newDraft(place, [item])); go('/mahlzeit') }}
        known={{
          place, hidden: Object.values(added), isAdded: (r) => keyOf(r) in added, toggle,
          open: (r) => { setDraft(newDraft(place, r.items, r.name, r.icon)); go('/mahlzeit') },
        }} />
      {count > 0 && <div className="action-bar"><button type="button" className="button" onClick={() => go(target.day ? `/heute?tag=${target.day}` : '/heute', true)}>Fertig</button></div>}
    </main>
  )
}
