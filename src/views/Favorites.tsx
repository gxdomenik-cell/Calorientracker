import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useApp, useData } from '../app.tsx'
import { Tile } from '../components/FoodIcon.tsx'
import { Confirm, Notice, PageHeader } from '../components/ui.tsx'
import { deleteFavorite, loadFavorites, messageOf } from '../lib/api.ts'
import { itemsFromFavorite, newDraft, setDraft } from '../lib/draft.ts'
import { int } from '../lib/format.ts'
import { iconFor, portion, total } from '../lib/nutrition.ts'
import { go, type Target } from '../lib/router.ts'
import type { Favorite } from '../lib/types.ts'

export function Favorites({ target }: { target: Target }) {
  const { changed, toast } = useApp()
  const { data, error, retry } = useData('favorites', loadFavorites)
  const [removing, setRemoving] = useState<Favorite | null>(null)
  const iconOf = (f: Favorite) => f.items[0]?.icon ?? iconFor(f.items)
  return (
    <main className="page sub-page">
      <PageHeader title="Favoriten" />
      {error && <Notice onRetry={retry}>{error}</Notice>}
      {data?.length === 0 && <p className="empty">Noch keine Favoriten. Tippe bei einer Mahlzeit oben rechts auf das Herz.</p>}
      {!data && !error && <p className="empty" role="status">Wird geladen …</p>}
      {data && data.length > 0 && <ul className="card favorites">
        {data.map((f) => (
          <li key={f.id}>
            <button type="button" className="favorite" onClick={() => { setDraft(newDraft(target, itemsFromFavorite(f), f.name, iconOf(f))); go('/mahlzeit', true) }}>
              <Tile icon={iconOf(f)} size={28} className="small" />
              <span><strong>{f.name}</strong><small>{int(total(f.items.map((i) => portion(i.per100.kcal, i.amount))).value)} kcal</small></span>
            </button>
            <button type="button" className="icon-button" aria-label={`${f.name} löschen`} onClick={() => setRemoving(f)}><Trash2 size={20} /></button>
          </li>
        ))}
      </ul>}
      {removing && <Confirm title="Favorit löschen?" text={`„${removing.name}“ verschwindet aus deinen Favoriten. Dein Tagebuch bleibt, wie es ist.`} action="Löschen"
        onClose={() => setRemoving(null)} onConfirm={() => {
          const { id } = removing
          setRemoving(null)
          deleteFavorite(id).then(() => { changed(); toast('Favorit gelöscht') }, (e) => toast(messageOf(e)))
        }} />}
    </main>
  )
}
