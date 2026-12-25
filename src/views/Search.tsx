import { FoodPicker } from '../components/FoodPicker.tsx'
import { MealTabs } from '../components/MealTabs.tsx'
import { PageHeader } from '../components/ui.tsx'
import { dayTitle } from '../lib/dates.ts'
import { newDraft, setDraft } from '../lib/draft.ts'
import { mealOf, useQuick } from '../lib/quick.ts'
import { go, type Target, targetQuery } from '../lib/router.ts'

/** Essen eintragen: oben die Mahlzeit, darunter suchen, scannen oder Bekanntes mit einem Tipp. */
export function SearchFood({ target, own }: { target: Target; /** Gleich mit eigenen Werten statt mit der Suche. */ own: boolean }) {
  const place = { day: target.day, meal: mealOf(target) }
  const { added, isAdded, toggle } = useQuick()
  return (
    <main className={`page sub add${added.length ? ' has-bar' : ''}`}>
      <PageHeader title={own ? 'Selbst eintragen' : 'Eintragen'}>{target.day && <span className="pill">{dayTitle(target.day)}</span>}</PageHeader>
      <MealTabs value={[place.meal]} onPick={(m) => go(`/suche${targetQuery({ day: target.day, meal: m }, own ? { art: 'selbst' } : {})}`, true)} />
      <FoodPicker own={own} onPick={(item) => { setDraft(newDraft(place, [item])); go('/mahlzeit') }}
        known={{
          place, hidden: added, isAdded: (r) => isAdded(r, place), toggle: (r) => toggle(r, place),
          open: (r) => { setDraft(newDraft(place, r.items, r.name, r.icon)); go('/mahlzeit') },
        }} />
      {added.length > 0 && <div className="action-bar"><button type="button" className="button" onClick={() => go(target.day ? `/heute?tag=${target.day}` : '/heute', true)}>Fertig</button></div>}
    </main>
  )
}
