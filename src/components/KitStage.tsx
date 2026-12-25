import type { CSSProperties, ReactNode } from 'react'
import type { Base, Kit, Look } from '../data/kit.ts'
import { partOf } from '../lib/kit.ts'

const files = import.meta.glob<string>('../assets/kit/*.webp', { eager: true, query: '?url', import: 'default' })
const urls = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -5), url]))

const SAUCES: Partial<Record<Look, [tone: string, light: string]>> = {
  ketchup: ['#D22B1C', '#FF9C84'], mayo: ['#FFF6DC', '#FFFFFF'], mustard: ['#EFBB1E', '#FFF0A4'], bbq: ['#6E2A17', '#C97A58'], hot: ['#E2521A', '#FFB68A'], herbs: ['#E6F0C8', '#FFFFFF'],
  garlic: ['#FBFAF2', '#FFFFFF'], honey: ['#EDAE3E', '#FFE6A8'], oil: ['#D9C23A', '#FFF7B8'],
}
/** So hoch hebt eine Schicht das, was darüber liegt. */
const HEIGHTS: Partial<Record<Look, number>> = {
  patty: 24, crispy: 25, chicken: 17, halloumi: 19, falafel: 22, ham: 11, salami: 9, bacon: 12, tuna: 13, egg: 15, lettuce: 11, rocket: 9, spinach: 11, tomato: 13, cucumber: 9, pickle: 9, onion: 9,
  friedonion: 11, corn: 9, olive: 9, pepper: 9, jalapeno: 9, mushroom: 11, feta: 11, mozzarella: 14, cheddar: 6, gouda: 6, avocado: 11,
}
/** Wie viele Stücke eine Portion auf der Pizza oder im Döner zeigt, und wie groß. */
const BITS: Partial<Record<Look, [count: number, size: number]>> = {
  doner: [17, 42], gyros: [17, 42], chicken: [14, 42], mince: [13, 32], falafel: [6, 46], halloumi: [8, 42], ham: [9, 46], salami: [9, 48], bacon: [9, 46], tuna: [10, 38], egg: [2, 74], lettuce: [8, 52], spinach: [9, 44], rocket: [11, 44],
  tomato: [7, 46], cucumber: [8, 40], onion: [9, 42], redcabbage: [9, 48], cabbage: [9, 48], corn: [11, 32], olive: [12, 26], pineapple: [9, 36], pepper: [11, 38], jalapeno: [10, 28], mushroom: [10, 38], feta: [10, 34],
  mozzarella: [9, 54], gouda: [12, 56], blue: [7, 38], parmesan: [11, 32], fries: [11, 46],
}
/** Auf der Pizza liegt Käse unter dem Belag. */
const under = (look: Look) => (look === 'tomatosauce' ? 0 : look === 'mozzarella' || look === 'gouda' ? 1 : look === 'rocket' || look === 'parmesan' ? 3 : 2)
const part = (n: number) => n - Math.floor(n)

const Drop = ({ delay = 0, children, style }: { delay?: number; children: ReactNode; style?: CSSProperties }) => <g className="drop" style={{ animationDelay: `${delay}ms`, ...style }}>{children}</g>
const Bread = ({ name, y = 0 }: { name: string; y?: number }) => <g className="rides" style={{ transform: `translateY(${y}px)` }}><image href={urls[name]} width={360} height={270} /></g>
const Bit = ({ look, x, y, size, turn, delay }: { look: Look; x: number; y: number; size: number; turn: number; delay: number }) => (
  <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(0)})`}><Drop delay={delay}><image href={urls[`bit-${look}`]} x={-size / 2} y={-size / 2} width={size} height={size} /></Drop></g>
)
/** Soße aus der Flasche, wird beim Dazukommen gezogen. */
const Drizzle = ({ d, look, width = 7 }: { d: string; look: Look; width?: number }) => {
  const [tone, light] = SAUCES[look]!
  return <g fill="none" strokeLinecap="round" strokeLinejoin="round">{([['#2A1206', width + 1, 0.22, 2.5], [tone, width, 1, 0], [light, width * 0.28, 0.85, -width * 0.2]] as const).map(([stroke, strokeWidth, opacity, y]) => <path key={stroke} className="squirt" d={d} pathLength={1} stroke={stroke} strokeWidth={strokeWidth} opacity={opacity} transform={`translate(0 ${y})`} />)}</g>
}
function zigzag(x0: number, x1: number, y: (x: number) => number, turns: number, high: number | ((x: number) => number)) {
  let d = ''
  const at = (x: number, i: number) => y(x) + (i % 2 ? 1 : -1) * (typeof high === 'number' ? high : high(x))
  for (let i = 0; i <= turns * 2; i++) {
    const x = x0 + ((x1 - x0) * i) / (turns * 2), before = x - (x1 - x0) / (turns * 4)
    d += i ? `S${before.toFixed(1)} ${at(x, i).toFixed(1)} ${x.toFixed(1)} ${at(x, i).toFixed(1)}` : `M${x} ${at(x, 0).toFixed(1)}`
  }
  return d
}

/** Burger und Sub von der Seite: Jede Schicht fällt auf die vorige. */
function Stacked({ looks, base }: { looks: Look[]; base: Base }) {
  const long = base.form === 'longsub', bun = base.form === 'bun'
  const bread = bun ? (base.tone === 'brioche' ? 'brioche' : 'bun') : `${long ? 'long' : 'sub'}${base.tone === 'dark' ? 'dark' : ''}`
  const floor = base.form === 'salad' ? 246 : 232
  let y = floor
  const layers = looks.map((look, i) => {
    const at = y
    y -= SAUCES[look] ? 5 : HEIGHTS[look] ?? 10
    return { look, at, key: `${look}${looks.slice(0, i).filter((l) => l === look).length}` }
  })
  // Hohe Türme rücken zusammen, damit der Deckel im Bild bleibt
  const lid = base.form === 'salad' ? 10 : bun ? 122 : 74
  const zoom = Math.min(1, (floor - 6 + 34) / (floor - y + lid + 34))
  return (
    <g className="rides" style={{ transform: `translate(${180 * (1 - zoom)}px, ${(floor + 34) * (1 - zoom)}px) scale(${zoom})` }}>
      <ellipse cx={180} cy={base.form === 'salad' ? 262 : 272} rx={long ? 168 : 126} ry={9} fill="#10160B" opacity={0.16} />
      <Bread name={base.form === 'salad' ? 'plate' : `${bread}-bottom`} y={base.form === 'salad' ? 132 : floor - 100} />
      {layers.map(({ look, at, key }, i) => (
        <g key={key} className="rides" style={{ transform: `translateY(${at}px)` }}>
          <Drop>
            {(long ? [-41, 41] : [0]).map((dx) => SAUCES[look]
              ? <g key={dx} transform={`translate(${45 + dx} -12)`}>
                  <path d={`M26 4C52 -3 90 2 128 0C170 -3 214 -1 244 4C250 9 244 12 236 11C231 11 232 ${20 + (i % 3) * 4} 226 ${20 + (i % 3) * 4}C220 ${20 + (i % 3) * 4} 222 12 214 12H150C143 12 146 ${24 - (i % 2) * 5} 139 ${24 - (i % 2) * 5}C132 ${24 - (i % 2) * 5} 135 12 128 12H74C67 12 69 19 63 19C57 19 58 12 52 12H34C24 13 20 8 26 4Z`} fill={SAUCES[look][0]} stroke="#2A1206" strokeOpacity={0.16} />
                  <path d="M40 6C80 1 110 6 150 4" fill="none" stroke={SAUCES[look][1]} strokeWidth={2.4} strokeLinecap="round" opacity={0.85} />
                </g>
              : <image key={dx} href={urls[`row-${look}`]} x={45 + dx} y={-74} width={270} height={90} />)}
          </Drop>
        </g>
      ))}
      {base.form !== 'salad' && <Bread name={`${bread}-top`} y={y - (bun ? 152 : 134)} />}
    </g>
  )
}

/** Pizza von oben. Die Stücke liegen wie Sonnenblumenkerne verteilt, immer gleich. */
function Pizza({ looks, base }: { looks: Look[]; base: Base }) {
  const sorts = [...new Set(looks)].sort((a, b) => under(a) - under(b))
  const size = base.factor === undefined ? 0.95 : base.factor > 1 ? 1.05 : 0.84
  return (
    <g className="rides" style={{ transform: `translate(${180 * (1 - size)}px, ${156 * (1 - size)}px) scale(${size})` }}>
      <ellipse cx={180} cy={156} rx={128} ry={125} fill="#10160B" opacity={0.14} />
      <g transform="translate(0 10)">
        <image href={urls.pizza} width={360} height={270} />
        {sorts.map((look, s) => {
          const portions = looks.filter((l) => l === look).length
          if (look === 'tomatosauce') return <Drop key={look}><image href={urls.sauce} width={360} height={270} /></Drop>
          if (SAUCES[look]) return <Drizzle key={look} look={look} width={look === 'oil' ? 4 : 6} d={zigzag(98 + (s % 3) * 5, 262 - (s % 2) * 6, () => 138, 5, (x) => Math.sqrt(Math.max(0, 92 ** 2 - (x - 180) ** 2)) * 0.92)} />
          const [count, bit] = BITS[look] ?? [8, 40]
          return Array.from({ length: Math.min(4, portions) }, (_, p) => Array.from({ length: count }, (_, i) => {
            const r = 90 * Math.sqrt((i + 0.5) / count) * (count < 4 ? 0.7 : 1), a = i * 2.39996 + s * 0.83 + p * 1.3
            return <Bit key={`${look}${p}-${i}`} look={look} size={bit * (count > 3 ? 0.92 : 1)} x={180 + r * Math.cos(a)} y={138 + r * Math.sin(a)} turn={a * 97} delay={i * 16} />
          }))
        })}
      </g>
    </g>
  )
}

/** Fladenbrot, Dürüm und Box: hinten, Füllung, Soße, vorn. */
function Filled({ looks, base }: { looks: Look[]; base: Base }) {
  const { name, x0, x1, edge, high } = {
    pocket: { name: 'pocket', x0: 62, x1: 298, edge: (x: number) => 178 - ((x - 180) / 158) ** 2 * 26, high: 78 },
    wrap: { name: 'wrap', x0: 108, x1: 252, edge: (x: number) => 122 - ((x - 180) / 92) ** 2 * 16, high: 58 },
    tray: { name: 'tray', x0: 72, x1: 288, edge: () => 158, high: 62 },
  }[base.form as 'pocket' | 'wrap' | 'tray']
  const middle = (x0 + x1) / 2, dome = (x: number) => Math.sqrt(Math.max(0, 1 - ((x - middle) / ((x1 - x0) / 2 + 22)) ** 2))
  const all = base.form === 'tray' ? (['fries', 'fries', ...looks] as Look[]) : looks
  const sorts = [...new Set(all)], narrow = base.form === 'wrap' ? 0.6 : 1
  const bits = sorts.filter((l) => !SAUCES[l]).flatMap((look, s) => {
    const [count, size] = BITS[look] ?? [8, 40], portions = Math.min(4, all.filter((l) => l === look).length)
    return Array.from({ length: Math.ceil(count * narrow) * portions }, (_, i) => {
      const x = x0 + part(i * 0.618 + s * 0.37) * (x1 - x0), depth = part(i * 0.414 + s * 0.29 + 0.1)
      // Das Erste, also Fleisch oder Falafel, liegt weiter vorn
      return { key: `${look}${i}`, look, size: size * 0.94, x, y: edge(x) + (s === (base.form === 'tray' ? 1 : 0) ? 16 : 4) - depth * high * dome(x), turn: (i * 77 + s * 40) % 360, delay: (i % 20) * 14 }
    })
  }).sort((a, b) => a.y - b.y)
  return (
    <g transform={base.form === 'pocket' ? 'translate(18 42) scale(.9)' : `translate(0 ${base.form === 'wrap' ? 18 : 14})`}>
      <ellipse cx={180} cy={256} rx={base.form === 'wrap' ? 84 : 132} ry={8} fill="#10160B" opacity={0.16} />
      <Bread name={`${name}-back`} />
      {bits.map(({ key, ...bit }) => <Bit key={key} {...bit} />)}
      {sorts.filter((l) => SAUCES[l]).map((look, i) => <Drizzle key={look} look={look} d={zigzag(x0 + 8 + i * 9, x1 - 8 - i * 5, (x) => edge(x) - high * dome(x) * 0.5 - i * 4, base.form === 'wrap' ? 4 : 6, 13)} />)}
      <Bread name={`${name}-front`} />
    </g>
  )
}

/** Das Bild zum Baukasten. chosen: Zutaten in der Reihenfolge des Antippens. */
export function KitStage({ kit, base, chosen }: { kit: Kit; base: Base; chosen: string[] }) {
  const looks = chosen.flatMap((name) => partOf(kit, name)?.[3] ?? [])
  const View = base.form === 'pizza' ? Pizza : ['pocket', 'wrap', 'tray'].includes(base.form) ? Filled : Stacked
  return <svg className="kit-stage" viewBox="0 0 360 296" role="img" aria-label={`${kit.name}: ${[base.name, ...new Set(chosen)].join(', ')}`}><View key={base.form} looks={looks} base={base} /></svg>
}
