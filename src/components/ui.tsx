import { ChevronLeft, X } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { back } from '../lib/router.ts'
import { parseNumber, plain } from '../lib/format.ts'
import panda from '../assets/panda.webp'

export function Panda({ className = '' }: { className?: string }) {
  return <img src={panda} alt="" width={706} height={843} className={`panda ${className}`} draggable={false} />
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

/** Bambusstange als Tagesbalken. Von links wird abgebissen, rechts bleibt übrig, was man noch essen kann. */
export function Cane({ left, label }: { left: number; label: string }) {
  const share = Math.min(1, Math.max(0, left))
  return (
    <div className="cane" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((1 - share) * 100)}>
      <span className="cane-ghost" />
      {share > 0.005 && <span className={`cane-rest${share < 1 ? ' bitten' : ''}`} style={{ '--left': share } as React.CSSProperties}><i /></span>}
    </div>
  )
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
      <button type="button" className="button secondary" onClick={onClose}>Abbrechen</button>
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
