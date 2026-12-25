import { Minus, Repeat2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { dayTitle } from '../lib/dates.ts'
import { newDraft, setDraft } from '../lib/draft.ts'
import { int, NA } from '../lib/format.ts'
import { total } from '../lib/nutrition.ts'
import { amountText, itemFromPiece, type Piece, pieceKcal } from '../lib/pieces.ts'
import { go, type Target } from '../lib/router.ts'
import { FoodPicture } from './Picture.tsx'
import { Loading, Notice, PageHeader } from './ui.tsx'

const MAX = 99
/** Trennt dort, wo man es auch sprechen würde: Kürbiskern-brötchen. */
const soft = (name: string) => name.replace(/(?<=\p{L}{3})(blumen|brötchen|schnecke|croissant|muffin|stange|brezel|döner|burger|käse|rollen|stäbchen|saft)/gu, '\u00AD$1')

export interface Chosen { piece: Piece; count: number; amount: number }
export interface Tab { id: string; label: string; pieces: Piece[]; note?: ReactNode }

/** Wie an der Theke: antippen, was dazukommt, dann alles zusammen eintragen. */
export function Counter({ title, target, tabs, data, top, start }: {
  title: string; target: Target; tabs: Tab[]; data: { ready: boolean; error?: string; retry: () => void }; top?: (chosen: Chosen[]) => ReactNode; start?: string
}) {
  const [open, setOpen] = useState(start ?? tabs[0].id)
  const [bag, setBag] = useState<Record<string, number>>({})
  /** Welche Größe gerade auf der Karte steht. */
  const [sizes, setSizes] = useState<Record<string, number>>({})
  const tab = tabs.find((t) => t.id === open) ?? tabs[0]
  const sizeOf = (p: Piece) => p.sizes?.[sizes[p.id] ?? 0]
  const amountOf = (p: Piece) => sizeOf(p)?.amount ?? p.amount
  const change = (p: Piece, by: 1 | -1) => {
    setBag(({ [p.id]: count = 0, ...rest }) => (count + by > 0 ? { ...rest, [p.id]: Math.min(MAX, count + by) } : rest))
    navigator.vibrate?.(by > 0 ? 8 : 4)
  }
  const show = (id: string, { parentElement: rail, offsetLeft, offsetWidth }: HTMLElement) => {
    setOpen(id)
    rail!.scrollTo({ left: offsetLeft - (rail!.clientWidth - offsetWidth) / 2, behavior: 'smooth' })
    // Die Reiter bleiben oben kleben, die Liste fängt wieder vorn an
    const list = rail!.parentElement!.offsetTop
    if (window.scrollY > list) window.scrollTo(0, list)
  }
  const groups = [...new Set(tab.pieces.map((p) => p.group))]
  // In der Reihenfolge des Antippens, damit unten immer das Letzte liegt
  const all = tabs.flatMap((t) => t.pieces)
  const chosen = Object.entries(bag).flatMap(([id, count]): Chosen[] => { const piece = all.find((p) => p.id === id); return piece ? [{ piece, count, amount: amountOf(piece) }] : [] })
  const count = chosen.reduce((n, c) => n + c.count, 0)
  const kcal = total(chosen.map((c) => { const one = pieceKcal(c.piece, c.amount); return one === null ? null : one * c.count }))

  return (
    <main className={`page sub counter${count ? ' has-bar' : ''}`}>
      <PageHeader title={title} fallback="/heute">{target.day && <span className="pill">{dayTitle(target.day)}</span>}</PageHeader>
      {top?.(chosen)}
      <div className="shelf-list">
        {tabs.length > 1 && <div className="shops" role="group" aria-label="Auswahl">
          {tabs.map((t) => <button key={t.id} type="button" aria-pressed={t === tab} onClick={(e) => show(t.id, e.currentTarget)}>{t.label}</button>)}
        </div>}
        {data.error && <Notice onRetry={data.retry}>{data.error}</Notice>}
        {tab.pieces.length === 0 && !data.ready && !data.error && <Loading text="Lädt …" />}
        {tab.note}
        {groups.map((group) => (
          <section key={`${tab.id}${group}`} aria-label={group}>
            {group !== tab.label && <div className="list-head"><h2>{group}</h2>{tab.pieces.some((p) => p.group === group && p.average) && <small>Übliche Werte</small>}</div>}
            <div className="bakes">
              {tab.pieces.filter((p) => p.group === group).map((p) => {
                const size = sizeOf(p), one = pieceKcal(p, amountOf(p)), n = bag[p.id] ?? 0
                const largest = p.sizes ? Math.max(...p.sizes.map((s) => s.amount)) : 0
                const text = size && (size.label ?? amountText(size.amount, p.unit))
                return (
                  <div key={p.id} className={`bake${n ? ' in' : ''}`}>
                    <button type="button" onClick={() => change(p, 1)} aria-label={`${p.name}${text ? `, ${text}` : ''}${n ? `, ${n} mal` : ''} dazulegen`}>
                      <span className="grows" style={size && { transform: `scale(${0.8 + 0.2 * Math.sqrt(size.amount / largest)})` }}><FoodPicture name={p.name} icon={p.unit === 'ml' ? 'drink' : 'fastfood'} size={76} /></span>
                      <strong>{soft(p.name)}</strong>
                      <small>{one === null ? NA : `${int(one)} kcal`}</small>
                    </button>
                    {p.sizes && (p.sizes.length > 1 ? <button type="button" className="size" aria-label={`${p.name}: Größe ${text}, ändern`} onClick={() => { setSizes((s) => ({ ...s, [p.id]: ((s[p.id] ?? 0) + 1) % p.sizes!.length })); navigator.vibrate?.(4) }}>{text}<Repeat2 size={15} strokeWidth={2.6} aria-hidden="true" /></button>
                      : <span className="size">{text}</span>)}
                    {n > 0 && <><b key={n} aria-hidden="true">{n}</b>
                      <button type="button" className="less" aria-label={`${p.name}: einmal weniger`} onClick={() => change(p, -1)}><Minus size={18} strokeWidth={2.8} /></button></>}
                  </div>
                )
              })}
            </div>
          </section>
        ))}
      </div>
      {count > 0 && <div className="action-bar">
        <button type="button" className="button bag" onClick={() => { setDraft(newDraft(target, chosen.map((c) => itemFromPiece(c.piece, c.count, c.amount)))); go('/mahlzeit') }}>
          <span className="in-bag" aria-hidden="true">{chosen.slice(-3).map((c) => <FoodPicture key={c.piece.id} name={c.piece.name} icon={c.piece.unit === 'ml' ? 'drink' : 'fastfood'} size={34} />)}</span>
          Eintragen<small>{count}{'\u00a0'}Stück · {kcal.known ? `${int(kcal.value)} kcal` : NA}</small>
        </button>
      </div>}
    </main>
  )
}
