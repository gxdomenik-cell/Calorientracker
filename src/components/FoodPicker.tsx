import { Search, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useApp, useData } from '../app.tsx'
import { deleteProduct, loadProducts, messageOf, searchFoods } from '../lib/api.ts'
import { itemFromFood, itemFromProduct } from '../lib/draft.ts'
import { int } from '../lib/format.ts'
import { EMPTY } from '../lib/nutrition.ts'
import type { Food, Item, Product } from '../lib/types.ts'
import { ProductForm } from './ProductForm.tsx'
import { Confirm, Notice } from './ui.tsx'

const flat = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

export function FoodPicker({ onPick, start = '' }: { onPick: (item: Item) => void; start?: string }) {
  const { changed, toast } = useApp()
  const [text, setText] = useState(start)
  const [state, setState] = useState<{ foods: Food[]; busy: boolean; error?: string; done: string }>({ foods: [], busy: false, done: '' })
  const [creating, setCreating] = useState(false)
  const [removing, setRemoving] = useState<Product | null>(null)
  const [attempt, setAttempt] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const products = useData('products', loadProducts)
  const query = text.trim()

  useEffect(() => {
    if (query.length < 2) {
      setState({ foods: [], busy: false, done: '' })
      return
    }
    const abort = new AbortController()
    setState((s) => ({ ...s, busy: true, error: undefined }))
    const timer = setTimeout(() => {
      searchFoods(query, abort.signal).then(
        (foods) => !abort.signal.aborted && setState({ foods, busy: false, done: query }),
        (e) => !abort.signal.aborted && setState({ foods: [], busy: false, error: messageOf(e), done: query }),
      )
    }, 300)
    return () => { clearTimeout(timer); abort.abort() }
  }, [query, attempt])

  if (creating) {
    return <ProductForm action="Übernehmen" onSubmit={(p) => onPick(itemFromProduct(p, true))}
      initial={{ ...EMPTY, barcode: null, name: query, brand: null, base_unit: 'g', serving: null, source: 'manual' }} />
  }
  const own = (products.data ?? []).filter((p) => flat(`${p.name}${p.brand ?? ''}`).includes(flat(query))).slice(0, query ? 10 : 30)

  return (
    <div className="picker">
      <div className="search-box">
        <Search size={22} aria-hidden="true" />
        <input ref={input} type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Zum Beispiel Haferflocken" aria-label="Lebensmittel suchen"
          autoComplete="off" autoCorrect="off" enterKeyHint="search" autoFocus maxLength={80} />
      </div>
      {own.length > 0 && <>
        <h2 className="list-title">Deine Produkte</h2>
        <ul className="card results">
          {own.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onPick(itemFromProduct(p))}><span>{p.name}{p.brand && <small>{p.brand}</small>}</span><b>{p.kcal === null ? 'k. A.' : `${int(p.kcal)} kcal`}</b></button>
              <button type="button" className="icon-button" aria-label={`${p.name} löschen`} onClick={() => setRemoving(p)}><Trash2 size={19} /></button>
            </li>
          ))}
        </ul>
      </>}
      {query.length >= 2 && <>
        <h2 className="list-title">Lebensmittel <small>je 100 g</small></h2>
        {state.error && <Notice onRetry={() => setAttempt((n) => n + 1)}>{state.error}</Notice>}
        {state.foods.length > 0 && <ul className="card results" aria-busy={state.busy}>
          {state.foods.map((f) => (
            <li key={f.code}><button type="button" onClick={() => onPick(itemFromFood(f))}><span>{f.name}</span><b>{f.kcal === null ? 'k. A.' : `${int(f.kcal)} kcal`}</b></button></li>
          ))}
        </ul>}
        {state.busy && state.foods.length === 0 && <p className="empty" role="status">Suche läuft …</p>}
        {!state.busy && !state.error && state.done === query && state.foods.length === 0 && <p className="empty">Nichts gefunden. Versuch ein anderes Wort oder trag die Werte selbst ein.</p>}
      </>}
      <button type="button" className="button secondary" onClick={() => setCreating(true)}>Selbst eintragen</button>
      {removing && <Confirm title="Produkt löschen?" text={`„${removing.name}“ verschwindet aus deinen Produkten. Dein Tagebuch bleibt, wie es ist.`} action="Löschen"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          const { id } = removing
          setRemoving(null)
          deleteProduct(id).then(() => { changed(); toast('Produkt gelöscht') }, (e) => toast(messageOf(e)))
        }} />}
    </div>
  )
}
