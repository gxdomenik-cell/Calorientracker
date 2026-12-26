import { Check, ChevronDown, Heart, MessageCircleQuestionMark, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { FoodPicker } from '../components/FoodPicker.tsx'
import { imageOf, ItemRow, ItemSheet, Sum } from '../components/Items.tsx'
import { FoodPicture, Picture } from '../components/Picture.tsx'
import { Shopfront } from '../components/Shopfront.tsx'
import { Confirm, Field, Loading, Notice, PageHeader, Sheet } from '../components/ui.tsx'
import { deleteFavorite, deleteGroup, loadFavorites, loadFood, loadGroup, loadPlaces, loadProducts, messageOf, saveFavorite, saveMeal } from '../lib/api.ts'
import { berlin, dayTitle } from '../lib/dates.ts'
import { type Draft, favoriteItems, getDraft, itemFromFood, setAgain, setDraft } from '../lib/draft.ts'
import { defaultName, groupEntries, iconFor, per100Of, pieceOf, portion, total, whole } from '../lib/nutrition.ts'
import { MEAL_PICTURES } from '../lib/pictures.ts'
import { dishesAt } from '../lib/places.ts'
import { go, targetQuery } from '../lib/router.ts'
import { type Entry, type Item, MEAL_NAMES, MEALS, type Place } from '../lib/types.ts'
import { usePhotoUrl } from './Scan.tsx'

/** Rapsöl aus dem Bundeslebensmittelschlüssel, für die Frage nach verstecktem Fett. */
export const OIL_CODE = 'Q180000'
export function Editor({ initial, original }: { initial: Draft; original?: Entry[] }) {
  const { user, changed, toast, drunk } = useApp()
  const products = useData('products', loadProducts)
  const favorites = useData('favorites', loadFavorites)
  const places = useData('places', loadPlaces).data ?? []
  const [draft, update] = useState(initial)
  const [renamed, setRenamed] = useState(Boolean(original || initial.photo || initial.name !== defaultName(initial.items)))
  const [sheet, setSheet] = useState<{ kind: 'pick'; replace?: string; query?: string } | { kind: 'item'; key: string } | { kind: 'when' | 'delete' | 'wrong' | 'like' } | null>(null)
  const [fat, setFat] = useState<{ choice: number; key?: string } | null>(null)
  const [hint, setHint] = useState('')
  const { busy, error, setError, run } = useAction()
  const url = usePhotoUrl(draft.photo)
  const set = (patch: Partial<Draft>) => { setError(null); update((d) => ({ ...d, ...patch })) }

  // Entwurf überlebt den Wechsel zu einer anderen Ansicht
  useEffect(() => { if (!original) setDraft(draft) }, [draft, original])

  const setItems = (items: Item[]) => {
    const plate = initial.photo || original
    set({ items, ...(renamed || items.length === 0 ? {} : { name: defaultName(items) }), ...(plate || items.length === 0 ? {} : { icon: iconFor(items) }) })
  }
  const { items } = draft
  const swap = (next: Item) => {
    setItems(items.map((i) => (i.key === next.key ? next : i)))
    // Besteht die neue Mahlzeit nur aus diesem Produkt, zieht der Name mit
    if (items.length === 1 && !original) set({ name: defaultName([next]) })
  }
  const change = (key: string, patch: Partial<Item>) => setItems(items.map((i) => (i.key === key ? { ...i, ...patch } : i)))
  const sum = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => total(items.map((i) => portion(i.per100[k], whole(i))))
  const top = useMemo(() => {
    if (!initial.photo || items.length < 2) return null
    return items.reduce((a, b) => ((portion(b.per100.kcal, whole(b)) ?? 0) > (portion(a.per100.kcal, whole(a)) ?? 0) ? b : a)).key
  }, [items, initial.photo])

  const problem = items.length === 0 ? 'Bitte füge etwas hinzu.'
    : items.some((i) => i.per100.kcal === null) ? 'Bei einem Lebensmittel fehlen die Werte.'
    : items.some((i) => !(whole(i) > 0)) ? 'Bitte trage überall eine Menge ein.'
    : !draft.day || !draft.time ? 'Bitte wähle Datum und Uhrzeit.' : null
  const home = () => go(draft.day === berlin().day ? '/heute' : `/heute?tag=${draft.day}`, true)

  const save = () => run(async () => {
    await saveMeal(user, draft, original)
    setDraft(null)
    changed()
    if (!drunk(items.map((i) => ({ ...i, amount: whole(i), group_name: draft.name })), original)) toast('Gespeichert')
    home()
  })
  const remove = () => run(async () => {
    setSheet(null)
    await deleteGroup(draft.groupId!)
    changed()
    toast('Gelöscht')
    home()
  })
  const title = (draft.name.trim() || defaultName(items)).slice(0, 120)
  /** Schon gemerkt, bei den Lieblingen (null) oder in einem Stammlokal. */
  const likedAt = (place: string | null) => dishesAt(favorites.data, place).find((f) => f.name === title)
  const liked = [null, ...places.map((p) => p.id)].some(likedAt)
  const favorite = (place: Place | null) => run(async () => {
    setSheet(null)
    const old = likedAt(place?.id ?? null)
    if (old) await deleteFavorite(old.id)
    else await saveFavorite({ id: crypto.randomUUID(), name: title, items: favoriteItems(items, draft.icon, draft.meal), place_id: place?.id ?? null })
    changed()
    toast(place ? `${old ? 'Entfernt aus' : 'Gemerkt bei'} ${place.name}` : old ? 'Kein Liebling mehr' : 'Bei Lieblinge gespeichert')
  })
  const chooseFat = (choice: number) => run(async () => {
    const rest = items.filter((i) => i.key !== fat?.key)
    if (choice === 0) {
      setItems(rest)
      setFat({ choice })
      return
    }
    const oil = await loadFood(OIL_CODE)
    if (!oil) throw new Error('oil')
    const item = { ...itemFromFood(oil), amount: choice }
    setItems([...rest, item])
    setFat({ choice, key: item.key })
  })
  const open = sheet?.kind === 'item' ? items.find((i) => i.key === sheet.key) : undefined
  const replace = (i: Item) => setSheet({ kind: 'pick', replace: i.key, query: i.source === 'ai_estimate' || i.choices ? i.name : '' })

  return (
    <main className={`page sub editor${url ? ' with-photo' : ''}`}>
      {url && <img className="meal-photo" src={url} alt="Dein Foto" />}
      <PageHeader title={original ? 'Mahlzeit' : 'Prüfen'}>
        <button type="button" className={`round-button heart${liked ? ' on' : ''}`} onClick={() => (places.length ? setSheet({ kind: 'like' }) : favorite(null))} disabled={busy || problem !== null} aria-pressed={liked} aria-label="Als Liebling merken"><Heart size={22} strokeWidth={2.3} /></button>
      </PageHeader>
      <div className="editor-body">
        {draft.photo && <button type="button" className="pill glass wrong" onClick={() => setSheet({ kind: 'wrong' })}><MessageCircleQuestionMark size={19} />Stimmt nicht?</button>}
        <div className={`meal-head${url ? '' : ' pictured'}`}>
        {!url && <i className="food-tile"><FoodPicture name={draft.name} icon={draft.icon} src={items.length === 1 ? imageOf(items[0], products.data) : null} size={64} /></i>}
        <input className="meal-name" value={draft.name} maxLength={120} aria-label="Name" enterKeyHint="done" onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          onChange={(e) => { setRenamed(true); set({ name: e.target.value }) }} />
        <div className="meal-tools">
          <button type="button" className="pill" onClick={() => setSheet({ kind: 'when' })} aria-label={`${MEAL_NAMES[draft.meal]}, ${dayTitle(draft.day)} um ${draft.time} Uhr, ändern`}>
            <Picture name={MEAL_PICTURES[draft.meal]} size={24} />{MEAL_NAMES[draft.meal]}, {draft.day === berlin().day ? draft.time : dayTitle(draft.day)}<ChevronDown size={18} strokeWidth={2.4} />
          </button>
        </div>
        </div>

        <section className="card"><Sum kcal={sum('kcal')} protein={sum('protein')} carbs={sum('carbs')} fat={sum('fat')} /></section>

        {draft.fatQuestion && <section className="card fat-question">
          <p>{draft.fatQuestion}</p>
          <div className="choices" role="group" aria-label="Zugesetztes Fett">
            {([[0, 'Nein'], [5, '1 TL'], [10, '1 EL'], [20, '2 EL']] as const).map(([g, label]) => (
              <button key={g} type="button" disabled={busy} aria-pressed={fat?.choice === g} onClick={() => chooseFat(g)}>{label}</button>
            ))}
          </div>
        </section>}

        <section className="card items" aria-label="Zutaten">
        <ul>
          {items.map((item) => (
            <ItemRow key={item.key} item={item} image={imageOf(item, products.data)} check={item.key === top} alone={items.length === 1} onChange={(amount) => change(item.key, { amount })} onPieces={(pieces) => change(item.key, { pieces })} onSwitch={swap}
              onOpen={() => setSheet({ kind: 'item', key: item.key })} onReplace={() => replace(item)} />
          ))}
        </ul>
        <button type="button" className="add-item" onClick={() => setSheet({ kind: 'pick' })}><i><Plus size={22} strokeWidth={2.4} /></i>Zutat hinzufügen</button>
        </section>
        {original && <button type="button" className="button quiet" onClick={() => setSheet({ kind: 'delete' })}><Trash2 size={19} />Löschen</button>}
      </div>

      <div className="action-bar">
        {(error || (problem && items.length > 0)) && <p className="error" role="alert">{error ?? problem}</p>}
        <button type="button" className="button" disabled={busy || problem !== null} onClick={save}>{busy ? 'Moment …' : original ? 'Speichern' : 'Ins Tagebuch'}</button>
      </div>

      {sheet?.kind === 'pick' && <Sheet title={sheet.replace ? 'Austauschen' : 'Zutat'} onClose={() => setSheet(null)}>
        <FoodPicker start={sheet.query} onPick={(picked) => {
          const old = items.find((i) => i.key === sheet.replace)
          if (old) swap({ ...picked, key: old.key, id: old.id, amount: old.amount || picked.amount, pieces: old.pieces, range: old.range })
          else setItems([...items, picked])
          setSheet(null)
        }} />
      </Sheet>}
      {open && <ItemSheet item={open} image={imageOf(open, products.data)} onClose={() => setSheet(null)} onChange={(amount) => change(open.key, { amount })} onPieces={(pieces) => change(open.key, { pieces })} onSwitch={swap} onReplace={() => replace(open)}
        onRemove={() => { setItems(items.filter((i) => i.key !== open.key)); setSheet(null) }} />}
      {sheet?.kind === 'like' && <Sheet title="Merken bei" onClose={() => setSheet(null)}>
        <ul className="food-list">{[null, ...places].map((p) => (
          <li key={p?.id ?? ''} className="food-row"><button type="button" aria-pressed={likedAt(p?.id ?? null) !== undefined} onClick={() => favorite(p)}>
            {p ? <Shopfront picture={p.picture} size={34} stripes={5} /> : <i className="food-tile"><Picture name="heart" size={36} /></i>}<strong>{p?.name ?? 'Lieblinge'}</strong>
            {likedAt(p?.id ?? null) && <i className="quick done" aria-hidden="true"><Check size={20} strokeWidth={2.8} /></i>}
          </button></li>
        ))}</ul>
      </Sheet>}
      {sheet?.kind === 'when' && <Sheet title="Wann?" onClose={() => setSheet(null)}>
        <div className="meal-choice" role="group" aria-label="Mahlzeit">
          {MEALS.map((m) => <button key={m} type="button" aria-pressed={draft.meal === m} onClick={() => set({ meal: m })}><Picture name={MEAL_PICTURES[m]} size={52} /><span>{MEAL_NAMES[m]}</span></button>)}
        </div>
        <div className="pair">
          <Field label="Tag"><input type="date" value={draft.day} onChange={(e) => set({ day: e.target.value })} /></Field>
          <Field label="Uhrzeit"><input type="time" value={draft.time} onChange={(e) => set({ time: e.target.value })} /></Field>
        </div>
        <button type="button" className="button" onClick={() => setSheet(null)}>Fertig</button>
      </Sheet>}
      {sheet?.kind === 'wrong' && draft.photo && <Sheet title="Was ist es?" onClose={() => setSheet(null)}>
        <form className="form" onSubmit={(e) => {
          e.preventDefault()
          setAgain({ photo: draft.photo!, hint: hint.trim() })
          go(`/scan${targetQuery({ day: draft.day, meal: draft.meal })}`, true)
        }}>
          <input value={hint} maxLength={300} autoFocus aria-label="Hinweis zum Foto" placeholder="Monster Pacific Punch, 500 ml" onChange={(e) => setHint(e.target.value)} />
          <button type="submit" className="button" disabled={!hint.trim()}>Foto neu auswerten</button>
        </form>
      </Sheet>}
      {sheet?.kind === 'delete' && <Confirm title="Mahlzeit löschen?" text={`„${draft.name}“ wird aus deinem Tagebuch entfernt.`} action="Löschen" onConfirm={remove} onClose={() => setSheet(null)} />}
    </main>
  )
}

export function NewMeal() {
  const [draft] = useState(getDraft)
  useEffect(() => { if (!draft) go('/heute', true) }, [draft])
  return draft && <Editor initial={draft} />
}

export function EditMeal({ id }: { id: string }) {
  const [state, setState] = useState<{ entries?: Entry[]; error?: string }>({})
  const load = () => {
    setState({})
    loadGroup(id).then((entries) => setState({ entries }), (e) => setState({ error: messageOf(e) }))
  }
  useEffect(load, [id])
  const { entries, error } = state
  if (entries?.length) {
    const [group] = groupEntries(entries)
    const { day, time } = berlin(group.eatenAt)
    return <Editor original={entries} initial={{
      groupId: id, name: group.name, icon: group.icon, meal: group.meal, day, time,
      items: entries.map((e) => ({ key: e.id, id: e.id, name: e.name, ...pieceOf(e), unit: e.unit, per100: per100Of(e), source: e.source, source_ref: e.source_ref })),
    }} />
  }
  return (
    <main className="page sub">
      <PageHeader title="Mahlzeit" />
      {entries ? <p className="empty">Diese Mahlzeit gibt es nicht mehr.</p> : error ? <Notice onRetry={load}>{error}</Notice> : <Loading text="Lädt …" />}
    </main>
  )
}
