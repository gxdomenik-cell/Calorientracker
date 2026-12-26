import { useEffect, useRef, useState } from 'react'
import { party, type Party } from '../lib/party.ts'
import { Picture } from './Picture.tsx'
import { Panda } from './ui.tsx'

const TAPS = 5
/** So schnell müssen die Tipps aufeinander folgen. */
const PAUSE = 900
const LENGTH = 8000
/** Sind es nur wenige, liegt keins hinter dem Panda, damit man sie zählen kann. */
const SEATS = [59, 2, 85, 72]
/** Jedes Mal regnet etwas anderes. */
let parties = 0

const Bamboo = () => (
  <svg className="food" viewBox="0 0 40 60" width="34" height="51" aria-hidden="true">
    <g fill="#74AA3F"><rect x="13" y="1" width="13" height="18" rx="3" /><rect x="13" y="21" width="13" height="18" rx="3" /><rect x="13" y="41" width="13" height="18" rx="3" /></g>
    <g fill="#A3CE63"><rect x="15" y="3" width="3.5" height="14" rx="1.7" /><rect x="15" y="23" width="3.5" height="14" rx="1.7" /><rect x="15" y="43" width="3.5" height="14" rx="1.7" /></g>
    <g fill="#3F6E1E"><rect x="11.5" y="18" width="16" height="4" rx="2" /><rect x="11.5" y="38" width="16" height="4" rx="2" /></g>
    <path d="M26 20C28 11 34 7 40 7 39 15 34 20 26 20Z" fill="#5E9430" />
  </svg>
)
/** Sitzt schräg, weil der Panda den Kopf schief hält. */
const Shades = () => (
  <svg className="shades" viewBox="0 0 560 669" aria-hidden="true">
    <g transform="translate(287 190) rotate(17.8)">
      <path d="M-196-34 -150-30M150-30 214-34" stroke="#0E120B" strokeWidth="13" strokeLinecap="round" />
      <path d="M-162-46H162C172-46 176-38 174-28L166 14C158 50 130 64 96 64S34 48 26 12C23-2 14-10 0-10S-23-2 -26 12C-34 48-62 64-96 64S-158 50-166 14L-174-28C-176-38-172-46-162-46Z" fill="#0E120B" />
      <path d="M-146-28H-88L-122 40C-138 32-146 20-150 4ZM46-28H104L62 34C48 24 42 8 40-10Z" fill="#fff" opacity=".2" />
    </g>
  </svg>
)

/** Lässt sich antippen und wackelt dann. left: Wer schnell genug tippt, löst eine Party mit den übrigen Kalorien aus. */
export function LivePanda({ left }: { left?: number | null }) {
  const [turn, setTurn] = useState(0)
  const [fun, setFun] = useState<Party | null>(null)
  const taps = useRef({ n: 0, last: 0 })
  useEffect(() => {
    if (!fun) return
    const timer = setTimeout(() => setFun(null), LENGTH)
    return () => clearTimeout(timer)
  }, [fun])

  const tap = () => {
    if (fun) return navigator.vibrate?.(12)
    const now = performance.now()
    const n = now - taps.current.last < PAUSE ? taps.current.n + 1 : 1
    taps.current = { n, last: now }
    if (left === undefined || n < TAPS) { setTurn((t) => t + 1); return navigator.vibrate?.(12 + n * 4) }
    taps.current.n = 0
    setTurn(0)
    setFun(party(left, parties++))
    navigator.vibrate?.([20, 60, 20, 60, 20, 60, 90])
  }
  const eager = left !== undefined && taps.current.n > 2
  const few = fun !== null && fun.rain.length <= SEATS.length
  return <>
    {fun && <div className="party" style={{ '--size': `${few ? 48 : 42}px` } as React.CSSProperties} aria-hidden="true">
      <i className="beams" />
      {fun.rain.map((name, i) => (
        <i key={i} className="treat" style={{ '--x': `${few ? SEATS[i] : 3 + ((i * 0.618) % 1) * 84}%`, '--wait': `${Math.round((i * 3000) / fun.rain.length)}ms`, '--deep': `${few ? 30 : 34 + ((i * 7) % 5) * 9}px`, '--turn': `${((i * 47) % 70) - 35}deg` } as React.CSSProperties}>
          {name === 'bamboo' ? <Bamboo /> : <Picture name={name} size={few ? 48 : 42} />}
        </i>
      ))}
    </div>}
    <button type="button" className={`live-panda${fun ? ' star' : ''}`} aria-label="Panda antippen" onClick={tap}>
      {fun ? <span className="dancer"><span className="beat"><Panda /><Shades /></span></span> : <Panda key={turn} className={turn ? (eager ? 'eager' : 'wobble') : ''} />}
    </button>
    <p className="bubble-area" role="status">{fun && <span className="bubble"><b>{fun.count}</b>{fun.count.endsWith('-') ? '' : ' '}{fun.names}{fun.names.endsWith('!') ? '' : '!'}</span>}</p>
  </>
}
