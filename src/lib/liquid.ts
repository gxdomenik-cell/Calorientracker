// Flüssige Tropfen: Ein Knopf treibt eine Säule nach oben, die in einzelne Tropfen zerreißt.

/** p: Weg von 0 (im Knopf) bis 1 (am Platz), v: Tempo, hot: 0 bis 1, wie sehr der Finger darauf liegt. */
export interface Drop { p: number; v: number; hot: number }
export interface Ball { y: number; r: number }

const GAP = 74
/** So weit reicht ein Hals, bevor er reißt. Kleiner als der Abstand in Ruhe, damit am Ende jeder Tropfen frei ist. */
const REACH = 70
export const BUTTON: Ball = { y: 0, r: 30 }

export const restY = (index: number) => 82 + index * GAP
export const newDrops = (count: number): Drop[] => Array.from({ length: count }, () => ({ p: 0, v: 0, hot: 0 }))

/** Ein Zeitschritt. Der oberste Tropfen zieht vorneweg, so dehnt sich die Säule. Gibt zurück, ob alles ruht. */
export function step(drops: Drop[], open: boolean, hot: number, seconds: number): boolean {
  let still = true
  drops.forEach((d, i) => {
    const goal = open ? 1 : 0
    const lead = i / Math.max(1, drops.length - 1)
    const pull = open ? 190 + 110 * lead : 420 - 120 * lead
    const drag = open ? 19 : 38
    // Kleine Schritte halten die Feder auch bei langsamen Bildern ruhig
    for (let t = 0; t < 4; t++) {
      d.v += ((goal - d.p) * pull - d.v * drag) * (seconds / 4)
      d.p += d.v * (seconds / 4)
    }
    if (!open && d.p < 0) { d.p = 0; d.v = 0 }
    const warm = open && hot === i ? 1 : 0
    d.hot += (warm - d.hot) * Math.min(1, seconds * 18)
    if (Math.abs(goal - d.p) > 0.002 || Math.abs(d.v) > 0.02 || Math.abs(warm - d.hot) > 0.01) still = false
    else { d.p = goal; d.v = 0; d.hot = warm }
  })
  return still
}

/** Unterwegs sind die Tropfen klein und wachsen erst oben auf volle Größe. */
export const ballOf = (d: Drop, index: number): Ball => ({ y: d.p * restY(index), r: 14 + 16 * Math.min(1, Math.max(0, d.p)) ** 2 + 5 * d.hot })

/** Hals zwischen zwei übereinanderliegenden Kreisen. Wird mit dem Abstand dünner und reißt dann ab. */
export function neck(a: Ball, b: Ball): string {
  const d = b.y - a.y
  const touch = a.r + b.r
  if (d >= Math.max(REACH, touch) || d <= Math.abs(a.r - b.r)) return ''
  const overlap = d < touch
  const ua = overlap ? Math.acos((a.r ** 2 + d ** 2 - b.r ** 2) / (2 * a.r * d)) : 0
  const ub = overlap ? Math.acos((b.r ** 2 + d ** 2 - a.r ** 2) / (2 * b.r * d)) : 0
  const spread = Math.acos((a.r - b.r) / d)
  const thick = 0.62 * (overlap ? 1 : 1 - (d - touch) / (REACH - touch)) + 0.04
  // Winkel von der Senkrechten aus gemessen, links und rechts gespiegelt
  const from = ua + (spread - ua) * thick
  const to = ub + (Math.PI - ub - spread) * thick
  const ax = Math.sin(from) * a.r, ay = a.y + Math.cos(from) * a.r
  const bx = Math.sin(to) * b.r, by = b.y - Math.cos(to) * b.r
  const bend = Math.min(thick * 2.4, Math.hypot(ax - bx, ay - by) / touch) * Math.min(1, (d * 2) / touch)
  const cax = ax - Math.cos(from) * a.r * bend, cay = ay + Math.sin(from) * a.r * bend
  const cbx = bx - Math.cos(to) * b.r * bend, cby = by - Math.sin(to) * b.r * bend
  const n = (v: number) => v.toFixed(2)
  // In der Zeichnung zeigt die Achse nach unten, deshalb das Minus
  return `M${n(ax)} ${n(-ay)}C${n(cax)} ${n(-cay)} ${n(cbx)} ${n(-cby)} ${n(bx)} ${n(-by)}L${n(-bx)} ${n(-by)}C${n(-cbx)} ${n(-cby)} ${n(-cax)} ${n(-cay)} ${n(-ax)} ${n(-ay)}Z`
}

const circle = ({ y, r }: Ball) => `M${-r} ${(-y).toFixed(2)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`

/** Die ganze Säule als eine Form. */
export function column(drops: Drop[]): string {
  const balls = [BUTTON, ...drops.map(ballOf)]
  return balls.slice(1).map((b, i) => neck(balls[i], b) + circle({ y: b.y, r: Number(b.r.toFixed(2)) })).join('')
}
