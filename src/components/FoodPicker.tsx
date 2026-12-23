import { PencilLine, Plus, ScanBarcode, Search, ShoppingBasket, Trash2 } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { AppError, deleteFavorite, deleteProduct, loadFavorites, loadProducts, loadRecent, messageOf, type OffProduct, searchBrands, searchFoods } from '../lib/api.ts'
import { normalizeBarcode } from '../lib/barcode.ts'
import { groupImage } from '../lib/pictures.ts'
import { itemFromFood, itemFromProduct, productFromOff } from '../lib/draft.ts'
import { int, NA } from '../lib/format.ts'
import { findByCode } from '../lib/lookup.ts'
import { EMPTY, type Group, groupEntries, iconFor, portion, total } from '../lib/nutrition.ts'
import type { Favorite, Food, Icon, Item, Product } from '../lib/types.ts'
import { FoodPicture, Picture } from './Picture.tsx'
import { ProductForm } from './ProductForm.tsx'
import { Confirm, Notice } from './ui.tsx'

const flat = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

function Row({ name, sub, kcal, image, icon, onPick, onRemove }: {
  name: string; sub?: string | null; kcal: number | null; image?: string | null; icon?: Icon; onPick: () => void; onRemove?: () => void
}) {
  return (
    <li className="food-row">
      <button type="button" onClick={onPick}>
        <i className="food-tile"><FoodPicture name={name} icon={icon} src={image} size={40} /></i>
        <strong>{name}{sub && <small>{sub}</small>}</strong>
        <span>{kcal === null ? NA : <>{int(kcal)}<small> kcal</small></>}</span>
      </button>
      {onRemove ? <button type="button" className="remove" aria-label={`${name} löschen`} onClick={onRemove}><Trash2 size={20} /></button> : <i className="plus" aria-hidden="true"><Plus size={18} strokeWidth={2.6} /></i>}
    </li>
  )
}
const Rows = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) =>
  <section className="card"><div className="list-head"><h2>{title}</h2>{action}</div><ul className="food-list">{children}</ul></section>

export function FoodPicker({ onPick, onFavorite, onAgain, start = '' }: { onPick: (item: Item) => void; onFavorite?: (f: Favorite) => void; onAgain?: (g: Group) => void; start?: string }) {
  const { changed, toast } = useApp()
  const [text, setText] = useState(start)
  const [state, setState] = useState<{ foods: Food[]; busy: boolean; error?: string; done: string }>({ foods: [], busy: false, done: '' })
  const [creating, setCreating] = useState<{ barcode: string | null; name: string } | null>(null)
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState<{ name: string; remove: () => Promise<unknown> } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [brands, setBrands] = useState<{ query: string; list: OffProduct[] } | null>(null)
  const extra = useAction()
  const products = useData('products', loadProducts)
  const favorites = useData('favorites', loadFavorites)
  const recent = useData('recent', loadRecent)
  const query = text.trim()
  const code = normalizeBarcode(query)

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
      initial={{ ...EMPTY, barcode: creating.barcode, name: creating.name, brand: null, base_unit: 'g', serving: null, source: 'manual' }} />
  }
  const match = (s: string) => flat(s).includes(flat(query))
  const own = (products.data ?? []).filter((p) => match(`${p.name}${p.brand ?? ''}`)).slice(0, query ? 10 : 30)
  const liked = onFavorite ? (favorites.data ?? []).filter((f) => match(f.name)) : []
  // Jede Mahlzeit nur einmal, die neueste zuerst, Favoriten stehen schon oben
  const eaten = onAgain ? groupEntries(recent.data ?? []).reverse().filter((g, i, all) => match(g.name) && !liked.some((f) => f.name === g.name) && all.findIndex((o) => o.name === g.name) === i).slice(0, query ? 4 : 8) : []
  const edit = <button type="button" className="link" onClick={() => setEditing(!editing)}>{editing ? 'Fertig' : 'Bearbeiten'}</button>
  const byCode = () => extra.run(async () => {
    const found = await findByCode(code!)
    if ('item' in found) return onPick(found.item)
    setCreating({ barcode: found.code, name: found.product?.name ?? '' })
    toast(found.product ? 'Hier fehlen Werte' : 'Noch nicht bekannt')
  })
  const byBrand = () => extra.run(async () => {
    const list = await searchBrands(query)
    if (list.length === 0) throw new AppError('empty', 'Keine Marke gefunden.')
    setBrands({ query, list })
  })

  return (
    <div className="picker">
      <div className="search-box">
        <Search size={22} aria-hidden="true" />
        <input type="search" value={text} onChange={(e) => { setText(e.target.value); extra.setError(null) }} placeholder="Name, Marke oder Strichcode" aria-label="Lebensmittel suchen"
          autoComplete="off" autoCorrect="off" enterKeyHint="search" autoFocus maxLength={80} />
      </div>
      {code && <button type="button" className="button" disabled={extra.busy} onClick={byCode}><ScanBarcode size={21} />Strichcode suchen</button>}
      {liked.length > 0 && <Rows title="Favoriten" action={edit}>
        {liked.map((f) => <Row key={f.id} name={f.name} icon={f.items[0]?.icon ?? iconFor(f.items)} kcal={total(f.items.map((i) => portion(i.per100.kcal, i.amount))).value}
          onPick={() => onFavorite!(f)} onRemove={editing ? () => setRemoving({ name: f.name, remove: () => deleteFavorite(f.id) }) : undefined} />)}
      </Rows>}
      {eaten.length > 0 && <Rows title="Zuletzt gegessen">
        {eaten.map((g) => <Row key={g.id} name={g.name} icon={g.icon} image={groupImage(g, products.data)} kcal={g.kcal} onPick={() => onAgain!(g)} />)}
      </Rows>}
      {own.length > 0 && <Rows title="Deine Produkte" action={liked.length === 0 && edit}>
        {own.map((p: Product) => <Row key={p.id} name={p.name} sub={p.brand} kcal={p.kcal} image={p.image_url} icon={p.base_unit === 'ml' ? 'drink' : 'other'}
          onPick={() => onPick(itemFromProduct(p))} onRemove={editing ? () => setRemoving({ name: p.name, remove: () => deleteProduct(p.id) }) : undefined} />)}
      </Rows>}
      {state.error && <Notice onRetry={() => setAttempt((n) => n + 1)}>{state.error}</Notice>}
      {query.length >= 2 && !code && <>
        {state.foods.length > 0 && <Rows title="Lebensmittel" action={<small>je 100 g</small>}>
          {state.foods.map((f) => <Row key={f.code} name={f.name} kcal={f.kcal} icon={iconFor([{ source: 'bls', source_ref: f.code, unit: 'g' }])} onPick={() => onPick(itemFromFood(f))} />)}
        </Rows>}
        {state.busy && state.foods.length === 0 && <p className="empty" role="status">Suche läuft …</p>}
        {!state.busy && !state.error && state.done === query && state.foods.length === 0 && own.length === 0 && <p className="empty">Nichts gefunden.</p>}
        {brands?.query === query ? <Rows title="Marken" action={<small>je 100 g oder ml</small>}>
          {brands.list.map((p) => <Row key={p.barcode} name={p.name} sub={p.brand} kcal={p.kcal} image={p.image} icon={p.base_unit === 'ml' ? 'drink' : 'other'}
            onPick={() => onPick(itemFromProduct(productFromOff(p), true))} />)}
        </Rows> : query.length >= 3 && <button type="button" className="button quiet" disabled={extra.busy} onClick={byBrand}><ShoppingBasket size={20} />{extra.busy ? 'Suche läuft …' : 'Marken suchen'}</button>}
      </>}
      {extra.error && <p className="error" role="alert">{extra.error}</p>}
      <button type="button" className="button quiet" onClick={() => setCreating({ barcode: code, name: code ? '' : query })}><PencilLine size={20} />Selbst eintragen</button>
      {onAgain && !query && eaten.length + own.length + liked.length === 0 && recent.data && <div className="empty"><Picture name="plate" size={110} /><p>Hier steht bald, was du gern isst.</p></div>}
      {removing && <Confirm title="Löschen?" text={`„${removing.name}“ verschwindet aus dieser Liste. Dein Tagebuch bleibt.`} action="Löschen"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          const { remove } = removing
          setRemoving(null)
          remove().then(() => { changed(); toast('Gelöscht') }, (e) => toast(messageOf(e)))
        }} />}
    </div>
  )
}
