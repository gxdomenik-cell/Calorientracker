import { Refrigerator } from 'lucide-react'
import { useLayoutEffect, useEffect, useRef, useState } from 'react'
import { tierIndex, tierOf, type Win } from '../lib/monsters.ts'
import { CardBack, CardFace, Tilt } from './MonsterCard.tsx'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** Mitte des Kühlschrank-Symbols. Beim ersten Mal wächst es gerade erst ins Menü, deshalb gerechnet statt gemessen. */
const fridgePlace = () => {
  const dock = document.querySelector('.dock')?.getBoundingClientRect()
  return { x: window.innerWidth / 2 + 44, y: dock ? dock.top + dock.height / 2 : window.innerHeight + 80 }
}

/** Nach dem Eintragen: Die Karte dreht sich um und fliegt dann in den Kühlschrank. */
export function CardWin({ win, onLeave, onClose }: { win: Win; onLeave: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const flight = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const [turned, setTurned] = useState(true)
  const [leaving, setLeaving] = useState(false)
  const { sort, gained, before } = win.cards[index]
  const last = index === win.cards.length - 1
  const tier = tierOf(before + gained)
  const rise = tierIndex(before + gained) > tierIndex(before)

  useLayoutEffect(() => {
    const el = dialog.current
    el?.showModal()
    return () => el?.close()
  }, [])
  useEffect(() => {
    const timer = setTimeout(() => { setTurned(false); navigator.vibrate?.(rise ? [14, 50, 24, 50, 60] : [12, 60, 24]) }, calm() ? 0 : 650)
    return () => clearTimeout(timer)
  }, [index])

  const next = () => {
    if (!last) { setTurned(true); setIndex(index + 1); return }
    if (leaving) return
    setLeaving(true)
    onLeave()
    const el = flight.current
    if (!el || calm()) return onClose()
    const { left, top, width, height } = el.getBoundingClientRect()
    const to = fridgePlace()
    const [x, y] = [to.x - left - width / 2, to.y - top - height / 2]
    const move = el.animate([
      { transform: 'none', opacity: 1 },
      { transform: `translate(${x * 0.35}px, ${-34}px) scale(.8) rotate(-5deg)`, opacity: 1, offset: 0.35, easing: 'cubic-bezier(.5, 0, .9, .6)' },
      { transform: `translate(${x}px, ${y}px) scale(.1) rotate(8deg)`, opacity: 0.6 },
    ], { duration: 620, easing: 'ease-out', fill: 'forwards' })
    move.finished.then(onClose, onClose)
  }

  return (
    <dialog ref={dialog} className={`card-win ${tier.id}${leaving ? ' leaving' : ''}`} aria-labelledby="card-win" onCancel={(e) => { e.preventDefault(); next() }}>
      <div className="card-win-body" style={{ '--to': sort.to, '--from': sort.from } as React.CSSProperties}>
        <h2 id="card-win">{win.first ? 'Kühlschrank entdeckt' : rise ? `${tier.name}-Karte` : before === 0 ? 'Neue Sorte' : 'Noch eine Karte'}</h2>
        <div key={index} ref={flight} className="card-win-flight">
          <i className="rays" aria-hidden="true" />
          <Tilt turned={turned}><CardFace sort={sort} count={before + gained} /><CardBack /></Tilt>
          <span className="visually-hidden">Sammelkarte {sort.name}</span>
        </div>
        {win.first && <p>Für jedes Monster wartet hier eine Karte.</p>}
        <button type="button" className="button" disabled={turned || leaving} onClick={next}>{last ? <><Refrigerator size={21} />In den Kühlschrank</> : 'Nächste Karte'}</button>
      </div>
    </dialog>
  )
}
