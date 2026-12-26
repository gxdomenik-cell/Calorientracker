import { Check, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { FoodPicture, Picture } from '../components/Picture.tsx'
import { Shopfront } from '../components/Shopfront.tsx'
import { Confirm, Loading, Notice, PageHeader } from '../components/ui.tsx'
import { deletePlace, loadFavorites, loadPlaces, savePlace } from '../lib/api.ts'
import { dayTitle } from '../lib/dates.ts'
import { readyOf } from '../lib/draft.ts'
import { int } from '../lib/format.ts'
import { dishCount, dishesAt, PLACE_PICTURES, pictureFor } from '../lib/places.ts'
import { useQuick } from '../lib/quick.ts'
import { back, go, type Target, targetQuery } from '../lib/router.ts'
import type { Place } from '../lib/types.ts'

const DayPill = ({ day }: Target) => day && <span className="pill">{dayTitle(day)}</span>

/** Alle Stammlokale. Ohne eines geht es gleich mit dem ersten los. */
export function Places({ target }: { target: Target }) {
  const places = useData('places', loadPlaces)
  const favorites = useData('favorites', loadFavorites)
  if (places.data?.length === 0) return <Form target={target} />
  return (
    <main className="page sub places">
      <PageHeader title="Stammlokale"><DayPill {...target} /></PageHeader>
      {places.error && !places.data ? <Notice onRetry={places.retry}>{places.error}</Notice> : !places.data ? <Loading text="Lädt …" /> : <div className="place-grid">
        {places.data.map((p) => (
          <a key={p.id} className="card place-card" href={`#/lokal/${p.id}${targetQuery(target)}`}>
            <Shopfront picture={p.picture} size={86} stripes={7} />
            <strong>{p.name}</strong>{favorites.data && <small>{dishCount(dishesAt(favorites.data, p.id).length)}</small>}
          </a>
        ))}
        <a className="card place-card new" href={`#/lokal/neu${targetQuery(target)}`}><i className="plus"><Plus size={26} strokeWidth={2.6} /></i><strong>Neues Lokal</strong></a>
      </div>}
    </main>
  )
}

/** Name und Bild. */
function Form({ place, target }: { place?: Place; target: Target }) {
  const { changed, toast } = useApp()
  const [name, setName] = useState(place?.name ?? '')
  /** null: Das Bild folgt noch dem Namen. */
  const [chosen, setChosen] = useState<string | null>(place?.picture ?? null)
  const [deleting, setDeleting] = useState(false)
  const { busy, error, setError, run } = useAction()
  const picture = chosen ?? pictureFor(name)
  const save = () => run(async () => {
    const id = place?.id ?? crypto.randomUUID()
    await savePlace({ id, name: name.trim(), picture })
    changed()
    if (place) back(`/lokal/${id}`)
    else go(`/lokal/${id}${targetQuery(target)}`, true)
  })
  const remove = () => run(async () => {
    setDeleting(false)
    await deletePlace(place!.id)
    changed()
    toast('Gelöscht')
    go('/heute', true)
  })
  return (
    <main className="page sub places recipe has-bar">
      <PageHeader title={place ? 'Lokal ändern' : 'Neues Stammlokal'} />
      <Shopfront picture={picture} size={128} stripes={11} className="big" />
      <input className="card recipe-title" value={name} maxLength={60} placeholder="Dönerbude am Eck" aria-label="Name des Lokals" autoComplete="off" enterKeyHint="done"
        onChange={(e) => { setError(null); setName(e.target.value) }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      <div className="card place-pictures" role="group" aria-label="Bild">
        {PLACE_PICTURES.map((p) => <button key={p.picture} type="button" aria-label={p.label} aria-pressed={picture === p.picture} onClick={() => { setChosen(p.picture); navigator.vibrate?.(6) }}><Picture name={p.picture} size={54} /></button>)}
      </div>
      {place && <button type="button" className="button quiet" onClick={() => setDeleting(true)}><Trash2 size={19} />Löschen</button>}
      <div className="action-bar">
        {error && <p className="error" role="alert">{error}</p>}
        <button type="button" className="button" disabled={busy || !name.trim()} onClick={save}>{busy ? 'Moment …' : place ? 'Speichern' : 'Weiter'}</button>
      </div>
      {deleting && <Confirm title="Lokal löschen?" text={`„${place!.name}“ und die Gerichte darin werden entfernt. Dein Tagebuch bleibt.`} action="Löschen" onConfirm={remove} onClose={() => setDeleting(false)} />}
    </main>
  )
}

/** Speisekarte des Lokals: Ein Tipp trägt das Gericht ein, der nächste nimmt es zurück. */
function Dishes({ place, target }: { place: Place; target: Target }) {
  const favorites = useData('favorites', loadFavorites)
  const { isAdded, toggle } = useQuick()
  const [editing, setEditing] = useState(false)
  const dishes = dishesAt(favorites.data, place.id)
  return (
    <main className="page sub places">
      <PageHeader title={place.name}><DayPill {...target} />
        <button type="button" className="round-button" aria-label={editing ? 'Fertig' : 'Bearbeiten'} aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? <Check size={24} strokeWidth={2.6} /> : <Pencil size={21} strokeWidth={2.4} />}</button>
      </PageHeader>
      <div className="place-hero"><Shopfront picture={place.picture} size={118} stripes={11} className="big" />
        {editing && <a className="pill" href={`#/lokal/${place.id}/aendern`}><Pencil size={17} strokeWidth={2.4} />Name und Bild</a>}</div>
      {favorites.error && !favorites.data ? <Notice onRetry={favorites.retry}>{favorites.error}</Notice> : !favorites.data ? <Loading text="Lädt …" /> : <div className="bakes" role="group" aria-label="Gerichte">
        {dishes.map((f) => {
          const ready = readyOf(f), done = !editing && isAdded(ready, target)
          const inside = <><FoodPicture name={f.name} icon={ready.icon} size={76} /><strong>{f.name}</strong><small>{int(ready.kcal)} kcal</small></>
          return (
            <div key={f.id} className={`bake dish${done ? ' in' : ''}`}>
              {editing ? <a href={`#/liebling/${f.id}`} aria-label={`${f.name} ändern`}>{inside}</a>
                : <button type="button" aria-label={done ? `${f.name} wieder entfernen` : `${f.name} eintragen, ${int(ready.kcal)} kcal`} onClick={() => toggle(ready, target)}>{inside}</button>}
              {(editing || done) && <b key={String(done)} className={done ? 'done' : undefined} aria-hidden="true">{done ? <Check size={18} strokeWidth={3} /> : <Pencil size={16} strokeWidth={2.6} />}</b>}
            </div>
          )
        })}
        <div className="bake dish new"><a href={`#/liebling/neu?lokal=${place.id}`}><i className="plus"><Plus size={26} strokeWidth={2.6} /></i><strong>Neues Gericht</strong></a></div>
      </div>}
    </main>
  )
}

export function PlacePage({ id, change, target }: { id: string; change: boolean; target: Target }) {
  const { data, error, retry } = useData('places', loadPlaces)
  if (id === 'neu') return <Form target={target} />
  const place = data?.find((p) => p.id === id)
  if (place) return change ? <Form place={place} target={target} /> : <Dishes place={place} target={target} />
  return (
    <main className="page sub">
      <PageHeader title="Stammlokal" />
      {error ? <Notice onRetry={retry}>{error}</Notice> : data ? <p className="empty">Dieses Lokal gibt es nicht mehr.</p> : <Loading text="Lädt …" />}
    </main>
  )
}
