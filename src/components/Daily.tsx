import { Minus, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { loadWeights, messageOf, saveDaily, saveSettings } from '../lib/api.ts'
import { dateShort, today } from '../lib/dates.ts'
import { dec } from '../lib/format.ts'
import { Picture } from './Picture.tsx'
import { Ruler } from './Ruler.tsx'
import { Sheet, useCount } from './ui.tsx'

const GLASS = 250
/** Richtwert der Deutschen Gesellschaft für Ernährung: rund 1,5 Liter am Tag. */
const WATER_GOAL = 1500
const liters = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 2 })

/** Füllt sich mit jedem Glas. saved: undefined, solange noch geladen wird. */
export function Water({ day, saved }: { day: string; saved: number | undefined }) {
  const { user, changed, toast } = useApp()
  const [own, setOwn] = useState<number | null>(null)
  const queue = useRef(Promise.resolve())
  const last = useRef(0)
  const ml = own ?? saved ?? 0
  const shown = useCount(ml / 1000)
  const change = (n: number) => {
    const turn = ++last.current
    setOwn(n)
    navigator.vibrate?.(8)
    // Schnelles Tippen: der Reihe nach speichern, nur das Letzte zählt
    queue.current = queue.current.then(async () => {
      if (turn !== last.current) return
      try {
        await saveDaily(user, day, { water_ml: n })
        changed()
      } catch (e) {
        setOwn(null)
        toast(messageOf(e))
      }
    })
  }
  return (
    <section className="card tile water" aria-label="Wasser">
      <div className="waves" aria-hidden="true" style={{ height: `${6 + Math.min(1, ml / WATER_GOAL) * 88}%` }}>
        {[0, 1].map((i) => <svg key={i} viewBox="0 0 400 200" preserveAspectRatio="none"><path d="M0 12Q50 0 100 12T200 12T300 12T400 12V200H0Z" /></svg>)}
      </div>
      <h2>Wasser</h2>
      <p aria-live="polite"><strong>{liters.format(Math.round(shown * 100) / 100)}</strong> l</p>
      <div className="tile-keys">
        {ml > 0 && <button type="button" className="tile-key" onClick={() => change(Math.max(0, ml - GLASS))} aria-label="Ein Glas weniger"><Minus size={20} strokeWidth={2.6} /></button>}
        <button type="button" className="tile-key" disabled={saved === undefined} onClick={() => change(Math.min(20000, ml + GLASS))} aria-label="Ein Glas Wasser dazu"><Plus size={20} strokeWidth={2.6} /></button>
      </div>
    </section>
  )
}

export function WeightSheet({ day, start, onClose }: { day: string; start: number; onClose: () => void }) {
  const { user, settings, setSettings, changed, toast } = useApp()
  const [kg, setKg] = useState(start)
  const [wrong, setWrong] = useState(false)
  const { busy, error, setError, run } = useAction()
  return (
    <Sheet title={day === today() ? 'Gewicht heute' : `Gewicht am ${dateShort(day)}`} onClose={onClose}>
      <Ruler label="Gewicht" unit="kg" min={35} max={250} step={0.5} value={kg} onChange={(n) => { setError(null); setKg(Math.round(n * 10) / 10) }} onWrong={setWrong} />
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="button" disabled={busy || wrong} onClick={() => run(async () => {
        await saveDaily(user, day, { weight_kg: kg })
        if (day === today()) {
          await saveSettings(user, { weight_kg: kg })
          setSettings({ ...settings, weight_kg: kg })
        }
        changed()
        toast('Gewicht gespeichert')
        onClose()
      })}>Speichern</button>
    </Sheet>
  )
}

const curve = (list: { x: number; y: number }[]) => list.map(({ x, y }, i) => {
  if (i === 0) return `M${x} ${y}`
  const middle = (list[i - 1].x + x) / 2
  return `C${middle} ${list[i - 1].y} ${middle} ${y} ${x} ${y}`
}).join('')

type Point = { day: string; weight_kg: number }
/** Gewichtskurve. Antippen zeigt den Wert an diesem Tag. */
export function WeightChart({ list, target, picked, onPick }: { list: Point[]; target?: number | null; picked?: number | null; onPick?: (i: number) => void }) {
  const [W, H, pad] = [320, onPick ? 132 : 90, onPick ? 14 : 12]
  const kg = [...list.map((p) => p.weight_kg), ...(target ? [target] : [])]
  const [min, max] = [Math.min(...kg) - 0.6, Math.max(...kg) + 0.6]
  const time = (d: string) => Date.parse(d)
  const [first, span] = [time(list[0].day), Math.max(1, time(list[list.length - 1].day) - time(list[0].day))]
  const y = (n: number) => pad + ((max - n) / (max - min)) * (H - 2 * pad)
  const points = list.map((p) => ({ x: list.length === 1 ? W / 2 : pad + ((time(p.day) - first) / span) * (W - 2 * pad), y: y(p.weight_kg) }))
  const line = points.length === 1 ? `M${pad} ${points[0].y}L${W - pad} ${points[0].y}` : curve(points)
  const active = points[picked ?? points.length - 1] ?? points[points.length - 1]
  const find = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - box.left) / box.width) * W
    onPick?.(points.reduce((best, p, i) => (Math.abs(p.x - x) < Math.abs(points[best].x - x) ? i : best), 0))
  }
  return (
    <svg className="weight-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Gewicht von ${dec(list[0].weight_kg)} auf ${dec(list[list.length - 1].weight_kg)} kg`}
      onPointerDown={onPick && find} onPointerMove={onPick && ((e) => { if (e.buttons) find(e) })}>
      <path d={`${line}L${W - pad} ${H}L${pad} ${H}Z`} fill="var(--field)" opacity=".5" />
      {target ? <line x1="0" x2={W} y1={y(target)} y2={y(target)} stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="4 5" /> : null}
      <path d={line} fill="none" stroke="var(--cane)" strokeWidth={onPick ? 3.5 : 6} strokeLinecap="round" />
      <circle cx={active.x} cy={active.y} r={onPick ? 7 : 10} fill="var(--cane)" stroke="#fff" strokeWidth={onPick ? 3 : 5} />
    </svg>
  )
}

/** Kleine Kachel für die Startseite. */
export function Weight({ day }: { day: string }) {
  const { settings } = useApp()
  const [open, setOpen] = useState(false)
  const list = (useData('weights', loadWeights).data ?? []).filter((w) => w.day <= day)
  const now = list.at(-1)?.weight_kg ?? settings.weight_kg
  return (
    <section className="card tile weight" aria-label="Gewicht">
      {list.length > 0 ? <WeightChart list={list.slice(-14)} /> : <Picture name="balance" size={64} />}
      <h2>Gewicht</h2>
      <p><strong>{now === null ? '–' : dec(now)}</strong> kg</p>
      <div className="tile-keys"><button type="button" className="tile-key" onClick={() => setOpen(true)} aria-label="Gewicht eintragen"><Plus size={20} strokeWidth={2.6} /></button></div>
      {open && <WeightSheet day={day} start={now ?? 70} onClose={() => setOpen(false)} />}
    </section>
  )
}
