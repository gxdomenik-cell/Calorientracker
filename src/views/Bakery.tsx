import { Minus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useData } from '../app.tsx'
import { FoodPicture } from '../components/Picture.tsx'
import { Loading, Notice, PageHeader } from '../components/ui.tsx'
import { loadBakery } from '../lib/api.ts'
import { allPieces, itemFromPiece, type Piece, pieceKcal, SHOP_NAMES } from '../lib/bakery.ts'
import { dayTitle } from '../lib/dates.ts'
import { newDraft, setDraft } from '../lib/draft.ts'
import { int, NA } from '../lib/format.ts'
import { total } from '../lib/nutrition.ts'
import { go, type Target } from '../lib/router.ts'

const MAX = 99
/** Trennt dort, wo man es auch sprechen würde: Kürbiskern-brötchen. */
const soft = (name: string) => name.replace(/(?<=\p{L}{3})(blumen|brötchen|schnecke|croissant|muffin|stange|brezel)/gu, '\u00AD$1')

/** Wie an der Theke: antippen, was in die Tüte kommt, dann alles zusammen eintragen. */
export function Bakery({ target }: { target: Target }) {
  const foods = useData('bakery', loadBakery)
  const pieces = useMemo(() => allPieces(foods.data ?? []), [foods.data])
  const [shop, setShop] = useState<string | null>(null)
  const [bag, setBag] = useState<Record<string, number>>({})
  const change = (p: Piece, by: 1 | -1) => {
    setBag(({ [p.id]: count = 0, ...rest }) => (count + by > 0 ? { ...rest, [p.id]: Math.min(MAX, count + by) } : rest))
    navigator.vibrate?.(by > 0 ? 8 : 4)
  }
  const show = (s: string | null, { parentElement: rail, offsetLeft, offsetWidth }: HTMLElement) => {
    setShop(s)
    window.scrollTo(0, 0)
    rail!.scrollTo({ left: offsetLeft - (rail!.clientWidth - offsetWidth) / 2, behavior: 'smooth' })
  }
  const shown = pieces.filter((p) => (p.shop ?? null) === shop)
  const groups = [...new Set(shown.map((p) => p.group))]
  const chosen = pieces.filter((p) => bag[p.id])
  const count = chosen.reduce((n, p) => n + bag[p.id], 0)
  const kcal = total(chosen.map((p) => { const one = pieceKcal(p); return one === null ? null : one * bag[p.id] }))

  return (
    <main className={`page sub bakery${count ? ' has-bar' : ''}`}>
      <PageHeader title="Bäcker" fallback="/suche">{target.day && <span className="pill">{dayTitle(target.day)}</span>}</PageHeader>
      <div className="shops" role="group" aria-label="Wo gekauft?">
        {[null, ...SHOP_NAMES].map((s) => (
          <button key={s} type="button" aria-pressed={s === shop} onClick={(e) => show(s, e.currentTarget)}>{s ?? 'Bäcker'}</button>
        ))}
      </div>
      {foods.error && <Notice onRetry={foods.retry}>{foods.error}</Notice>}
      {shop === null && !foods.data && !foods.error && <Loading text="Lädt …" />}
      {groups.map((group) => (
        <section key={`${shop}${group}`} aria-label={group}>
          <div className="list-head"><h2>{group}</h2>{shown.some((p) => p.group === group && p.average) && <small>Übliche Werte</small>}</div>
          <div className="bakes">
            {shown.filter((p) => p.group === group).map((p) => {
              const one = pieceKcal(p)
              return (
                <div key={p.id} className={`bake${bag[p.id] ? ' in' : ''}`}>
                  <button type="button" onClick={() => change(p, 1)} aria-label={`${p.name}${bag[p.id] ? `, ${bag[p.id]} mal` : ''} dazulegen`}>
                    <FoodPicture name={p.name} size={76} />
                    <strong>{soft(p.name)}</strong>
                    <small>{one === null ? NA : `${int(one)} kcal`}</small>
                  </button>
                  {bag[p.id] > 0 && <><b key={bag[p.id]} aria-hidden="true">{bag[p.id]}</b>
                    <button type="button" className="less" aria-label={`${p.name}: einmal weniger`} onClick={() => change(p, -1)}><Minus size={18} strokeWidth={2.8} /></button></>}
                </div>
              )
            })}
          </div>
        </section>
      ))}
      {count > 0 && <div className="action-bar">
        <button type="button" className="button bag" onClick={() => { setDraft(newDraft(target, chosen.map((p) => itemFromPiece(p, bag[p.id])))); go('/mahlzeit') }}>
          <span className="in-bag" aria-hidden="true">{chosen.slice(-3).map((p) => <FoodPicture key={p.id} name={p.name} size={34} />)}</span>
          Eintragen<small>{count}{'\u00a0'}Stück · {kcal.known ? `${int(kcal.value)} kcal` : NA}</small>
        </button>
      </div>}
    </main>
  )
}
