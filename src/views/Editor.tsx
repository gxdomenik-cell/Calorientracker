import { ArrowLeftRight, Heart, Minus, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useAction, useApp } from '../app.tsx'
import { FoodIcon, ICON_NAMES, Tile } from '../components/FoodIcon.tsx'
import { FoodPicker } from '../components/FoodPicker.tsx'
import { Confirm, Field, Loading, Notice, NumberInput, PageHeader, Sheet } from '../components/ui.tsx'
import { addFavorite, deleteGroup, loadFood, loadGroup, messageOf, saveMeal } from '../lib/api.ts'
import { berlin } from '../lib/dates.ts'
import { type Draft, getDraft, itemFromFood, setDraft } from '../lib/draft.ts'
import { dec, grams, int, NA } from '../lib/format.ts'
import { defaultName, groupEntries, iconFor, looksWrong, per100Of, portion, total } from '../lib/nutrition.ts'
import { go } from '../lib/router.ts'
import { type Entry, ICONS, type Item, MEAL_NAMES, MEALS, type Source } from '../lib/types.ts'

const SOURCE_NAMES: Record<Source, string> = {
  bls: 'Datenbank (BLS)', product: 'Packungsangabe', ai_estimate: 'KI-Schätzung', manual: 'Eigene Angabe',
}
/** Rapsöl aus dem Bundeslebensmittelschlüssel, für die Frage nach verstecktem Fett. */
export const OIL_CODE = 'Q180000'
const MAX_AMOUNT = 5000

function ItemCard({ item, highlight, onChange, onReplace, onRemove }: {
  item: Item; highlight: boolean; onChange: (amount: number) => void; onReplace: () => void; onRemove: () => void
}) {
  // Obergrenze des Reglers bleibt beim Ziehen stehen
  const [top] = useState(() => Math.max(300, Math.ceil((Math.max(item.amount, item.range?.[1] ?? 0) * 2) / 100) * 100))
  const { per100: p, amount, unit } = item
  const kcal = portion(p.kcal, amount)
  const step = (n: number) => onChange(Math.min(MAX_AMOUNT, Math.max(1, Math.round(amount + n))))
  const macro = (name: string, v: number | null) => <span>{name} <b>{v === null ? NA : `${dec(portion(v, amount))} g`}</b></span>
  return (
    <li className={`card item${highlight ? ' highlight' : ''}`} aria-label={item.name}>
      {highlight && <p className="flag">Bitte Menge prüfen</p>}
      <div className="item-head">
        <span><strong>{item.name}</strong><small className={item.source === 'ai_estimate' ? 'estimate' : ''}>{SOURCE_NAMES[item.source]}{p.kcal !== null && ` · ${int(p.kcal)} kcal je 100 ${unit}`}</small></span>
        <strong className="item-kcal">{kcal === null ? NA : `${int(kcal)} kcal`}</strong>
      </div>
      {p.kcal === null ? <p className="hint">Dazu gibt es keine Nährwerte. Bitte austauschen oder löschen.</p> : <>
        <div className="amount">
          <button type="button" className="step" onClick={() => step(-10)} aria-label="10 weniger"><Minus size={20} /></button>
          <NumberInput label={`Menge ${item.name}`} value={amount || null} unit={unit} onChange={(n) => onChange(n === null ? 0 : Math.min(MAX_AMOUNT, n))} />
          <button type="button" className="step" onClick={() => step(10)} aria-label="10 mehr"><Plus size={20} /></button>
        </div>
        <input type="range" min={1} max={top} value={Math.min(top, Math.max(1, amount))} aria-label={`Menge ${item.name} einstellen`} onChange={(e) => onChange(Number(e.target.value))}
          style={{ '--fill': `${((Math.min(top, Math.max(1, amount)) - 1) / (top - 1)) * 100}%` } as React.CSSProperties} />
        {item.range && item.range[0] < item.range[1] && <p className="muted">Geschätzt: {int(item.range[0])} bis {int(item.range[1])} {unit}</p>}
        <p className="item-macros">{macro('Eiweiß', p.protein)}{macro('Kohlenh.', p.carbs)}{macro('Fett', p.fat)}</p>
        {looksWrong(p) && <p className="hint">Werte bitte prüfen</p>}
      </>}
      <div className="item-actions">
        <button type="button" onClick={onReplace}><ArrowLeftRight size={18} />Austauschen</button>
        <button type="button" onClick={onRemove}><Trash2 size={18} />Löschen</button>
      </div>
    </li>
  )
}

export function Editor({ initial, original }: { initial: Draft; original?: Entry[] }) {
  const { user, changed, toast } = useApp()
  const [draft, update] = useState(initial)
  const [renamed, setRenamed] = useState(Boolean(original || initial.photo || initial.name !== defaultName(initial.items)))
  const [picking, setPicking] = useState<{ replace?: string; query?: string } | null>(null)
  const [choosingIcon, setChoosingIcon] = useState(false)
  const [asking, setAsking] = useState(false)
  const [fat, setFat] = useState<{ choice: number; key?: string } | null>(null)
  const { busy, error, setError, run } = useAction()
  const set = (patch: Partial<Draft>) => { setError(null); update((d) => ({ ...d, ...patch })) }

  // Entwurf überlebt den Wechsel zu einer anderen Ansicht
  useEffect(() => { if (!original) setDraft(draft) }, [draft, original])

  const setItems = (items: Item[]) => {
    const plate = initial.photo || original
    set({ items, ...(renamed || items.length === 0 ? {} : { name: defaultName(items) }), ...(plate || items.length === 0 ? {} : { icon: iconFor(items) }) })
  }
  const { items } = draft
  const sum = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => total(items.map((i) => portion(i.per100[k], i.amount)))
  const top = useMemo(() => {
    if (!initial.photo || items.length < 2) return null
    return items.reduce((a, b) => ((portion(b.per100.kcal, b.amount) ?? 0) > (portion(a.per100.kcal, a.amount) ?? 0) ? b : a)).key
  }, [items, initial.photo])

  const problem = items.length === 0 ? 'Bitte füge mindestens ein Lebensmittel hinzu.'
    : items.some((i) => i.per100.kcal === null) ? 'Bei einem Lebensmittel fehlen die Nährwerte. Bitte austauschen oder löschen.'
    : items.some((i) => !(i.amount > 0)) ? 'Bitte trage bei jedem Lebensmittel eine Menge ein.'
    : !draft.day || !draft.time ? 'Bitte wähle Datum und Uhrzeit.' : null

  const save = () => run(async () => {
    await saveMeal(user, draft, original)
    setDraft(null)
    changed()
    toast(original ? 'Änderungen gespeichert' : 'Gespeichert')
    go(`/tagebuch${draft.day === berlin().day ? '' : `?tag=${draft.day}`}`, true)
  })
  const remove = () => run(async () => {
    setAsking(false)
    await deleteGroup(draft.groupId!)
    changed()
    toast('Gelöscht')
    go(`/tagebuch${draft.day === berlin().day ? '' : `?tag=${draft.day}`}`, true)
  })
  const favorite = () => run(async () => {
    await addFavorite((draft.name.trim() || defaultName(items)).slice(0, 120), items.map(({ name, amount, unit, per100, source, source_ref }) => (
      { name, amount, unit, per100, source, source_ref, icon: draft.icon })))
    changed()
    toast('Als Favorit gemerkt')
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

  return (
    <main className="page sub-page has-action">
      <PageHeader title={original ? 'Mahlzeit' : initial.photo ? 'Bitte prüfen' : 'Hinzufügen'}>
        <button type="button" className="round-button" onClick={favorite} disabled={busy || problem !== null} aria-label="Als Favorit merken"><Heart size={22} /></button>
      </PageHeader>

      <section className="card meal-meta">
        <div className="name-row">
          <button type="button" className="tile-button" onClick={() => setChoosingIcon(true)} aria-label={`Symbol ändern, jetzt ${ICON_NAMES[draft.icon]}`}><Tile icon={draft.icon} size={32} /></button>
          <Field label="Name"><input value={draft.name} maxLength={120} onChange={(e) => { setRenamed(true); set({ name: e.target.value }) }} /></Field>
        </div>
        <div className="chips" role="group" aria-label="Mahlzeit">
          {MEALS.map((m) => <button key={m} type="button" aria-pressed={draft.meal === m} onClick={() => set({ meal: m })}>{MEAL_NAMES[m]}</button>)}
        </div>
        <div className="two">
          <Field label="Tag"><input type="date" value={draft.day} onChange={(e) => set({ day: e.target.value })} /></Field>
          <Field label="Uhrzeit"><input type="time" value={draft.time} onChange={(e) => set({ time: e.target.value })} /></Field>
        </div>
      </section>

      {draft.fatQuestion && <section className="card fat-question">
        <p><strong>{draft.fatQuestion}</strong></p>
        <div className="chips" role="group" aria-label="Zugesetztes Fett">
          {[[0, 'Nein'], [5, '1 TL (5 g)'], [10, '1 EL (10 g)']].map(([g, label]) => (
            <button key={g} type="button" disabled={busy} aria-pressed={fat?.choice === g} onClick={() => chooseFat(g as number)}>{label}</button>
          ))}
        </div>
      </section>}

      <ul className="items">
        {items.map((item) => (
          <ItemCard key={item.key} item={item} highlight={item.key === top}
            onChange={(amount) => setItems(items.map((i) => (i.key === item.key ? { ...i, amount } : i)))}
            onReplace={() => setPicking({ replace: item.key, query: item.source === 'ai_estimate' ? item.name : '' })}
            onRemove={() => setItems(items.filter((i) => i.key !== item.key))} />
        ))}
      </ul>
      <button type="button" className="add-meal" onClick={() => setPicking({})}><Plus size={24} /><span>Zutat hinzufügen</span></button>
      {original && <button type="button" className="button secondary" onClick={() => setAsking(true)}><Trash2 size={19} />Mahlzeit löschen</button>}

      <div className="action-bar">
        <div className="action-sum" aria-live="polite">
          <strong>{int(sum('kcal').value)} kcal</strong>
          <small>E {grams(sum('protein'))} · K {grams(sum('carbs'))} · F {grams(sum('fat'))}</small>
        </div>
        <button type="button" className="button" disabled={busy || problem !== null} onClick={save}>{busy ? 'Moment …' : 'Speichern'}</button>
        {(error || (problem && items.length > 0)) && <p className="error" role="alert">{error ?? problem}</p>}
      </div>

      {picking && <Sheet title={picking.replace ? 'Austauschen' : 'Zutat hinzufügen'} onClose={() => setPicking(null)}>
        <FoodPicker start={picking.query} onPick={(picked) => {
          setItems(picking.replace
            ? items.map((i) => (i.key === picking.replace ? { ...picked, key: i.key, id: i.id, amount: i.amount || picked.amount, range: i.range } : i))
            : [...items, picked])
          setPicking(null)
        }} />
      </Sheet>}
      {choosingIcon && <Sheet title="Symbol wählen" onClose={() => setChoosingIcon(false)}>
        <div className="icon-grid">
          {ICONS.map((i) => <button key={i} type="button" aria-pressed={draft.icon === i} onClick={() => { set({ icon: i }); setChoosingIcon(false) }}><FoodIcon icon={i} size={30} /><small>{ICON_NAMES[i]}</small></button>)}
        </div>
      </Sheet>}
      {asking && <Confirm title="Mahlzeit löschen?" text={`„${draft.name}“ wird aus deinem Tagebuch entfernt.`} action="Löschen" onConfirm={remove} onClose={() => setAsking(false)} />}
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
      items: entries.map((e) => ({ key: e.id, id: e.id, name: e.name, amount: e.amount, unit: e.unit, per100: per100Of(e), source: e.source, source_ref: e.source_ref })),
    }} />
  }
  if (!entries && !error) return <main className="page sub-page"><PageHeader title="Mahlzeit" /><Loading text="Wird geladen …" /></main>
  return (
    <main className="page sub-page"><PageHeader title="Mahlzeit" />
      {error ? <Notice onRetry={load}>{error}</Notice> : <p className="empty">Diese Mahlzeit gibt es nicht mehr.</p>}
    </main>
  )
}
