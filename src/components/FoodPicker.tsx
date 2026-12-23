import { Camera, Check, ChevronRight, PencilLine, Plus, ScanBarcode, Search, ShoppingBasket, Trash2 } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { AppError, deleteFavorite, deleteProduct, loadFavorites, loadProducts, loadRecent, messageOf, type OffProduct, searchBrands, searchFoods } from '../lib/api.ts'
import { normalizeBarcode } from '../lib/barcode.ts'
import { groupImage } from '../lib/pictures.ts'
import { itemFromFood, itemFromProduct, itemsFromEntries, itemsFromFavorite, productFromOff } from '../lib/draft.ts'
import { int, NA } from '../lib/format.ts'
import { findByCode } from '../lib/lookup.ts'
import { EMPTY, groupEntries, iconFor, portion, total } from '../lib/nutrition.ts'
import type { Food, Icon, Item, Product } from '../lib/types.ts'
import { FoodPicture, Picture } from './Picture.tsx'
import { ProductForm } from './ProductForm.tsx'
import { Confirm, Notice, Segments } from './ui.tsx'

const flat = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** Etwas Bekanntes mit fertigen Mengen: ein Favorit oder schon einmal gegessen. */
export interface Ready { name: string; icon: Icon; items: Item[]; kcal: number; image?: string | null; favorite?: string }
interface Known {
  /** Adresse der Kamera für dieselbe Mahlzeit. */
  scan: string
  open: (r: Ready) => void
  /** Trägt sofort ein, ein zweiter Tipp nimmt es zurück. */
  toggle: (r: Ready) => void
  isAdded: (r: Ready) => boolean
  /** Gerade erst Eingetragenes, damit die Liste nicht springt. */
  hidden: string[]
}

function Row({ name, sub, kcal, image, icon, onPick, onRemove, quick }: {
  name: string; sub?: string | null; kcal: number | null; image?: string | null; icon?: Icon; onPick: () => void; onRemove?: () => void
  quick?: { added: boolean; toggle: () => void }
}) {
  return (
    <li className="food-row">
      <button type="button" onClick={onPick}>
        <i className="food-tile"><FoodPicture name={name} icon={icon} src={image} size={40} /></i>
        <strong>{name}{sub && <small>{sub}</small>}</strong>
        <span>{kcal === null ? NA : <>{int(kcal)}<small> kcal</small></>}</span>
      </button>
      {onRemove ? <button type="button" className="remove" aria-label={`${name} löschen`} onClick={onRemove}><Trash2 size={20} /></button>
        : quick ? <button type="button" className={`quick${quick.added ? ' done' : ''}`} aria-label={quick.added ? `${name} wieder entfernen` : `${name} eintragen`} onClick={quick.toggle}>{quick.added ? <Check size={20} strokeWidth={2.8} /> : <Plus size={20} strokeWidth={2.6} />}</button>
        : <ChevronRight size={20} className="more" aria-hidden="true" />}
    </li>
  )
}
const Rows = ({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) =>
  <section className="card">{title && <div className="list-head"><h2>{title}</h2>{action}</div>}<ul className="food-list">{children}</ul>{!title && action}</section>

type Tab = 'recent' | 'liked' | 'own'
const EMPTY_TEXTS: Record<Tab, [picture: string, text: string]> = {
  recent: ['plate', 'Hier steht bald, was du gern isst.'],
  liked: ['strawberry', 'Tippe beim Eintragen auf das Herz, dann steht es hier.'],
  own: ['milk', 'Gescannte und eigene Produkte stehen hier.'],
}

export function FoodPicker({ onPick, known, start = '' }: { onPick: (item: Item) => void; known?: Known; start?: string }) {
  const { changed, toast } = useApp()
  const [text, setText] = useState(start)
  const [state, setState] = useState<{ foods: Food[]; busy: boolean; error?: string; done: string }>({ foods: [], busy: false, done: '' })
  const [creating, setCreating] = useState<{ barcode: string | null; name: string } | null>(null)
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState<{ name: string; remove: () => Promise<unknown> } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [chosen, setChosen] = useState<Tab | null>(null)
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
  const liked: Ready[] = known ? (favorites.data ?? []).filter((f) => match(f.name)).map((f) => ({
    name: f.name, icon: f.items[0]?.icon ?? iconFor(f.items), items: itemsFromFavorite(f), favorite: f.id, kcal: total(f.items.map((i) => portion(i.per100.kcal, i.amount))).value,
  })) : []
  // Jede Mahlzeit nur einmal, die neueste zuerst
  const eaten: Ready[] = known ? groupEntries(recent.data ?? []).reverse()
    .filter((g, i, all) => match(g.name) && !known.hidden.includes(g.id) && all.findIndex((o) => o.name === g.name && !known.hidden.includes(o.id)) === i)
    .map((g) => ({ name: g.name, icon: g.icon, items: itemsFromEntries(g.entries), kcal: g.kcal, image: groupImage(g, products.data) })) : []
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

  const readyRow = (r: Ready) => <Row key={r.favorite ?? r.name} name={r.name} icon={r.icon} image={r.image} kcal={r.kcal} onPick={() => known!.open(r)}
    quick={{ added: known!.isAdded(r), toggle: () => known!.toggle(r) }}
    onRemove={editing && r.favorite ? () => setRemoving({ name: r.name, remove: () => deleteFavorite(r.favorite!) }) : undefined} />
  const ownRow = (p: Product) => <Row key={p.id} name={p.name} sub={p.brand} kcal={p.kcal} image={p.image_url} icon={p.base_unit === 'ml' ? 'drink' : 'other'}
    onPick={() => onPick(itemFromProduct(p))} onRemove={editing ? () => setRemoving({ name: p.name, remove: () => deleteProduct(p.id) }) : undefined} />
  const create = () => setCreating({ barcode: code, name: code ? '' : query })
  // Ohne eigene Wahl steht die erste Liste vorn, in der etwas ist
  const tab: Tab = chosen ?? (eaten.length ? 'recent' : liked.length ? 'liked' : own.length ? 'own' : 'recent')
  const loaded = { recent: recent.data, liked: favorites.data, own: products.data }[tab] !== undefined

  return (
    <div className="picker">
      <div className="search-box">
        <Search size={22} aria-hidden="true" />
        <input type="search" value={text} onChange={(e) => { setText(e.target.value); setEditing(false); extra.setError(null) }} placeholder="Name, Marke oder Strichcode" aria-label="Lebensmittel suchen"
          autoComplete="off" autoCorrect="off" enterKeyHint="search" autoFocus={!known} maxLength={80} />
      </div>
      {code && <button type="button" className="button" disabled={extra.busy} onClick={byCode}><ScanBarcode size={21} />Strichcode suchen</button>}
      {known && !query && <>
        <div className="tiles ways">
          <a className="card" href={known.scan}><i><Camera size={22} strokeWidth={2.2} /></i>Foto oder Strichcode</a>
          <button type="button" className="card" onClick={create}><i><PencilLine size={22} strokeWidth={2.2} /></i>Selbst eintragen</button>
        </div>
        <Segments label="Listen" value={tab} options={[['recent', 'Zuletzt'], ['liked', 'Favoriten'], ['own', 'Produkte']]} onChange={(t) => { setChosen(t); setEditing(false) }} />
        {(tab === 'recent' ? eaten : tab === 'liked' ? liked : own).length > 0
          ? <Rows action={tab !== 'recent' && edit}>{tab === 'recent' ? eaten.slice(0, 12).map(readyRow) : tab === 'liked' ? liked.map(readyRow) : own.map(ownRow)}</Rows>
          : loaded && <div className="empty"><Picture name={EMPTY_TEXTS[tab][0]} size={96} /><p>{EMPTY_TEXTS[tab][1]}</p></div>}
      </>}
      {known && query && <>
        {liked.length > 0 && <Rows title="Favoriten">{liked.map(readyRow)}</Rows>}
        {eaten.some((r) => !liked.some((f) => f.name === r.name)) && <Rows title="Zuletzt gegessen">{eaten.filter((r) => !liked.some((f) => f.name === r.name)).slice(0, 4).map(readyRow)}</Rows>}
      </>}
      {(!known || query) && own.length > 0 && <Rows title="Deine Produkte">{own.map(ownRow)}</Rows>}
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
      {(!known || query) && <button type="button" className="button quiet" onClick={create}><PencilLine size={20} />Selbst eintragen</button>}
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
