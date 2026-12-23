import { ChevronLeft, X } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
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

const JOINTS = Array.from({ length: 10 }, (_, i) => i * 36)
/** Bambusstange als Tagesbalken. Von links wird abgebissen, rechts bleibt übrig, was man noch essen kann. */
export function Cane({ left, label }: { left: number; label: string }) {
  const share = Math.min(1, Math.max(0, left))
  const id = useId()
  return (
    <svg className="cane" viewBox="0 0 360 46" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((1 - share) * 100)}>
      <defs>
        <linearGradient id={`${id}a`} x2="0" y2="1"><stop stopColor="#9CC95C" /><stop offset=".45" stopColor="#6FA53A" /><stop offset="1" stopColor="#4C7F27" /></linearGradient>
        <mask id={`${id}b`} maskUnits="userSpaceOnUse" x="-20" y="-30" width="420" height="90">
          {/* Bissspuren an der linken Kante */}
          <g className="bite" style={{ transform: `translateX(${(1 - share) * 360}px)` }}>
            <rect x={share < 1 ? 0 : -20} y="-30" width="420" height="90" fill="#fff" />
            {share < 1 && <><circle cx="0" cy="13" r="8" /><circle cx="1" cy="26" r="7" /><circle cx="-1" cy="37" r="7" /></>}
          </g>
        </mask>
      </defs>
      <g className="cane-ghost">{JOINTS.map((x) => <rect key={x} x={x + 1.5} y="11" width="33" height="26" rx="5" />)}</g>
      {share > 0.005 && <g mask={`url(#${id}b)`}>
        {JOINTS.map((x) => <rect key={x} x={x + 1.5} y="11" width="33" height="26" rx="5" fill={`url(#${id}a)`} />)}
        {JOINTS.slice(1).map((x) => <rect key={x} x={x - 3} y="8" width="6" height="32" rx="3" fill="#3F6E1E" />)}
        <path d="M324 9c4-14 16-20 32-19-3 13-14 21-32 19Zm-3 0c-7-9-18-12-31-8 5 9 17 13 31 8Z" fill="#4C7F27" />
      </g>}
    </svg>
  )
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
export function Segments<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  const index = options.findIndex(([v]) => v === value)
  return (
    <div className="segments" role="group" aria-label={label} style={{ '--count': options.length, '--index': index } as React.CSSProperties}>
      {index >= 0 && <span className="segment-mark" aria-hidden="true" />}
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  )
}

/** Feld von unten. Nutzt <dialog>, damit Fokus und Zurück-Geste stimmen. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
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
