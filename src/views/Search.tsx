import { FoodPicker } from '../components/FoodPicker.tsx'
import { PageHeader } from '../components/ui.tsx'
import { itemsFromEntries, itemsFromFavorite, newDraft, setDraft } from '../lib/draft.ts'
import { iconFor } from '../lib/nutrition.ts'
import { go, type Target } from '../lib/router.ts'

export function SearchFood({ target }: { target: Target }) {
  return (
    <main className="page sub">
      <PageHeader title="Suchen" />
      <FoodPicker onPick={(item) => { setDraft(newDraft(target, [item])); go('/mahlzeit') }}
        onAgain={(g) => { setDraft(newDraft(target, itemsFromEntries(g.entries), g.name, g.icon)); go('/mahlzeit') }}
        onFavorite={(f) => { setDraft(newDraft(target, itemsFromFavorite(f), f.name, f.items[0]?.icon ?? iconFor(f.items))); go('/mahlzeit') }} />
    </main>
  )
}
