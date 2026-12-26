import { ChevronLeft, Minus, Plus, X } from 'lucide-react'
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { back } from '../lib/router.ts'
import { int, parseNumber, plain } from '../lib/format.ts'
import { total } from '../lib/nutrition.ts'
import type { Entry } from '../lib/types.ts'
import panda from '../assets/panda.webp'

export function Panda({ className = '' }: { className?: string }) {
  return <img src={panda} alt="" width={560} height={669} className={`panda ${className}`} draggable={false} />
}

/** Lässt sich antippen und wackelt dann. */
export function LivePanda() {
  const [turn, setTurn] = useState(0)
  return (
    <button type="button" className="live-panda" aria-label="Panda antippen" onClick={() => { setTurn((n) => n + 1); navigator.vibrate?.(12) }}>
      <Panda key={turn} className={turn ? 'wobble' : ''} />
    </button>
  )
}

export function PageHeader({ title, fallback, children }: { title: string; fallback?: string; children?: ReactNode }) {
  return (
    <header className="page-header">
      <button type="button" className="round-button" onClick={() => back(fallback)} aria-label="Zurück"><ChevronLeft size={26} strokeWidth={2.4} /></button>
      <h1>{title}</h1>
      {children}
    </header>
  )
}

/** Nährwerte als farbige Punkte. Unbekanntes bleibt weg. */
export function MacroDots({ of }: { of: Pick<Entry, 'protein' | 'carbs' | 'fat'>[] }) {
  const values = ([['protein', 'Eiweiß'], ['carbs', 'Kohlenhydrate'], ['fat', 'Fett']] as const).map(([key, name]) => ({ key, name, sum: total(of.map((e) => e[key])) }))
  return <small className="dots">{values.map(({ key, name, sum }) => sum.known && <i key={key} className={key}><b className="visually-hidden">{name} </b>{int(sum.value)}{'\u00a0'}g</i>)}</small>
}

/** Zählt sanft zur neuen Zahl. */
export function useCount(value: number): number {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = from.current
    if (start === value || matchMedia('(prefers-reduced-motion: reduce)').matches) { from.current = value; setShown(value); return }
    let frame = 0
    const begin = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - begin) / 450))
      from.current = t < 1 ? start + (value - start) * (1 - (1 - t) ** 3) : value
      setShown(from.current)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return shown
}

/** Auswahl nebeneinander mit gleitender Markierung. */
export function Segments<T extends string>({ label, value, options, onChange }: { label: string; value: T | null; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  const index = options.findIndex(([v]) => v === value)
  return (
    <div className="segments" role="group" aria-label={label} style={{ '--count': options.length, '--index': index } as React.CSSProperties}>
      {index >= 0 && <span className="segment-mark" aria-hidden="true" />}
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  )
}

/** Schalter für an und aus, die ganze Zeile lässt sich antippen. */
export function Switch({ label, icon, checked, disabled, onChange }: { label: string; icon?: ReactNode; checked: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" className="switch" aria-checked={checked} disabled={disabled} onClick={() => { onChange(!checked); navigator.vibrate?.(8) }}>
      {icon && <i className="switch-icon">{icon}</i>}<span>{label}</span><i className="knob" aria-hidden="true" />
    </button>
  )
}

/** Zählt in ganzen Schritten hoch und runter. */
export function Stepper({ label, text, value, min = 1, max, onChange }: { label: string; text: string; value: number; min?: number; max: number; onChange: (n: number) => void }) {
  const move = (n: number) => { onChange(n); navigator.vibrate?.(5) }
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" disabled={value <= min} onClick={() => move(value - 1)} aria-label={`${label}: weniger`}><Minus size={18} strokeWidth={2.6} /></button>
      <strong aria-live="polite">{text}</strong>
      <button type="button" disabled={value >= max} onClick={() => move(value + 1)} aria-label={`${label}: mehr`}><Plus size={18} strokeWidth={2.6} /></button>
    </div>
  )
}

/** Feld von unten. Nutzt <dialog>, damit Fokus und Zurück-Geste stimmen. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  // Vor den Effekten des Inhalts öffnen, sonst kann das Maßband nicht an seine Stelle rutschen
  useLayoutEffect(() => {
    const el = ref.current
    el?.showModal()
    document.body.classList.add('locked')
    return () => { el?.close(); document.body.classList.remove('locked') }
  }, [])
  return (
    <dialog ref={ref} className="sheet" aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="sheet-body">
        <div className="sheet-head">
          <h2 id={id}>{title}</h2>
          <button type="button" className="round-button" onClick={onClose} aria-label="Schließen"><X size={22} /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Confirm({ title, text, action, onConfirm, onClose, busy }: {
  title: string; text: string; action: string; onConfirm: () => void; onClose: () => void; busy?: boolean
}) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p>{text}</p>
      <button type="button" className="button" onClick={onConfirm} disabled={busy}>{action}</button>
      <button type="button" className="button quiet" onClick={onClose}>Abbrechen</button>
    </Sheet>
  )
}

/** Die Person weiß, dass ihr Ziel nicht gesund ist, und möchte es trotzdem. */
export const Agree = ({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }) => (
  <label className="agree">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span><strong>Das ist nicht gesund.</strong><small>Ich weiß das und möchte es trotzdem.</small></span>
  </label>
)

export function Notice({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  return (
    <div className="notice" role="alert">
      <span>{children}</span>
      {onRetry && <button type="button" className="link" onClick={onRetry}>Erneut versuchen</button>}
    </div>
  )
}

export function Loading({ text }: { text: string }) {
  return (
    <div className="loading" role="status">
      <Panda className="breathe" />
      <p>{text}</p>
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}

/** Zahlenfeld mit Dezimalkomma. Meldet null, solange nichts Gültiges drinsteht. */
export function NumberInput({ value, onChange, unit, label, id, placeholder }: {
  value: number | null; onChange: (n: number | null) => void; unit?: string; label?: string; id?: string; placeholder?: string
}) {
  const [text, setText] = useState(plain(value))
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    if (parseNumber(text) !== value) setText(plain(value))
  }
  const invalid = text.trim() !== '' && parseNumber(text) === null
  return (
    <span className={`number-input${invalid ? ' invalid' : ''}`}>
      <input id={id} type="text" inputMode="decimal" autoComplete="off" aria-label={label} aria-invalid={invalid} value={text} placeholder={placeholder}
        onFocus={(e) => e.target.select()}
        onBlur={() => { if (!invalid) setText(plain(value)) }}
        onChange={(e) => { setText(e.target.value); onChange(parseNumber(e.target.value)) }} />
      {unit && <span aria-hidden="true">{unit}</span>}
    </span>
  )
}

/** Steigt in einer Kachel nach oben, share: 0 bis 1. */
export const Waves = ({ share }: { share: number }) => (
  <div className="waves" aria-hidden="true" style={{ height: `${6 + Math.min(1, share) * 88}%` }}>
    {[0, 1].map((i) => <svg key={i} viewBox="0 0 400 200" preserveAspectRatio="none"><path d="M0 12Q50 0 100 12T200 12T300 12T400 12V200H0Z" /></svg>)}
  </div>
)
