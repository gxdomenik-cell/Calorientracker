import { type ReactNode, useId } from 'react'
import type { Mix } from '../lib/nutrition.ts'

const part = (n: number) => Math.min(1, Math.max(0, n))
const at = (angle: number, r: number) => `${100 + r * Math.sin(angle)} ${100 - r * Math.cos(angle)}`
/** Zehn Bambusstücke im Kreis, die Ecken rundet der Strich. */
const PIECES = Array.from({ length: 10 }, (_, i) => {
  const [a, b] = [(i * 36 + 3.6) * (Math.PI / 180), (i * 36 + 32.4) * (Math.PI / 180)]
  return `M${at(a, 90)}A90 90 0 0 1 ${at(b, 90)}L${at(b, 76)}A76 76 0 0 0 ${at(a, 76)}Z`
})

/** Tagesring aus Bambus. Er wächst mit jedem Essen, vorne sitzt ein Blatt. */
export function Ring({ share, label, children }: { share: number; label: string; children: ReactNode }) {
  const id = useId()
  const done = part(share)
  return (
    <div className="ring">
      <svg viewBox="0 0 200 200" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(done * 100)}>
        <defs>
          <linearGradient id={`${id}g`} x2="1" y2="1"><stop stopColor="#9CC95C" /><stop offset="1" stopColor="#5E9430" /></linearGradient>
          <mask id={`${id}m`}>{PIECES.map((d) => <path key={d} d={d} fill="#fff" stroke="#fff" strokeWidth="8" strokeLinejoin="round" />)}</mask>
        </defs>
        <g mask={`url(#${id}m)`}>
          <circle cx="100" cy="100" r="83" fill="none" stroke="var(--mist-low)" strokeWidth="26" />
          <circle className="ring-fill" cx="100" cy="100" r="83" fill="none" stroke={`url(#${id}g)`} strokeWidth="26" pathLength="100" strokeDasharray={`${done * 100} 101`} transform="rotate(-90 100 100)" />
        </g>
        {done > 0.01 && <g className="ring-leaf" style={{ transform: `rotate(${done * 360}deg)` }}>
          <path d="M100 12C93-1 97-9 104-14 111-4 109 6 100 12Z" fill="#4C7F27" /><path d="M100 14C107 4 116 2 124 5 119 14 109 18 100 14Z" fill="#77AD42" />
        </g>}
      </svg>
      <div className="ring-inner">{children}</div>
    </div>
  )
}

/** Kleiner Ring um ein Bild oder eine Zahl. */
export function MiniRing({ share, children, size = 60 }: { share: number; children?: ReactNode; size?: number }) {
  return (
    <span className="mini-ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <circle cx="30" cy="30" r="27" /><circle className="ring-fill" cx="30" cy="30" r="27" pathLength="100" strokeDasharray={`${part(share) * 100} 101`} opacity={share > 0 ? 1 : 0} />
      </svg>
      {children}
    </span>
  )
}

/** Woher die Kalorien kommen: Eiweiß, Kohlenhydrate, Fett. */
export function Donut({ protein, carbs, fat, children }: Mix & { children: ReactNode }) {
  const parts = ([['protein', protein * 4], ['carbs', carbs * 4], ['fat', fat * 9]] as const).filter(([, n]) => n > 0)
  const all = parts.reduce((a, [, n]) => a + n, 0)
  const gap = parts.length > 1 ? 2 : 0
  let from = 0
  return (
    <div className="donut">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="52" stroke="var(--mist-low)" />
        {parts.map(([key, n]) => {
          const [start, length] = [from, (n / all) * 100]
          from += length
          return <circle key={key} className="ring-fill" cx="60" cy="60" r="52" stroke={`var(--${key})`} pathLength="100" strokeDasharray={`${Math.max(0.5, length - gap)} 101`} strokeDashoffset={-start - gap / 2} />
        })}
      </svg>
      <div className="ring-inner">{children}</div>
    </div>
  )
}
