import { Camera, ChartNoAxesColumn, House, PencilLine, Refrigerator, ScanBarcode, ScanSearch, TableProperties, UserRound, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ballOf, column, newDrops, step } from '../lib/liquid.ts'

const TABS = [
  { path: '/heute', label: 'Heute', Icon: House },
  { path: '/verlauf', label: 'Verlauf', Icon: ChartNoAxesColumn },
  { path: '/profil', label: 'Profil', Icon: UserRound },
]

/** Erscheint erst mit dem ersten Monster im Tagebuch. */
const FRIDGE = { path: '/kuehlschrank', label: 'Kühlschrank', Icon: Refrigerator }

export type Way = 'scan' | 'barcode' | 'tabelle' | 'text'
/** Von unten nach oben: was am häufigsten gebraucht wird, liegt am Daumen. */
const WAYS = [
  { way: 'scan', label: 'KI-Scan', Icon: ScanSearch },
  { way: 'barcode', label: 'Barcode', Icon: ScanBarcode },
  { way: 'tabelle', label: 'Nährwerttabelle', Icon: TableProperties },
  { way: 'text', label: 'Text', Icon: PencilLine },
] as const satisfies readonly { way: Way; label: string; Icon: unknown }[]

const HOLD = 280
const wayAt = (e: React.PointerEvent) => WAYS.findIndex(({ way }) => way === document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-way]')?.dataset.way)

/** Kamera-Knopf: Tippen öffnet die Kamera, Halten lässt vier Tropfen aufsteigen. Hochziehen und Loslassen wählt gleich aus. */
function Snap({ onWay, hint, onHint }: { onWay: (way: Way) => void; hint: boolean; onHint: (used: boolean) => void }) {
  const [open, setOpen] = useState(false)
  /** Bleibt an, bis der letzte Tropfen wieder im Knopf ist. */
  const [alive, setAlive] = useState(false)
  const [hot, setHot] = useState(-1)
  const drops = useRef(newDrops(WAYS.length))
  const liquid = useRef<SVGPathElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const held = useRef(false)

  const show = () => {
    if (open) return
    navigator.vibrate?.(14)
    setAlive(true)
    setOpen(true)
    onHint(true)
  }
  const close = () => { setOpen(false); setHot(-1) }
  /** Schließt mit, sonst stünden die Tropfen noch offen, wenn jemand sofort wieder zurückgeht. */
  const go = (way: Way) => { close(); onWay(way) }

  useLayoutEffect(() => {
    if (!alive) return
    let frame = 0
    let last = 0
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const draw = (now: number) => {
      const seconds = last ? Math.min(0.032, Math.max(0, now - last) / 1000) : 1 / 60
      last = now
      if (calm) drops.current.forEach((d, i) => { d.p = open ? 1 : 0; d.v = 0; d.hot = hot === i ? 1 : 0 })
      const still = step(drops.current, open, hot, seconds)
      liquid.current?.setAttribute('d', column(drops.current))
      drops.current.forEach((d, i) => {
        const el = list.current?.children[i] as HTMLElement | undefined
        if (!el) return
        const { y, r } = ballOf(d, i)
        // Erst oben wählbar, sonst träfe ein kurzes Halten den Tropfen, der noch im Knopf steckt
        el.style.pointerEvents = d.p > 0.7 ? '' : 'none'
        el.style.transform = `translateY(${-y.toFixed(2)}px)`
        el.style.setProperty('--size', (r / 30).toFixed(3))
        el.style.setProperty('--seen', String(Math.min(1, Math.max(0, (d.p - 0.45) / 0.4))))
      })
      if (!still) frame = requestAnimationFrame(draw)
      else if (!open) setAlive(false)
    }
    draw(performance.now())
    return () => cancelAnimationFrame(frame)
  }, [alive, open, hot])

  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open])
  useEffect(() => () => clearTimeout(timer.current), [])

  return <>
    {alive && <div className={`veil${open ? '' : ' leaving'}`} onPointerDown={close} aria-hidden="true" />}
    <div className={`snap-place${alive ? ' alive' : ''}`}>
      {hint && !alive && <span className="hold-hint" aria-hidden="true" onAnimationEnd={(e) => { if (e.animationName === 'fade') onHint(false) }}>Gedrückt halten</span>}
      {alive && <svg className="liquid" viewBox="0 0 1 1" aria-hidden="true"><path ref={liquid} /></svg>}
      <button type="button" className="snap" aria-label={open ? 'Auswahl schließen' : 'Essen hinzufügen'} aria-expanded={open} aria-description="Gedrückt halten für Barcode, Nährwerttabelle und Text"
        onPointerDown={(e) => {
          held.current = false
          // Der Finger bleibt beim Knopf angemeldet, auch wenn er nach oben gleitet
          e.currentTarget.setPointerCapture(e.pointerId)
          if (e.button !== 0 || open) return
          timer.current = setTimeout(() => { held.current = true; show() }, HOLD)
        }}
        onPointerMove={(e) => { if (held.current && open) setHot(wayAt(e)) }}
        onPointerUp={(e) => {
          clearTimeout(timer.current)
          const pick = held.current ? wayAt(e) : -1
          setHot(-1)
          if (pick >= 0) go(WAYS[pick].way)
        }}
        onPointerCancel={() => { clearTimeout(timer.current); setHot(-1) }}
        onContextMenu={(e) => { e.preventDefault(); clearTimeout(timer.current); held.current = true; show() }}
        onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); show() } }}
        onClick={(e) => {
          // Nach dem Halten kommt manchmal noch ein Klick, der gilt nicht. Tastatur und Vorlesehilfen haben detail 0.
          if (held.current && e.detail !== 0) { held.current = false; return }
          if (open) close()
          else onWay('scan')
        }}>{open ? <X size={28} strokeWidth={2.4} /> : <Camera size={27} strokeWidth={2.2} />}</button>
      {alive && <div ref={list} className="drops" role="group" aria-label="Wie möchtest du eintragen?">
        {WAYS.map(({ way, label, Icon }, i) => (
          <button key={way} type="button" data-way={way} className={hot === i ? 'hot' : undefined} disabled={!open} onClick={() => go(way)}>
            <span>{label}</span><i><Icon size={27} strokeWidth={2.1} /></i>
          </button>
        ))}
      </div>}
    </div>
  </>
}

/** fridge: 'new' lässt das Symbol sichtbar ins Menü wachsen, 'full' nickt kurz, weil eine Karte hineingeflogen ist. */
export function BottomNav({ path, fridge, onWay, hint, onHint }: { path: string; fridge: false | 'there' | 'new' | 'full'; onWay: (way: Way) => void; hint: boolean; onHint: (used: boolean) => void }) {
  const tabs = fridge ? [...TABS, FRIDGE] : TABS
  return (
    <div className="dock">
      <nav className="tabs glass" aria-label="Hauptmenü" style={{ '--index': tabs.findIndex((t) => t.path === path) } as React.CSSProperties}>
        <span className="tab-mark" aria-hidden="true" />
        {tabs.map(({ path: to, label, Icon }) => (
          <a key={to} href={`#${to}`} aria-label={label} aria-current={path === to ? 'page' : undefined} className={to === FRIDGE.path && fridge !== 'there' ? `fridge-tab ${fridge}` : undefined}><Icon size={24} strokeWidth={2.2} /></a>
        ))}
      </nav>
      <Snap key={path} onWay={onWay} hint={hint} onHint={onHint} />
    </div>
  )
}
