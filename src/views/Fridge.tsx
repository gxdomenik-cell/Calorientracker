import { RotateCw, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useData } from '../app.tsx'
import { CardBack, CardFace, Tilt } from '../components/MonsterCard.tsx'
import { Picture } from '../components/Picture.tsx'
import { Loading, Panda } from '../components/ui.tsx'
import { loadSips } from '../lib/api.ts'
import { type Card, collect, tierIndex, tierOf } from '../lib/monsters.ts'
import { go } from '../lib/router.ts'

const PER_SHELF = 3

/** Eine Karte in groß: kippen mit dem Finger, umdrehen per Tipp. */
export function CardView({ card, onClose }: { card: Card; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [turned, setTurned] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    el?.showModal()
    return () => el?.close()
  }, [])
  const turn = () => { setTurned((t) => !t); navigator.vibrate?.(8) }
  return (
    <dialog ref={ref} className="card-view" aria-label={card.sort.name} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <button type="button" className="glass-button dark" aria-label="Schließen" onClick={onClose}><X size={24} /></button>
      <button type="button" className="card-turn" aria-label={`${card.sort.name}, Karte umdrehen`} onClick={turn}><Tilt turned={turned}><CardFace sort={card.sort} count={card.count} /><CardBack card={card} /></Tilt></button>
      <button type="button" className="button quiet compact" onClick={turn}><RotateCw size={19} />Umdrehen</button>
    </dialog>
  )
}

/** Der Kühlschrank mit allen gesammelten Karten. Wer noch kein Monster eingetragen hat, kommt hier nicht hin. */
export function Fridge() {
  const { data } = useData('sips', loadSips)
  const cards = useMemo(() => collect(data ?? []), [data])
  const [open, setOpen] = useState<string | null>(null)
  const empty = data !== undefined && cards.length === 0
  useEffect(() => { if (empty) go('/heute', true) }, [empty])
  if (!cards.length) return <main className="page sub"><Loading text="Lädt …" /></main>

  const shelves = Array.from({ length: Math.max(3, Math.ceil(cards.length / PER_SHELF)) }, (_, i) => cards.slice(i * PER_SHELF, (i + 1) * PER_SHELF))
  const total = cards.reduce((sum, c) => sum + c.count, 0)
  const shown = cards.find((c) => c.sort.id === open)
  return (
    <main className="page plain-page fridge">
      <header className="title-row"><h1>Kühlschrank</h1><span className="pill">{total} {total === 1 ? 'Karte' : 'Karten'}</span></header>
      <div className="cabinet">
        <i className="fridge-light" aria-hidden="true" />
        {shelves.map((row, i) => (
          <ul key={i} className="shelf">
            {row.map((card) => (
              <li key={card.sort.id}><button type="button" className={card.count > 1 ? 'many' : undefined} aria-label={`${card.sort.name}, ${card.count} ${card.count === 1 ? 'Karte' : 'Karten'}${tierIndex(card.count) ? `, ${tierOf(card.count).name}` : ''}`} onClick={() => setOpen(card.sort.id)}><CardFace sort={card.sort} count={card.count} /></button></li>
            ))}
            {row.length === 0 && i === shelves.length - 1 && <li className="guest" aria-hidden="true"><Panda /></li>}
          </ul>
        ))}
        <div className="fridge-door" aria-hidden="true"><i /><Panda /><Picture name="strawberry" size={34} /><Picture name="lemon" size={34} /></div>
      </div>
      {shown && <CardView card={shown} onClose={() => setOpen(null)} />}
    </main>
  )
}
