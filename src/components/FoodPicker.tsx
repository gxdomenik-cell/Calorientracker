import { Camera, Check, ChevronDown, ChevronRight, Mic, PencilLine, Plus, ScanBarcode, Search, ShoppingBasket, Trash2 } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { AppError, deleteFavorite, deleteProduct, loadBakery, loadDrinks, loadFavorites, loadProducts, loadRecent, loadSnacks, messageOf, type OffProduct, searchBrands, searchCatalog, searchFoods } from '../lib/api.ts'
import { allPieces, BAKED } from '../lib/bakery.ts'
import { normalizeBarcode } from '../lib/barcode.ts'
import { groupImage } from '../lib/pictures.ts'
import { itemFromFood, itemFromProduct, itemsFromEntries, itemsFromFavorite, productFromOff } from '../lib/draft.ts'
import { allDrinks } from '../lib/drinks.ts'
import { arrange } from '../lib/find.ts'
import { dec, int, NA } from '../lib/format.ts'
import { findByCode } from '../lib/lookup.ts'
import { perPortion } from '../lib/dishes.ts'
import { EMPTY, groupEntries, iconFor, portion, total, whole } from '../lib/nutrition.ts'
import { openIfBlocked } from '../lib/phone.ts'
import { amountText, findPieces, itemFromPiece, pieceKcal } from '../lib/pieces.ts'
import { go, type Target, targetQuery } from '../lib/router.ts'
import { allSnacks } from '../lib/snacks.ts'
import type { Food, Icon, Item, Product } from '../lib/types.ts'
import { dishLink, useDishes } from './Dishes.tsx'
import { FoodPicture, Picture } from './Picture.tsx'
import { ProductForm } from './ProductForm.tsx'
import { Confirm, Notice, Segments } from './ui.tsx'

const flat = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** Etwas Bekanntes mit fertigen Mengen: ein Favorit oder schon einmal gegessen. */
export interface Ready { name: string; icon: Icon; items: Item[]; kcal: number; image?: string | null; favorite?: string }
interface Known {
  /** Tag und Mahlzeit, für die gerade eingetragen wird. */
  place: Target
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
        <i className="food-tile"><FoodPicture name={`${name} ${sub ?? ''}`} icon={icon} src={image} size={40} /></i>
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

const FEW = 6
/** Zeigt erst die besten Treffer, der Rest kommt auf Wunsch. */
function Results<T>({ title, note, list, row }: { title: string; note: string; list: T[]; row: (entry: T) => ReactNode }) {
  const [all, setAll] = useState(false)
  if (list.length === 0) return null
  // Zwei Zeilen mehr sind kürzer als ein Knopf
  const cut = !all && list.length > FEW + 2
  return (
    <section className="card">
      <div className="list-head"><h2>{title}</h2><small>{note}</small></div>
      <ul className="food-list">{(cut ? list.slice(0, FEW) : list).map(row)}</ul>
      {cut && <button type="button" className="more-rows" onClick={() => setAll(true)}>{list.length - FEW} weitere<ChevronDown size={18} aria-hidden="true" /></button>}
    </section>
  )
}

type Tab = 'recent' | 'liked' | 'own'
const EMPTY_TEXTS: Record<Tab, [picture: string, text: string]> = {
  recent: ['plate', 'Hier steht bald, was du gern isst.'],
  liked: ['strawberry', 'Tippe beim Eintragen auf das Herz, dann steht es hier.'],
  own: ['milk', 'Gescannte und eigene Produkte stehen hier.'],
}

/** Was es zum Antippen gibt. [Seite, Bild, Name] */
const COUNTERS = [['baecker', 'broetchen', 'Bäcker'], ['imbiss', 'doner', 'Imbiss'], ['getraenke', 'cola', 'Getränke'], ['baukasten', 'cheeseburger', 'Baukasten'], ['rezepte', 'pan', 'Rezepte']] as const

const NOTHING = { foods: [], products: [], busy: false, done: '' }

export function FoodPicker({ onPick, known, start = '' }: { onPick: (item: Item) => void; known?: Known; start?: string }) {
  const { changed, toast } = useApp()
  const [text, setText] = useState(start)
  const [state, setState] = useState<{ foods: Food[]; products: OffProduct[]; busy: boolean; error?: string; done: string }>(NOTHING)
  const [creating, setCreating] = useState<{ barcode: string | null; name: string } | null>(null)
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState<{ name: string; remove: () => Promise<unknown> } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [chosen, setChosen] = useState<Tab | null>(null)
  const [brands, setBrands] = useState<{ query: string; list: OffProduct[] } | null>(null)
  const extra = useAction()
  const saved = useData('products', loadProducts)
  const favorites = useData('favorites', loadFavorites)
  const recent = useData('recent', loadRecent)
  const { dishes } = useDishes()
  const baker = useData('bakery', loadBakery)
  const imbiss = useData('snacks', loadSnacks)
  const bar = useData('drinks', loadDrinks)
  /** Backwaren, Imbiss und Getränke, in denen die Suche auch nachsieht. */
  const shelves = useMemo(() => [
    { title: 'Vom Bäcker', all: allPieces(baker.data ?? []), typical: BAKED }, { title: 'Vom Imbiss', all: allSnacks(imbiss.data ?? []) }, { title: 'Getränke', all: allDrinks(bar.data ?? []) },
  ], [baker.data, imbiss.data, bar.data])
  const query = text.trim()
  const code = normalizeBarcode(query)

  useEffect(() => {
    if (query.length < 2) {
      setState(NOTHING)
      return
    }
    const abort = new AbortController()
    setState((s) => ({ ...s, busy: true, error: undefined }))
    const timer = setTimeout(() => {
      Promise.allSettled([searchFoods(query, abort.signal), searchCatalog(query, abort.signal)]).then(([foods, products]) => {
        if (abort.signal.aborted) return
        const failed = [foods, products].find((r) => r.status === 'rejected')
        // Klappt nur eine der beiden Listen, zeigt die App wenigstens die
        setState({ foods: foods.status === 'fulfilled' ? foods.value : [], products: products.status === 'fulfilled' ? products.value : [],
          busy: false, error: failed && messageOf(failed.reason), done: query })
      })
    }, 300)
    return () => { clearTimeout(timer); abort.abort() }
  }, [query, attempt])

  if (creating) {
    return <ProductForm action="Übernehmen" onSubmit={(p) => onPick(itemFromProduct(p, true))}
      initial={{ ...EMPTY, barcode: creating.barcode, name: creating.name, brand: null, base_unit: 'g', serving: null, source: 'manual' }} />
  }
  const match = (s: string) => flat(s).includes(flat(query))
  const own = (saved.data ?? []).filter((p) => match(`${p.name}${p.brand ?? ''}`)).slice(0, query ? 10 : 30)
  const liked: Ready[] = known ? (favorites.data ?? []).filter((f) => match(f.name)).map((f) => ({
    name: f.name, icon: f.items[0]?.icon ?? iconFor(f.items), items: itemsFromFavorite(f), favorite: f.id, kcal: total(f.items.map((i) => portion(i.per100.kcal, whole(i)))).value,
  })) : []
  // Jede Mahlzeit nur einmal, die neueste zuerst
  const eaten: Ready[] = known ? groupEntries(recent.data ?? []).reverse()
    .filter((g, i, all) => match(g.name) && !known.hidden.includes(g.id) && all.findIndex((o) => o.name === g.name && !known.hidden.includes(o.id)) === i)
    .map((g) => ({ name: g.name, icon: g.icon, items: itemsFromEntries(g.entries), kcal: g.kcal, image: groupImage(g, saved.data) })) : []
  const edit = <button type="button" className="link" onClick={() => setEditing(!editing)}>{editing ? 'Fertig' : 'Bearbeiten'}</button>
  const byCode = () => extra.run(async () => {
    const found = await findByCode(code!)
    if ('item' in found) return onPick(found.item)
    setCreating({ barcode: found.code, name: found.product?.name ?? '' })
    toast(found.product ? 'Hier fehlen Werte' : 'Noch nicht bekannt')
  })
  const byBrand = () => extra.run(async () => {
    const list = (await searchBrands(query)).filter((p) => !state.products.some((o) => o.barcode === p.barcode))
    if (list.length === 0) throw new AppError('empty', state.products.length ? 'Mehr Marken gibt es dazu nicht.' : 'Keine Marke gefunden.')
    setBrands({ query, list })
  })

  // Bei 20 mal 500 ml soll man vor dem Tipp auf Plus sehen, wie viel es wird
  const timesOf = ([item, more]: Item[]) => (!more && item && (item.pieces ?? 1) > 1 ? `${item.pieces} × ${dec(item.amount)} ${item.unit}` : null)
  const readyRow = (r: Ready) => <Row key={r.favorite ?? r.name} name={r.name} sub={timesOf(r.items)} icon={r.icon} image={r.image} kcal={r.kcal} onPick={() => known!.open(r)}
    quick={{ added: known!.isAdded(r), toggle: () => known!.toggle(r) }}
    onRemove={editing && r.favorite ? () => setRemoving({ name: r.name, remove: () => deleteFavorite(r.favorite!) }) : undefined} />
  const ownRow = (p: Product) => <Row key={p.id} name={p.name} sub={p.brand} kcal={p.kcal} image={p.image_url} icon={p.base_unit === 'ml' ? 'drink' : 'other'}
    onPick={() => onPick(itemFromProduct(p))} onRemove={editing ? () => setRemoving({ name: p.name, remove: () => deleteProduct(p.id) }) : undefined} />
  const shelf = shelves.map(({ title, all, typical }) => ({ title, ...findPieces(code ? '' : query, all, typical) })).filter((s) => s.list.length > 0)
  const products = [...state.products, ...(brands?.query === query ? brands.list : [])]
    .filter((p) => !own.some((o) => o.barcode === p.barcode) && !shelf.some((s) => s.list.some((b) => b.source === 'product' && b.ref === p.barcode)))
  const found = arrange(query, state.foods, products)
  const productRow = (p: OffProduct) => <Row key={p.barcode} name={p.name} sub={p.brand} kcal={p.kcal} image={p.image} icon={p.base_unit === 'ml' ? 'drink' : 'other'}
    onPick={() => onPick(itemFromProduct(productFromOff(p), true))} />
  const lists = [
    <Results key={`l${state.done}`} title="Lebensmittel" note="je 100 g" list={found.foods}
      row={(f) => <Row key={f.code} name={f.name} kcal={f.kcal} icon={iconFor([{ source: 'bls', source_ref: f.code, unit: 'g' }])} onPick={() => onPick(itemFromFood(f))} />} />,
    <Results key={`m${state.done}`} title="Marken" note="je 100 g oder ml" list={products} row={productRow} />,
  ]
  const shelfRows = (sure: boolean) => shelf.filter((s) => s.sure === sure).map(({ title, list }) => <Results key={`${title}${query}`} title={title} note="je Portion" list={list}
    row={(p) => <Row key={p.id} name={p.name} sub={`${p.shop ? `${p.shop}${p.group === 'Backecke' ? ' Backecke' : ''} · ` : ''}${amountText(p.amount, p.unit)}`} icon={p.unit === 'ml' ? 'drink' : 'fastfood'} kcal={pieceKcal(p)} onPick={() => onPick(itemFromPiece(p))} />} />)
  const sure = shelf.some((s) => s.sure)
  const cookable = known && query.length >= 2 ? dishes.filter((d) => match(d.name)) : []
  const dishRow = (own: boolean) => <Results key={`r${own}${query}`} title={own ? 'Deine Rezepte' : 'Rezeptideen'} note="je Portion" list={cookable.filter((d) => d.own === own)}
    row={(d) => <Row key={d.id} name={d.name} icon={d.icon} kcal={perPortion(d).kcal.value} onPick={() => go(dishLink(d, known!.place).slice(1))} />} />
  const create = () => setCreating({ barcode: code, name: code ? '' : query })
  // Ohne eigene Wahl steht die erste Liste vorn, in der etwas ist
  const tab: Tab = chosen ?? (eaten.length ? 'recent' : liked.length ? 'liked' : own.length ? 'own' : 'recent')
  const loaded = { recent: recent.data, liked: favorites.data, own: saved.data }[tab] !== undefined

  return (
    <div className="picker">
      <div className="search-box">
        <Search size={22} aria-hidden="true" />
        <input type="search" value={text} onChange={(e) => { setText(e.target.value); setEditing(false); extra.setError(null) }} placeholder="Name, Marke oder Barcode" aria-label="Lebensmittel suchen"
          autoComplete="off" autoCorrect="off" enterKeyHint="search" autoFocus={!known} maxLength={80} />
      </div>
      {code && <button type="button" className="button" disabled={extra.busy} onClick={byCode}><ScanBarcode size={21} />Barcode suchen</button>}
      {known && !query && <>
        <div className="tiles ways">
          <a className="card" href={`#/scan${targetQuery(known.place)}`} onClick={openIfBlocked}><i><Camera size={22} strokeWidth={2.2} /></i>Foto oder Barcode</a>
          <a className="card" href={`#/text${targetQuery(known.place, { art: 'sprechen' })}`}><i><Mic size={22} strokeWidth={2.2} /></i>Einsprechen</a>
        </div>
        <div className="counters">
          {COUNTERS.map(([path, pic, label]) => <a key={path} className="card" href={`#/${path}${targetQuery(known.place)}`}><Picture name={pic} size={54} />{label}</a>)}
          <button type="button" className="card" onClick={create}><Picture name="memo" size={54} />Selbst eintragen</button>
        </div>
        <Segments label="Listen" value={tab} options={[['recent', 'Zuletzt'], ['liked', 'Favoriten'], ['own', 'Produkte']]} onChange={(t) => { setChosen(t); setEditing(false) }} />
        {(tab === 'recent' ? eaten : tab === 'liked' ? liked : own).length > 0
          ? <Rows action={tab !== 'recent' && edit}>{tab === 'recent' ? eaten.slice(0, 12).map(readyRow) : tab === 'liked' ? liked.map(readyRow) : own.map(ownRow)}</Rows>
          : loaded && <div className="empty"><Picture name={EMPTY_TEXTS[tab][0]} size={96} /><p>{EMPTY_TEXTS[tab][1]}</p></div>}
      </>}
      {known && query && <>
        {dishRow(true)}
        {liked.length > 0 && <Rows title="Favoriten">{liked.map(readyRow)}</Rows>}
        {eaten.some((r) => !liked.some((f) => f.name === r.name)) && <Rows title="Zuletzt gegessen">{eaten.filter((r) => !liked.some((f) => f.name === r.name)).slice(0, 4).map(readyRow)}</Rows>}
      </>}
      {(!known || query) && own.length > 0 && <Rows title="Deine Produkte">{own.map(ownRow)}</Rows>}
      {state.error && <Notice onRetry={() => setAttempt((n) => n + 1)}>{state.error}</Notice>}
      {query.length >= 2 && !code && <>
        {shelfRows(true)}
        {found.brandsFirst ? lists.reverse() : lists}
        {!state.busy && shelfRows(false)}
        {state.busy && state.foods.length + products.length + (sure ? 1 : 0) === 0 && <p className="empty" role="status">Suche läuft …</p>}
        {!state.busy && !state.error && state.done === query && state.foods.length + products.length + own.length + cookable.length + shelf.length === 0 && <p className="empty">Nichts gefunden.</p>}
        {!state.busy && dishRow(false)}
        {query.length >= 3 && !state.busy && brands?.query !== query && <button type="button" className="button quiet" disabled={extra.busy} onClick={byBrand}><ShoppingBasket size={20} />{extra.busy ? 'Suche läuft …' : products.length ? 'Weitere Marken suchen' : 'Marken suchen'}</button>}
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
