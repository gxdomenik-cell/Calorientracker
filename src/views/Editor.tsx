import { ArrowLeftRight, ChevronDown, Heart, MessageCircleQuestionMark, Minus, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { FoodPicker } from '../components/FoodPicker.tsx'
import { FoodPicture, Picture } from '../components/Picture.tsx'
import { Donut } from '../components/Rings.tsx'
import { Confirm, Field, Loading, Notice, NumberInput, PageHeader, Segments, Sheet, useCount } from '../components/ui.tsx'
import { addFavorite, deleteGroup, loadFood, loadGroup, loadProducts, messageOf, saveMeal } from '../lib/api.ts'
import { berlin, dayTitle } from '../lib/dates.ts'
import { type Draft, getDraft, itemFromFood, setAgain, setDraft, switchProduct } from '../lib/draft.ts'
import { grams, int, NA } from '../lib/format.ts'
import { defaultName, groupEntries, iconFor, looksWrong, per100Of, portion, total } from '../lib/nutrition.ts'
import { MEAL_PICTURES } from '../lib/pictures.ts'
import { go, targetQuery } from '../lib/router.ts'
import { type Entry, type Item, MEAL_NAMES, MEALS, type Source } from '../lib/types.ts'
import { usePhotoUrl } from './Scan.tsx'

const SOURCE_NAMES: Record<Source, string> = {
  bls: 'Datenbank (BLS)', product: 'Packungsangabe', ai_estimate: 'KI-Schätzung', manual: 'Eigene Angabe',
}
/** Rapsöl aus dem Bundeslebensmittelschlüssel, für die Frage nach verstecktem Fett. */
export const OIL_CODE = 'Q180000'
const MAX_AMOUNT = 5000

function Amount({ item, onChange }: { item: Item; onChange: (amount: number) => void }) {
  const { amount, unit, name } = item
  const step = unit === 'ml' ? 50 : amount <= 30 ? 5 : 10
  const move = (dir: 1 | -1) => {
    onChange(Math.min(MAX_AMOUNT, Math.max(1, (dir > 0 ? Math.floor(amount / step) + 1 : Math.ceil(amount / step) - 1) * step)))
    navigator.vibrate?.(5)
  }
  return (
    <div className="amount">
      <button type="button" onClick={() => move(-1)} aria-label={`${name}: weniger`}><Minus size={18} strokeWidth={2.6} /></button>
      <NumberInput label={`Menge ${name}`} value={amount || null} unit={unit} onChange={(n) => onChange(n === null ? 0 : Math.min(MAX_AMOUNT, n))} />
      <button type="button" onClick={() => move(1)} aria-label={`${name}: mehr`}><Plus size={18} strokeWidth={2.6} /></button>
    </div>
  )
}

/** Kacheln mit den möglichen Sorten eines Produkts. */
function Kinds({ item, onPick, onOther }: { item: Item; onPick: (i: Item) => void; onOther: () => void }) {
  return (
    <div className="kinds" role="group" aria-label="Sorte">
      {item.choices!.map((p) => (
        <button key={p.barcode} type="button" aria-pressed={p.barcode === item.source_ref} onClick={() => onPick(switchProduct(item, p))}>
          <FoodPicture name={p.name} icon="drink" src={p.image} size={72} />
          <strong>{p.name}</strong><small>{int(p.kcal ?? 0)} kcal je 100 {p.base_unit}</small>
        </button>
      ))}
      <button type="button" className="other" onClick={onOther}><Picture name="plate" size={72} /><strong>Etwas anderes</strong></button>
    </div>
  )
}

function ItemRow({ item, image, check, alone, onChange, onOpen, onSwitch, onReplace }: {
  item: Item; image?: string | null; check: boolean; alone: boolean; onChange: (amount: number) => void; onOpen: () => void; onSwitch: (i: Item) => void; onReplace: () => void
}) {
  const { per100: p, amount } = item
  const kcal = portion(p.kcal, amount)
  const flags = [item.source === 'ai_estimate' && 'KI-Schätzung', check && 'Menge prüfen', looksWrong(p) && 'Werte prüfen'].filter(Boolean)
  return (
    <li className={`item${alone ? ' alone' : ''}`} aria-label={item.name}>
      <button type="button" className="item-open" onClick={onOpen} aria-label={`${item.name}, Einzelheiten`}>
        <i className="food-tile"><FoodPicture name={item.name} icon={item.unit === 'ml' ? 'drink' : iconFor([item])} src={image} size={46} /></i>
        <strong>{item.name}<small>{kcal === null ? NA : `${int(kcal)} kcal`}</small>{flags.length > 0 && <small className="flag">{flags.join(', ')}</small>}</strong>
      </button>
      {item.choices && item.choices.length > 1 && !item.sure && <><h3>Welche Sorte ist es?</h3><Kinds item={item} onPick={onSwitch} onOther={onReplace} /></>}
      {p.kcal === null ? <button type="button" className="button compact" onClick={onReplace}><ArrowLeftRight size={18} />Austauschen</button>
        : alone ? <Amount item={item} onChange={onChange} />
        : <NumberInput label={`Menge ${item.name}`} value={amount || null} unit={item.unit} onChange={(n) => onChange(n === null ? 0 : Math.min(MAX_AMOUNT, n))} />}
    </li>
  )
}

function ItemSheet({ item, image, onChange, onSwitch, onReplace, onRemove, onClose }: {
  item: Item; image?: string | null; onChange: (amount: number) => void; onSwitch: (i: Item) => void; onReplace: () => void; onRemove: () => void; onClose: () => void
}) {
  const [whole] = useState(item.amount)
  const { per100: p, amount, unit, range } = item
  const values = [['Kalorien', p.kcal, 'kcal'], ['Eiweiß', p.protein, 'g'], ['Kohlenhydrate', p.carbs, 'g'], ['Fett', p.fat, 'g'], ['Zucker', p.sugar, 'g'], ['Salz', p.salt, 'g']] as const
  const size = [['half', whole / 2], ['whole', whole], ['double', whole * 2]] as const
  return (
    <Sheet title={item.name} onClose={onClose}>
      <div className="unknown"><FoodPicture name={item.name} src={image} size={112} />
        <ul className="value-list">{values.map(([n, v, u]) => {
          const part = portion(v, amount)
          return <li key={n}><span>{n}</span><b>{part === null ? NA : u === 'kcal' ? `${int(part)} kcal` : grams(total([part]), 1)}</b></li>
        })}</ul>
      </div>
      <Amount item={item} onChange={onChange} />
      {whole > 1 && whole * 2 <= MAX_AMOUNT && <Segments label="Portion" value={size.find(([, n]) => Math.round(n) === amount)?.[0] ?? ('' as 'half')} options={[['half', 'Halb'], ['whole', 'Ganz'], ['double', 'Doppelt']]}
        onChange={(v) => onChange(Math.max(1, Math.round(size.find(([k]) => k === v)![1])))} />}
      <p className="source">{SOURCE_NAMES[item.source]}{range && range[0] < range[1] && `, geschätzt ${int(range[0])} bis ${int(range[1])} ${unit}`}</p>
      {item.choices && item.choices.length > 1 && <Kinds item={item} onPick={onSwitch} onOther={onReplace} />}
      <div className="pair">
        <button type="button" className="button quiet" onClick={onReplace}><ArrowLeftRight size={19} />Austauschen</button>
        <button type="button" className="button quiet" onClick={onRemove}><Trash2 size={19} />Löschen</button>
      </div>
    </Sheet>
  )
}

export function Editor({ initial, original }: { initial: Draft; original?: Entry[] }) {
  const { user, changed, toast } = useApp()
  const products = useData('products', loadProducts)
  const [draft, update] = useState(initial)
  const [renamed, setRenamed] = useState(Boolean(original || initial.photo || initial.name !== defaultName(initial.items)))
  const [sheet, setSheet] = useState<{ kind: 'pick'; replace?: string; query?: string } | { kind: 'item'; key: string } | { kind: 'when' | 'delete' | 'wrong' } | null>(null)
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
  const amountOf = (key: string) => (amount: number) => setItems(items.map((i) => (i.key === key ? { ...i, amount } : i)))
  const imageOf = (i: Item) => i.image ?? (i.source === 'product' && i.source_ref ? products.data?.find((p) => p.barcode === i.source_ref)?.image_url : null)
  const sum = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => total(items.map((i) => portion(i.per100[k], i.amount)))
  const kcal = useCount(sum('kcal').value)
  const top = useMemo(() => {
    if (!initial.photo || items.length < 2) return null
    return items.reduce((a, b) => ((portion(b.per100.kcal, b.amount) ?? 0) > (portion(a.per100.kcal, a.amount) ?? 0) ? b : a)).key
  }, [items, initial.photo])

  const problem = items.length === 0 ? 'Bitte füge etwas hinzu.'
    : items.some((i) => i.per100.kcal === null) ? 'Bei einem Lebensmittel fehlen die Werte.'
    : items.some((i) => !(i.amount > 0)) ? 'Bitte trage überall eine Menge ein.'
    : !draft.day || !draft.time ? 'Bitte wähle Datum und Uhrzeit.' : null
  const home = () => go(draft.day === berlin().day ? '/heute' : `/heute?tag=${draft.day}`, true)

  const save = () => run(async () => {
    await saveMeal(user, draft, original)
    setDraft(null)
    changed()
    toast('Gespeichert')
    home()
  })
  const remove = () => run(async () => {
    setSheet(null)
    await deleteGroup(draft.groupId!)
    changed()
    toast('Gelöscht')
    home()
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
  const open = sheet?.kind === 'item' ? items.find((i) => i.key === sheet.key) : undefined
  const replace = (i: Item) => setSheet({ kind: 'pick', replace: i.key, query: i.source === 'ai_estimate' || i.choices ? i.name : '' })

  return (
    <main className={`page sub editor${url ? ' with-photo' : ''}`}>
      {url && <img className="meal-photo" src={url} alt="Dein Foto" />}
      <PageHeader title={original ? 'Mahlzeit' : 'Prüfen'}>
        <button type="button" className="round-button" onClick={favorite} disabled={busy || problem !== null} aria-label="Als Favorit merken"><Heart size={22} strokeWidth={2.3} /></button>
      </PageHeader>
      <div className="editor-body">
        {draft.photo && <button type="button" className="pill glass wrong" onClick={() => setSheet({ kind: 'wrong' })}><MessageCircleQuestionMark size={19} />Stimmt nicht?</button>}
        <div className={`meal-head${url ? '' : ' pictured'}`}>
        {!url && <i className="food-tile"><FoodPicture name={draft.name} icon={draft.icon} src={items.length === 1 ? imageOf(items[0]) : null} size={64} /></i>}
        <input className="meal-name" value={draft.name} maxLength={120} aria-label="Name" enterKeyHint="done" onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          onChange={(e) => { setRenamed(true); set({ name: e.target.value }) }} />
        <div className="meal-tools">
          <button type="button" className="pill" onClick={() => setSheet({ kind: 'when' })} aria-label={`${MEAL_NAMES[draft.meal]}, ${dayTitle(draft.day)} um ${draft.time} Uhr, ändern`}>
            <Picture name={MEAL_PICTURES[draft.meal]} size={24} />{MEAL_NAMES[draft.meal]}, {draft.day === berlin().day ? draft.time : dayTitle(draft.day)}<ChevronDown size={18} strokeWidth={2.4} />
          </button>
        </div>
        </div>

        <section className="card sum">
          <Donut protein={sum('protein').value} carbs={sum('carbs').value} fat={sum('fat').value}><strong>{int(kcal)}</strong><span>kcal</span></Donut>
          <ul className="legend" aria-label="Summe">
            {([['protein', 'Eiweiß'], ['carbs', 'Kohlenhydrate'], ['fat', 'Fett']] as const).map(([key, name]) => <li key={key} className={key}><strong>{grams(sum(key))}</strong><span>{name}</span></li>)}
          </ul>
        </section>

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
            <ItemRow key={item.key} item={item} image={imageOf(item)} check={item.key === top} alone={items.length === 1} onChange={amountOf(item.key)} onSwitch={swap}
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
          if (old) swap({ ...picked, key: old.key, id: old.id, amount: old.amount || picked.amount, range: old.range })
          else setItems([...items, picked])
          setSheet(null)
        }} />
      </Sheet>}
      {open && <ItemSheet item={open} image={imageOf(open)} onClose={() => setSheet(null)} onChange={amountOf(open.key)} onSwitch={swap} onReplace={() => replace(open)}
        onRemove={() => { setItems(items.filter((i) => i.key !== open.key)); setSheet(null) }} />}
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
      items: entries.map((e) => ({ key: e.id, id: e.id, name: e.name, amount: e.amount, unit: e.unit, per100: per100Of(e), source: e.source, source_ref: e.source_ref })),
    }} />
  }
  return (
    <main className="page sub">
      <PageHeader title="Mahlzeit" />
      {entries ? <p className="empty">Diese Mahlzeit gibt es nicht mehr.</p> : error ? <Notice onRetry={load}>{error}</Notice> : <Loading text="Lädt …" />}
    </main>
  )
}
