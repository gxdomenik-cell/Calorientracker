import { Check, ChevronRight, Heart, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { useData } from '../app.tsx'
import { loadFavorites, loadPlaces } from '../lib/api.ts'
import { readyOf } from '../lib/draft.ts'
import { int } from '../lib/format.ts'
import { dishCount, dishesAt } from '../lib/places.ts'
import { useQuick } from '../lib/quick.ts'
import { targetQuery } from '../lib/router.ts'
import { FoodPicture } from './Picture.tsx'
import { Shopfront } from './Shopfront.tsx'

/** Stammlokale und ganze Mahlzeiten mit eigenem Namen. Ein Tipp trägt die Mahlzeit ein, der nächste nimmt sie zurück. */
export function FavoriteRail({ day }: { day?: string }) {
  const { data } = useData('favorites', loadFavorites)
  const places = useData('places', loadPlaces).data ?? []
  const { isAdded, toggle } = useQuick()
  const [editing, setEditing] = useState(false)
  if (!data) return null
  const alone = dishesAt(data, null)
  if (alone.length + places.length === 0) return <a className="card fav-first" href="#/liebling/neu"><i><Heart size={22} strokeWidth={2.4} /></i><strong>Lieblings-Mahlzeit speichern</strong><Plus size={22} strokeWidth={2.4} aria-hidden="true" /></a>
  return (
    <section className="ideas favs" aria-label="Lieblinge">
      <div className="list-head"><h2>Lieblinge</h2><button type="button" className="link" onClick={() => setEditing(!editing)}>{editing ? 'Fertig' : 'Bearbeiten'}</button></div>
      <div className="rail">
        {places.map((p) => (
          <a key={p.id} className="fav" href={editing ? `#/lokal/${p.id}/aendern` : `#/lokal/${p.id}${targetQuery({ day })}`} aria-label={editing ? `${p.name} ändern` : undefined}>
            <Shopfront picture={p.picture} size={35} stripes={5} />
            <span><strong>{p.name}</strong><small>{dishCount(dishesAt(data, p.id).length)}</small></span>
            <i className="quick" aria-hidden="true">{editing ? <Pencil size={18} strokeWidth={2.5} /> : <ChevronRight size={20} strokeWidth={2.6} />}</i>
          </a>
        ))}
        {alone.map((f) => {
          const ready = readyOf(f)
          const target = { day, meal: f.items[0]?.meal }
          const done = !editing && isAdded(ready, target)
          const inside = <>
            <i className="food-tile"><FoodPicture name={f.name} icon={ready.icon} size={42} /></i>
            <span><strong>{f.name}</strong><small>{int(ready.kcal)} kcal</small></span>
            <i className={`quick${done ? ' done' : ''}`} aria-hidden="true">{editing ? <Pencil size={18} strokeWidth={2.5} /> : done ? <Check size={20} strokeWidth={2.8} /> : <Plus size={20} strokeWidth={2.6} />}</i>
          </>
          return editing ? <a key={f.id} className="fav" href={`#/liebling/${f.id}`} aria-label={`${f.name} ändern`}>{inside}</a>
            : <button key={f.id} type="button" className={`fav${done ? ' in' : ''}`} aria-label={done ? `${f.name} wieder entfernen` : `${f.name} eintragen, ${int(ready.kcal)} kcal`} onClick={() => toggle(ready, target)}>{inside}</button>
        })}
        <a className="fav new" href="#/liebling/neu"><Plus size={22} strokeWidth={2.6} /><strong>Neu</strong></a>
      </div>
    </section>
  )
}
