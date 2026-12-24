import { type PointerEvent, type ReactNode, useId, useRef } from 'react'
import { int } from '../lib/format.ts'
import { type Card, type Sort, TIERS, tierIndex, tierOf } from '../lib/monsters.ts'
import { dateLong } from '../lib/dates.ts'
import { Picture } from './Picture.tsx'
import { Panda } from './ui.tsx'

/** Gezeichnete Dose mit einem frechen Panda darauf. */
function Can({ sort }: { sort: Sort }) {
  const id = useId()
  const { can, mark } = sort
  return (
    <svg className="can" viewBox="0 0 100 190" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}m`}><stop stopColor="#8D969C" /><stop offset=".22" stopColor="#F4F7F8" /><stop offset=".55" stopColor="#B9C1C6" /><stop offset=".8" stopColor="#EDF1F2" /><stop offset="1" stopColor="#7F888E" /></linearGradient>
        <linearGradient id={`${id}s`}><stop stopColor="#000" stopOpacity=".5" /><stop offset=".13" stopColor="#000" stopOpacity=".1" /><stop offset=".22" stopColor="#fff" stopOpacity=".62" /><stop offset=".32" stopColor="#fff" stopOpacity=".08" />
          <stop offset=".66" stopColor="#000" stopOpacity="0" /><stop offset=".88" stopColor="#000" stopOpacity=".28" /><stop offset="1" stopColor="#000" stopOpacity=".55" /></linearGradient>
        <clipPath id={`${id}c`}><path d="M13 36C13 27 22 23 26 15H74C78 23 87 27 87 36V163C87 171 80 175 76 180H24C20 175 13 171 13 163Z" /></clipPath>
      </defs>
      <ellipse cx="50" cy="183" rx="42" ry="6" fill="#0C1108" opacity=".28" />
      <path d="M22 174H78L74 183C66 186 34 186 26 183Z" fill={`url(#${id}m)`} />
      <g clipPath={`url(#${id}c)`}>
        <rect width="100" height="190" fill={can} />
        <path d="M0 132C24 118 44 146 66 132S96 122 104 128V146C88 138 82 150 62 150S26 136 0 150Z" fill={mark} opacity=".9" />
        <path d="M0 157C26 145 46 168 68 156S96 148 104 153V159C88 152 82 164 64 164S24 152 0 164Z" fill={mark} opacity=".5" />
        <g transform="translate(15.6 56) scale(.8)" fill={mark}>
          <circle cx="14.5" cy="12.5" r="12.5" /><circle cx="71.5" cy="12.5" r="12.5" />
          <path d="M43 4C64 4 82 18 82 42c0 21-17 31-39 31S4 63 4 42C4 18 22 4 43 4Z" />
          <g fill={can}>
            <path d="M12 31 36 41C36 50 29 53 22 50 15 47 11 39 12 31ZM74 31 50 41C50 50 57 53 64 50 71 47 75 39 74 31Z" />
            <path d="M43 47c4 0 5.6 1 5.6 2.8S45.200 54 43 54s-5.600-2.400-5.600-4.200S39 47 43 47Z" />
            <path d="M22 57 28 60 32.500 57.500 37 61.500 43 58 49 61.500 53.500 57.500 58 60 64 57C61 66 53 70 43 70S25 66 22 57Z" />
          </g>
          <circle cx="25.500" cy="42.500" r="3" /><circle cx="60.500" cy="42.500" r="3" />
        </g>
        <rect width="100" height="190" fill={`url(#${id}s)`} />
        <g fill="#fff" opacity=".55"><ellipse cx="72" cy="44" rx="1.700" ry="2.400" /><ellipse cx="80" cy="66" rx="1.300" ry="1.900" /><ellipse cx="69" cy="118" rx="1.900" ry="2.700" /><ellipse cx="78" cy="128" rx="1.200" ry="1.700" /><ellipse cx="38" cy="168" rx="1.600" ry="2.200" /></g>
      </g>
      <path d="M25 16C25 12 27 10 27 10H73S75 12 75 16C75 20 25 20 25 16Z" fill={`url(#${id}m)`} />
      <ellipse cx="50" cy="10" rx="23.500" ry="4.600" fill="#DDE3E6" /><ellipse cx="50" cy="10.400" rx="19.500" ry="3.200" fill="#A3ACB2" />
      <ellipse cx="53" cy="10.200" rx="8" ry="1.700" fill="#EEF2F4" /><ellipse cx="42" cy="10.600" rx="4" ry="1.200" fill="#30373B" />
    </svg>
  )
}

const colors = ({ from, to }: Sort) => ({ '--from': from, '--to': to }) as React.CSSProperties

/** Vorderseite einer Sammelkarte. Alles darin wächst mit der Breite der Karte. */
export function CardFace({ sort, count = 1 }: { sort: Sort; count?: number }) {
  return (
    <span className={`mcard ${tierOf(count).id}`} style={colors(sort)}>
      <span className="mcard-in">
        <span className="mcard-art"><Picture name={sort.pic} className="mcard-pic" /><Can sort={sort} /></span>
        <i className="mcard-shine" aria-hidden="true" />
        <span className="mcard-name">{sort.name}</span>
        {count > 1 && <span className="mcard-count" aria-hidden="true">×{count}</span>}
      </span>
    </span>
  )
}

/** Rückseite. Ohne Karte bleibt sie geheimnisvoll. */
export function CardBack({ card }: { card?: Card }) {
  const step = tierIndex(card?.count ?? 1)
  const [tier, next] = [TIERS[step], TIERS.at(step + 1)]
  return (
    <span className={`mcard back${card ? ` ${tier.id}` : ''}`} style={card && colors(card.sort)}>
      <span className="mcard-in">
        {card ? <>
          <span className="mcard-title">{card.sort.name}{step > 0 && <em>{tier.name}</em>}</span>
          <span className="mcard-facts">
            <span><b>{card.count}</b>{card.count === 1 ? 'Dose' : 'Dosen'}</span>
            <span><b>{int(card.kcal * 5)}</b>kcal je 500{'\u00a0'}ml</span>
            <span className="wide level">
              <i><i style={{ width: `${next ? ((card.count - tier.from) / (next.from - tier.from)) * 100 : 100}%` }} /></i>
              {next ? `Noch ${next.from - card.count} bis ${next.name}` : 'Höchste Stufe'}
            </span>
            <span className="wide">Zuerst am<b>{dateLong(card.first).replace(/^\S+ /, '')} {card.first.slice(0, 4)}</b></span>
          </span>
        </> : <Panda />}
      </span>
    </span>
  )
}

/** Kippt mit dem Finger wie eine echte Karte, das Licht wandert mit. */
export function Tilt({ turned, children }: { turned: boolean; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null)
  const lean = (e: PointerEvent) => {
    const el = ref.current!
    const { left, top, width, height } = el.parentElement!.getBoundingClientRect()
    const [x, y] = [(e.clientX - left) / width - 0.5, (e.clientY - top) / height - 0.5].map((v) => Math.min(0.5, Math.max(-0.5, v)))
    el.style.setProperty('--ry', `${(x * 34).toFixed(1)}deg`)
    el.style.setProperty('--rx', `${(-y * 28).toFixed(1)}deg`)
    el.style.setProperty('--light', `${(50 + x * 90).toFixed(0)}%`)
  }
  const rest = () => { for (const k of ['--rx', '--ry', '--light']) ref.current?.style.removeProperty(k) }
  return (
    <span className="tilt-place" onPointerMove={lean} onPointerLeave={rest} onPointerUp={(e) => { if (e.pointerType !== 'mouse') rest() }} onPointerCancel={rest}>
      <span ref={ref} className="tilt"><span className={`turner${turned ? ' turned' : ''}`}>{children}</span></span>
    </span>
  )
}
