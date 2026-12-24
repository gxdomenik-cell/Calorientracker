import { type Ref, useEffect, useState } from 'react'

const RADIUS = 24
/** Rahmen in der Kamera. Barcode: klein und flach, darum herum dunkel. Tabelle: hochkant. */
function frameOf(kind: 'barcode' | 'tabelle', w: number, h: number) {
  const width = kind === 'barcode' ? Math.min(w * 0.66, 260) : Math.min(w * 0.78, 320, h * 0.42)
  const height = kind === 'barcode' ? width * 0.54 : width / 0.82
  return { x: (w - width) / 2, y: h * (kind === 'barcode' ? 0.42 : 0.39) - height / 2, width, height }
}

/** Die dunkle Fläche ist ein einfacher Pfad mit Loch. Ein riesiger Schatten sähe gleich aus, überfordert aber manche iPhones, das Bild bleibt dann schwarz. */
export function Finder({ ref, kind, hit, hint }: { ref: Ref<HTMLDivElement>; kind: 'barcode' | 'tabelle'; hit: boolean; hint: string }) {
  const [[w, h], setSize] = useState(() => [window.innerWidth, window.innerHeight])
  useEffect(() => {
    const measure = () => setSize([window.innerWidth, window.innerHeight])
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])
  const { x, y, width, height } = frameOf(kind, w, h)
  const r = RADIUS
  const hole = `M${x + r} ${y}h${width - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${height - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - width}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - height}a${r} ${r} 0 0 1 ${r} ${-r}z`
  return <>
    <svg className="finder-shade" width={w} height={h} aria-hidden="true"><path fillRule="evenodd" d={`M0 0H${w}V${h}H0z${hole}`} /></svg>
    <div ref={ref} className={`finder ${kind}${hit ? ' hit' : ''}`} style={{ left: x, top: y, width, height }} aria-hidden="true">{kind === 'barcode' && !hit && <i />}</div>
    <p className="finder-hint" style={kind === 'barcode' ? { top: y + height + 18 } : { bottom: h - y + 14 }}>{hint}</p>
  </>
}
