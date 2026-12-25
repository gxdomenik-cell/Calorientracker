import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { Still } from '../components/Dishes.tsx'
import { FoodPicker } from '../components/FoodPicker.tsx'
import { imageOf, ItemRow, ItemSheet, Sum } from '../components/Items.tsx'
import { MealTabs } from '../components/MealTabs.tsx'
import { FoodPicture } from '../components/Picture.tsx'
import { Confirm, Loading, Notice, PageHeader, Sheet } from '../components/ui.tsx'
import { deleteFavorite, loadFavorites, loadProducts, loadRecent, saveFavorite } from '../lib/api.ts'
import { berlin, suggestMeal } from '../lib/dates.ts'
import { favoriteItems, itemsFromEntries, itemsFromFavorite } from '../lib/draft.ts'
import { int } from '../lib/format.ts'
import { groupEntries, iconFor, portion, total, whole } from '../lib/nutrition.ts'
import { groupImage } from '../lib/pictures.ts'
import { back, go } from '../lib/router.ts'
import type { Favorite, Item, Meal } from '../lib/types.ts'

const MAX_ITEMS = 40

/** Eine ganze Mahlzeit unter eigenem Namen, zum Beispiel „Mein Bürofrühstück“. place: ein Gericht aus diesem Stammlokal. */
function Form({ favorite, place }: { favorite?: Favorite; place: string | null }) {
  const { changed, toast } = useApp()
  const [name, setName] = useState(favorite?.name ?? '')
  const [meal, setMeal] = useState<Meal>(favorite?.items[0]?.meal ?? suggestMeal(berlin().time))
  const [items, setItems] = useState<Item[]>(() => (favorite ? itemsFromFavorite(favorite) : []))
  const [icon, setIcon] = useState(favorite?.items[0]?.icon)
  const [sheet, setSheet] = useState<{ kind: 'pick'; replace?: string } | { kind: 'item'; key: string } | { kind: 'delete' } | null>(null)
  const products = useData('products', loadProducts)
  const recent = useData('recent', loadRecent)
  const { busy, error, setError, run } = useAction()
  const edit = (next: Item[]) => { setError(null); setItems(next) }
  const change = (key: string, patch: Partial<Item>) => edit(items.map((i) => (i.key === key ? { ...i, ...patch } : i)))
  const sum = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => total(items.map((i) => portion(i.per100[k], whole(i))))
  const open = sheet?.kind === 'item' ? items.find((i) => i.key === sheet.key) : undefined
  /** Zum Anfangen: was es zuletzt gab, jede Mahlzeit nur einmal. */
  const last = favorite ? [] : groupEntries(recent.data ?? []).reverse().filter((g, i, all) => all.findIndex((o) => o.name === g.name) === i).slice(0, 5)
  const problem = items.length === 0 ? 'Bitte füge etwas hinzu.'
    : !name.trim() ? `Wie soll ${place ? 'das Gericht' : 'die Mahlzeit'} heißen?`
    : items.some((i) => i.per100.kcal === null) ? 'Bei einem Lebensmittel fehlen die Werte.'
    : items.some((i) => !(whole(i) > 0)) ? 'Bitte trage überall eine Menge ein.' : null

  const leave = () => (place ? back(`/lokal/${place}`) : go('/heute', true))
  const save = () => run(async () => {
    await saveFavorite({ id: favorite?.id ?? crypto.randomUUID(), name: name.trim(), items: favoriteItems(items, icon ?? iconFor(items), meal), place_id: place })
    changed()
    toast(place ? 'Gericht gespeichert' : 'Liebling gespeichert')
    leave()
  })
  const remove = () => run(async () => {
    setSheet(null)
    await deleteFavorite(favorite!.id)
    changed()
    toast('Gelöscht')
    leave()
  })
  return (
    <main className="page sub recipe has-bar">
      <PageHeader title={place ? (favorite ? 'Gericht ändern' : 'Neues Gericht') : favorite ? 'Liebling ändern' : 'Neuer Liebling'} />
      {items.length > 0 && <div className="recipe-hero"><Still dish={{ name, icon: icon ?? iconFor(items), items }} size={112} parts={4} /></div>}
      <input className="card recipe-title" value={name} maxLength={120} placeholder={place ? 'Name des Gerichts' : 'Mein Bürofrühstück'} aria-label={place ? 'Name des Gerichts' : 'Name der Mahlzeit'} autoComplete="off" enterKeyHint="done"
        onChange={(e) => { setError(null); setName(e.target.value) }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      {!place && <MealTabs value={[meal]} onPick={setMeal} />}
      <section className="card items" aria-label="Zutaten">
        <ul>{items.map((item) => <ItemRow key={item.key} item={item} image={imageOf(item, products.data)} check={false} alone={items.length === 1} onChange={(amount) => change(item.key, { amount })} onPieces={(pieces) => change(item.key, { pieces })}
          onSwitch={(next) => change(item.key, next)} onOpen={() => setSheet({ kind: 'item', key: item.key })} onReplace={() => setSheet({ kind: 'pick', replace: item.key })} />)}</ul>
        {items.length < MAX_ITEMS && <button type="button" className="add-item" onClick={() => setSheet({ kind: 'pick' })}><i><Plus size={22} strokeWidth={2.4} /></i>Lebensmittel hinzufügen</button>}
      </section>
      {items.length > 0 ? <section className="card" aria-label="Zusammen"><Sum kcal={sum('kcal')} protein={sum('protein')} carbs={sum('carbs')} fat={sum('fat')} /></section>
        : last.length > 0 && <section className="card from-last">
          <div className="list-head"><h2>Oder von zuletzt</h2></div>
          <ul className="food-list">{last.map((g) => (
            <li key={g.id} className="food-row"><button type="button" aria-label={`${g.name} übernehmen`} onClick={() => { edit(itemsFromEntries(g.entries)); setMeal(g.meal); setIcon(g.icon); if (!name.trim()) setName(g.name) }}>
              <i className="food-tile"><FoodPicture name={g.name} icon={g.icon} src={groupImage(g, products.data)} size={40} /></i><strong>{g.name}</strong><span>{int(g.kcal)}<small> kcal</small></span>
            </button></li>
          ))}</ul>
        </section>}
      {favorite && <button type="button" className="button quiet" onClick={() => setSheet({ kind: 'delete' })}><Trash2 size={19} />Löschen</button>}
      <div className="action-bar">
        {(error || (problem && items.length > 0)) && <p className={error ? 'error' : 'small center'} role={error ? 'alert' : undefined}>{error ?? problem}</p>}
        <button type="button" className="button" disabled={busy || problem !== null} onClick={save}>{busy ? 'Moment …' : 'Speichern'}</button>
      </div>
      {sheet?.kind === 'pick' && <Sheet title={sheet.replace ? 'Austauschen' : 'Lebensmittel'} onClose={() => setSheet(null)}>
        <FoodPicker onPick={(picked) => {
          const old = items.find((i) => i.key === sheet.replace)
          if (old) change(old.key, { ...picked, key: old.key, amount: old.amount || picked.amount, pieces: old.pieces })
          else edit([...items, picked])
          setSheet(null)
        }} />
      </Sheet>}
      {open && <ItemSheet item={open} image={imageOf(open, products.data)} onClose={() => setSheet(null)} onChange={(amount) => change(open.key, { amount })} onPieces={(pieces) => change(open.key, { pieces })} onSwitch={(next) => change(open.key, next)}
        onReplace={() => setSheet({ kind: 'pick', replace: open.key })} onRemove={() => { edit(items.filter((i) => i.key !== open.key)); setSheet(null) }} />}
      {sheet?.kind === 'delete' && <Confirm title={place ? 'Gericht löschen?' : 'Liebling löschen?'} text={`„${name}“ wird entfernt. Dein Tagebuch bleibt.`} action="Löschen" onConfirm={remove} onClose={() => setSheet(null)} />}
    </main>
  )
}

export function FavoriteEditor({ id, place }: { id: string; place: string | null }) {
  const { data, error, retry } = useData('favorites', loadFavorites)
  if (id === 'neu') return <Form place={place} />
  const favorite = data?.find((f) => f.id === id)
  if (favorite) return <Form favorite={favorite} place={favorite.place_id ?? null} />
  return (
    <main className="page sub">
      <PageHeader title="Liebling" />
      {error ? <Notice onRetry={retry}>{error}</Notice> : data ? <p className="empty">Diesen Liebling gibt es nicht mehr.</p> : <Loading text="Lädt …" />}
    </main>
  )
}
