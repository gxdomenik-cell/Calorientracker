import { ArrowLeft, Settings as Gear, X } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { back } from '../lib/router.ts'
import { parseNumber, plain } from '../lib/format.ts'
import panda from '../assets/panda.webp'

export function PandaHead({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.87} viewBox="0 0 86 75" aria-hidden="true">
      <circle cx="14.5" cy="14.5" r="12.5" /><circle cx="71.5" cy="14.5" r="12.5" />
      <path d="M43 5.5C64 5.5 82 19 82 42c0 20-17 29.5-39 29.5S4 62 4 42C4 19 22 5.5 43 5.5Z" fill="#fff" stroke="#0B0B0A" strokeWidth="4.6" />
      <ellipse cx="26" cy="40" rx="8.7" ry="12" transform="rotate(38 26 40)" />
      <ellipse cx="60" cy="40" rx="8.7" ry="12" transform="rotate(-38 60 40)" />
      <path d="M43 47.5c4 0 6 1 6 3 0 2.3-3.4 5-6 5s-6-2.7-6-5c0-2 2-3 6-3Z" />
      <path d="M43 55v2.5m-6 .5c1.5 2.6 4.7 2.6 6-.3 1.3 2.9 4.5 2.9 6 .3" fill="none" stroke="#0B0B0A" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

export function Panda({ className = '' }: { className?: string }) {
  return <img src={panda} alt="" width={706} height={843} className={`panda ${className}`} draggable={false} />
}

export function BrandHeader() {
  return (
    <header className="brand">
      <PandaHead />
      <span className="brand-name">Panda Pax</span>
      <a className="round-button" href="#/ziele" aria-label="Ziele einstellen"><Gear size={24} strokeWidth={1.9} /></a>
    </header>
  )
}

export function PageHeader({ title, fallback, children }: { title: string; fallback?: string; children?: ReactNode }) {
  return (
    <header className="page-header">
      <button type="button" className="round-button" onClick={() => back(fallback)} aria-label="Zurück"><ArrowLeft size={22} /></button>
      <h1>{title}</h1>
      {children}
    </header>
  )
}

export function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = Math.min(100, Math.max(0, (value / max) * 100))
  return (
    <div className="bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
      <span style={{ width: `${percent}%` }} />
    </div>
  )
}

export function Ring({ share, children }: { share: number | null; children: ReactNode }) {
  const r = 33
  const length = 2 * Math.PI * r
  const filled = Math.min(1, share ?? 0) * length
  return (
    <span className="ring">
      <svg viewBox="0 0 71 71" aria-hidden="true">
        <circle cx="35.5" cy="35.5" r={r} className="ring-track" />
        {filled > 0 && <circle cx="35.5" cy="35.5" r={r} className="ring-value" strokeDasharray={`${filled} ${length}`} transform="rotate(-90 35.5 35.5)" />}
      </svg>
      {children}
    </span>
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
      <div className="loading-stage"><Panda className="breathe" /></div>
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
