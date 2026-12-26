import { useId, useSyncExternalStore } from 'react'
import { berlin } from '../lib/dates.ts'
import { isDark, onTheme } from '../lib/theme.ts'
import { LivePanda } from './LivePanda.tsx'
import { Picture } from './Picture.tsx'

type Time = 'morgen' | 'tag' | 'abend' | 'nacht'
export function daytime(clock = berlin().time): Time {
  const h = Number(clock.slice(0, 2))
  return h < 6 || h >= 21 ? 'nacht' : h < 10 ? 'morgen' : h < 17 ? 'tag' : 'abend'
}
/** Im dunklen Design ist immer Nacht. */
const sky = () => (isDark() ? 'nacht' : daytime())
/** Farbe hinter der Statusleiste, passend zum Himmel. */
const SKY: Record<Time, string> = { morgen: '#FFD9B5', tag: '#B5DDF2', abend: '#F6B08F', nacht: '#1C2C4C' }
let shown: 'scene' | 'ground' | 'scan' = 'scene'
export function paint(view = shown) {
  shown = view
  const time = sky()
  Object.assign(document.documentElement.dataset, { view, time })
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', view === 'scene' ? SKY[time] : view === 'scan' ? '#10160B' : isDark() ? '#12170D' : '#EDF1E3')
}
onTheme(() => paint())

const LEAF = 'M0 0C9-12 27-17 42-10 31 3 13 7 0 0Z'
function Stalk({ x, top, width, fill, leaves }: { x: number; top: number; width: number; fill: string; leaves: [y: number, side: 1 | -1][] }) {
  const joints = Array.from({ length: Math.ceil((210 - top) / 34) }, (_, i) => top + i * 34)
  return (
    <g>
      {joints.map((y) => <rect key={y} x={x - width / 2} y={y} width={width} height="32.5" rx="3.5" fill={fill} />)}
      {joints.slice(1).map((y) => <rect key={y} x={x - width / 2 - 1.5} y={y - 3} width={width + 3} height="4.5" rx="2.2" fill="#3F6E1E" />)}
      {leaves.map(([y, side]) => (
        <g key={y} transform={`translate(${x + (side * width) / 2} ${y}) scale(${side} 1)`} fill="#5E9430">
          <path d={LEAF} /><path d={LEAF} transform="rotate(38) scale(.8)" fill="#77AD42" />
        </g>
      ))}
    </g>
  )
}

/** Bambuswald mit Himmel nach Tageszeit. Der Panda sitzt vorne auf der nächsten Karte. left: übrige Kalorien für seine Party. */
export function Scene({ left }: { left?: number | null }) {
  const id = useId()
  const night = useSyncExternalStore(onTheme, sky) === 'nacht'
  const cane = `url(#${id}c)`
  return (
    <div className="scene-art">
      <Picture name={night ? 'moon' : 'sun'} size={58} className="orb" />
      <Picture name="cloud" size={62} className="cloud one" /><Picture name="cloud" size={50} className="cloud two" />
      <svg viewBox="0 0 400 210" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}c`}><stop stopColor="#A3CE63" /><stop offset=".5" stopColor="#74AA3F" /><stop offset="1" stopColor="#4C7F27" /></linearGradient>
          <linearGradient id={`${id}1`} x2="0" y2="1"><stop stopColor="#C4E09A" /><stop offset="1" stopColor="#A6CB74" /></linearGradient>
          <linearGradient id={`${id}2`} x2="0" y2="1"><stop stopColor="#A4CE6B" /><stop offset="1" stopColor="#7FB148" /></linearGradient>
          <linearGradient id={`${id}3`} x2="0" y2="1"><stop stopColor="#86BA4D" /><stop offset="1" stopColor="#5E9430" /></linearGradient>
        </defs>
        <path d="M-60 120C10 70 80 78 140 108 200 60 290 56 350 96 400 78 440 84 470 100V210H-60Z" fill={`url(#${id}1)`} />
        <Stalk x={66} top={66} width={9} fill={cane} leaves={[[72, 1], [112, -1]]} />
        <Stalk x={342} top={78} width={9} fill={cane} leaves={[[86, -1], [122, 1]]} />
        <path d="M-60 152C20 112 90 128 160 150 240 118 320 116 470 150V210H-60Z" fill={`url(#${id}2)`} />
        <Stalk x={30} top={52} width={14} fill={cane} leaves={[[62, 1], [120, 1]]} />
        <Stalk x={376} top={56} width={14} fill={cane} leaves={[[68, -1], [128, -1]]} />
        <path d="M-60 186C40 158 130 164 200 172 280 158 370 160 470 184V210H-60Z" fill={`url(#${id}3)`} />
      </svg>
      <LivePanda left={left} />
    </div>
  )
}
