import { Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { Still, useDishes } from '../components/Dishes.tsx'
import { FoodPicker } from '../components/FoodPicker.tsx'
import { imageOf, ItemRow, ItemSheet, Sum } from '../components/Items.tsx'
import { MealTabs } from '../components/MealTabs.tsx'
import { Confirm, Loading, Notice, NumberInput, PageHeader, Sheet, Stepper } from '../components/ui.tsx'
import { deleteRecipe, loadProducts, saveRecipe } from '../lib/api.ts'
import { berlin, suggestMeal } from '../lib/dates.ts'
import { type Dish, perPortion, portionText, rawWeight } from '../lib/dishes.ts'
import { getRecipeDraft, type RecipeDraft, setRecipeDraft } from '../lib/draft.ts'
import { plain } from '../lib/format.ts'
import { iconFor, uid } from '../lib/nutrition.ts'
import { go, type Target, targetQuery } from '../lib/router.ts'
import { type Item, MEALS } from '../lib/types.ts'

const MAX_ITEMS = 60
const draftOf = (dish: Dish): RecipeDraft => ({
  name: dish.name, meals: dish.meals, portions: dish.portions, minutes: dish.minutes, steps: dish.steps.join('\n'),
  items: dish.items.map(({ piece: _piece, ...i }) => ({ ...i, key: uid() })),
  yield: dish.cooked ? dish.cooked / rawWeight(dish.items) : null,
})

/** Eigenes Rezept anlegen oder ändern. Ein mitgeliefertes Rezept wird dabei zur eigenen Kopie. */
function Form({ dish, target }: { dish?: Dish; target: Target }) {
  const { user, changed, toast } = useApp()
  const key = dish?.id ?? 'neu'
  const [id] = useState(() => (dish?.own ? dish.id : crypto.randomUUID()))
  const [draft, update] = useState<RecipeDraft>(() => getRecipeDraft(key) ?? (dish ? draftOf(dish)
    : { name: '', meals: [MEALS.find((m) => m === target.meal) ?? suggestMeal(berlin().time)], portions: 2, minutes: null, steps: '', items: [], yield: null }))
  const [sheet, setSheet] = useState<{ kind: 'pick'; replace?: string } | { kind: 'item'; key: string } | { kind: 'delete' } | null>(null)
  const products = useData('products', loadProducts)
  const { busy, error, setError, run } = useAction()
  const set = (patch: Partial<RecipeDraft>) => { setError(null); update((d) => ({ ...d, ...patch })) }
  useEffect(() => { setRecipeDraft({ key, draft }) }, [key, draft])

  const { items } = draft
  const amountOf = (item: string) => (amount: number) => set({ items: items.map((i) => (i.key === item ? { ...i, amount } : i)) })
  const swap = (next: Item) => set({ items: items.map((i) => (i.key === next.key ? next : i)) })
  const open = sheet?.kind === 'item' ? items.find((i) => i.key === sheet.key) : undefined
  const one = perPortion(draft)
  const raw = rawWeight(items)
  const weight = draft.yield === null || raw <= 0 ? null : Math.max(1, Math.round(raw * draft.yield))
  const problem = !draft.name.trim() ? 'Wie heißt dein Rezept?'
    : items.length === 0 ? 'Bitte füge eine Zutat hinzu.'
    : items.some((i) => i.per100.kcal === null) ? 'Bei einer Zutat fehlen die Werte.'
    : items.some((i) => !(i.amount > 0)) ? 'Bitte trage überall eine Menge ein.' : null

  const save = () => run(async () => {
    await saveRecipe(user, { id, name: draft.name.trim(), meals: draft.meals, portions: draft.portions, minutes: draft.minutes, steps: draft.steps.trim() || null, weight, items })
    setRecipeDraft(null)
    changed()
    toast('Rezept gespeichert')
    go(`/rezept/${id}${targetQuery(target)}`, true)
  })
  const remove = () => run(async () => {
    setSheet(null)
    await deleteRecipe(id)
    setRecipeDraft(null)
    changed()
    toast('Rezept gelöscht')
    go(`/rezepte${targetQuery(target)}`, true)
  })
  return (
    <main className="page sub recipe has-bar">
      <PageHeader title={dish?.own ? 'Rezept ändern' : 'Neues Rezept'} fallback="/rezepte" />
      {items.length > 0 && <div className="recipe-hero"><Still dish={{ name: draft.name, icon: iconFor(items), items }} size={112} parts={4} /></div>}
      <input className="card recipe-title" value={draft.name} maxLength={120} placeholder="Name, z. B. Omas Suppe" aria-label="Name des Rezepts" autoComplete="off" enterKeyHint="done"
        onChange={(e) => set({ name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      <h2 className="tabs-title">Passt zu</h2>
      <MealTabs label="Passt zu" value={draft.meals} onPick={(m) => set({ meals: MEALS.filter((x) => (x === m) !== draft.meals.includes(x)) })} />
      <section className="card items" aria-label="Zutaten">
        <ul>{items.map((item) => <ItemRow key={item.key} item={item} image={imageOf(item, products.data)} check={false} alone={false} onChange={amountOf(item.key)} onSwitch={swap}
          onOpen={() => setSheet({ kind: 'item', key: item.key })} onReplace={() => setSheet({ kind: 'pick', replace: item.key })} />)}</ul>
        {items.length < MAX_ITEMS && <button type="button" className="add-item" onClick={() => setSheet({ kind: 'pick' })}><i><Plus size={22} strokeWidth={2.4} /></i>Zutat hinzufügen</button>}
      </section>
      <section className="card recipe-facts">
        <div><span>Reicht für</span><Stepper label="Reicht für" text={portionText(draft.portions)} value={draft.portions} max={20} onChange={(portions) => set({ portions })} /></div>
        <div><span>Dauert</span><NumberInput label="Dauer in Minuten" unit="min" placeholder="–" value={draft.minutes} onChange={(n) => set({ minutes: n === null || n < 1 ? null : Math.min(1440, Math.round(n)) })} /></div>
        {raw > 0 && <div><span>Wiegt fertig gekocht</span><NumberInput label="Fertiges Gewicht in Gramm" unit="g" placeholder={plain(Math.round(raw))} value={weight} onChange={(n) => set({ yield: n === null || n < 1 ? null : Math.min(100000, Math.round(n)) / raw })} /></div>}
      </section>
      {items.length > 0 && <section className="card" aria-label="Je Portion"><h3>Je Portion</h3><Sum kcal={one.kcal} protein={one.protein} carbs={one.carbs} fat={one.fat} /></section>}
      <label className="card recipe-steps"><h2>Zubereitung</h2>
        <textarea value={draft.steps} maxLength={5000} rows={4} placeholder="Jeder Schritt in eine neue Zeile" onChange={(e) => set({ steps: e.target.value })} /></label>
      {dish?.own && <button type="button" className="button quiet" onClick={() => setSheet({ kind: 'delete' })}><Trash2 size={19} />Löschen</button>}
      <div className="action-bar">
        {(error || (problem && (items.length > 0 || draft.name.trim()))) && <p className={error ? 'error' : 'small center'} role={error ? 'alert' : undefined}>{error ?? problem}</p>}
        <button type="button" className="button" disabled={busy || problem !== null} onClick={save}>{busy ? 'Moment …' : 'Speichern'}</button>
      </div>

      {sheet?.kind === 'pick' && <Sheet title={sheet.replace ? 'Austauschen' : 'Zutat'} onClose={() => setSheet(null)}>
        <FoodPicker onPick={(picked) => {
          const old = items.find((i) => i.key === sheet.replace)
          if (old) swap({ ...picked, key: old.key, amount: old.amount || picked.amount })
          else set({ items: [...items, picked] })
          setSheet(null)
        }} />
      </Sheet>}
      {open && <ItemSheet item={open} image={imageOf(open, products.data)} onClose={() => setSheet(null)} onChange={amountOf(open.key)} onSwitch={swap} onReplace={() => setSheet({ kind: 'pick', replace: open.key })}
        onRemove={() => { set({ items: items.filter((i) => i.key !== open.key) }); setSheet(null) }} />}
      {sheet?.kind === 'delete' && <Confirm title="Rezept löschen?" text={`„${draft.name}“ wird entfernt. Dein Tagebuch bleibt.`} action="Löschen" onConfirm={remove} onClose={() => setSheet(null)} />}
    </main>
  )
}

export function RecipeEditor({ id, target }: { id?: string; target: Target }) {
  const { dishes, ready, error, retry } = useDishes()
  const dish = dishes.find((d) => d.id === id)
  if (!id || dish) return <Form key={id ?? 'neu'} dish={dish} target={target} />
  return (
    <main className="page sub">
      <PageHeader title="Rezept" fallback="/rezepte" />
      {error ? <Notice onRetry={retry}>{error}</Notice> : ready ? <p className="empty">Dieses Rezept gibt es nicht mehr.</p> : <Loading text="Lädt …" />}
    </main>
  )
}
