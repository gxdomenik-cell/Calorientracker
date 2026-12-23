import { useEffect, useRef } from 'react'
import { NumberInput } from './ui.tsx'

const GAP = 11

/** Maßband zum Wischen. Die Zahl darüber lässt sich auch eintippen. */
export function Ruler({ label, unit, value, min, max, step, onChange, onWrong }: {
  label: string; unit: string; value: number; min: number; max: number; step: number; onChange: (n: number) => void
  /** Meldet, ob gerade eine Zahl außerhalb der Grenzen im Feld steht. */
  onWrong: (wrong: boolean) => void
}) {
  const band = useRef<HTMLDivElement>(null)
  const own = useRef(false)
  const count = Math.round((max - min) / step)
  const major = step < 1 ? 10 : 5
  // Lange Striche sitzen auf runden Zahlen, auch wenn das Band krumm anfängt
  const first = Math.ceil(min / (step * major)) * step * major
  const shift = Math.round((first - min) / step)
  const fit = (n: number) => Math.min(max, Math.max(min, Math.round(n / step) * step))

  // Von außen geänderte Zahl: Band nachziehen
  useEffect(() => {
    const el = band.current
    if (!el) return
    const wanted = ((value - min) / step) * GAP
    if (!own.current && Math.abs(el.scrollLeft - wanted) > GAP / 2) el.scrollLeft = wanted
    own.current = false
  }, [value, min, step])

  return (
    <div className="ruler">
      <div className="ruler-value"><NumberInput label={label} value={value} unit={unit} onChange={(n) => {
        const fits = n !== null && n >= min && n <= max
        if (fits) onChange(n)
        onWrong(!fits)
      }} /></div>
      <div ref={band} className="ruler-band" role="slider" tabIndex={0} aria-label={`${label} wischen`} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={`${value} ${unit}`}
        onKeyDown={(e) => {
          const n = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0
          if (n) { e.preventDefault(); onChange(fit(value + n * step)) }
        }}
        onScroll={(e) => {
          const next = fit(min + Math.round(e.currentTarget.scrollLeft / GAP) * step)
          if (Math.abs(next - fit(value)) >= step / 2) { own.current = true; onWrong(false); onChange(next); navigator.vibrate?.(3) }
        }}>
        <div className="ruler-ticks" style={{ width: count * GAP + 1, '--gap': `${GAP}px`, '--major': `${GAP * major}px`, '--shift': `${GAP * shift}px` } as React.CSSProperties}>
          {Array.from({ length: Math.floor((count - shift) / major) + 1 }, (_, i) => <span key={i} style={{ left: (shift + i * major) * GAP }}>{first + i * major * step}</span>)}
        </div>
      </div>
      <i className="ruler-needle" aria-hidden="true" />
    </div>
  )
}
