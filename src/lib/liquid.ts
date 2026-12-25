// Flüssige Tropfen: Aus einem Knopf quellen Säulen, die in einzelne Tropfen zerreißen und sich als Raster ordnen.

/** p: Weg von 0 (im Knopf) bis 1 (am Platz), v: Tempo, hot: 0 bis 1, wie sehr der Finger darauf liegt. */
export interface Drop { p: number; v: number; hot: number }
export interface Spot { x: number; y: number }
export interface Ball extends Spot { r: number }

/** Tropfen je Gruppe. Eine Gruppe steht übereinander. */
export const ROWS = 4
/** Reihe zu Reihe, mit Platz für den Namen unter jedem Tropfen. */
const PITCH = 100
/** So weit reicht ein Hals, bevor er reißt. Kleiner als der Abstand in Ruhe, damit am Ende jeder Tropfen frei ist. */
const REACH = 78
export const BUTTON: Ball = { x: 0, y: 0, r: 30 }

/** Gruppe und Reihe. Was keine ganze Gruppe füllt, krönt die mittlere. */
const seat = (i: number, count: number) => {
  const groups = Math.max(1, Math.floor(count / ROWS))
  return i < groups * ROWS ? { group: Math.floor(i / ROWS), row: i % ROWS } : { group: Math.floor(groups / 2), row: i - (groups - 1) * ROWS }
}

/** Plätze rund um die Bildschirmmitte, gemessen vom Knopf aus, y nach oben. Die erste Gruppe steht rechts, über dem Daumen. Quer gehalten stehen die Gruppen zweireihig. */
export function layout(count: number, width: number, height: number, button: number): { spots: Spot[]; cell: number } {
  const flat = height < 540
  const at = (i: number) => (flat ? { group: Math.floor(i / (ROWS / 2)), row: i % (ROWS / 2) } : seat(i, count))
  const seats = Array.from({ length: count }, (_, i) => at(i))
  const rows = Math.max(...seats.map((s) => s.row)) + 1
  const columns = Math.max(...seats.map((s) => s.group)) + 1
  const cell = Math.min(116, (width - 16) / columns)
  const pitch = Math.min(PITCH, (height - 60) / (rows + 0.6))
  return { cell, spots: seats.map(({ group, row }) => ({ x: width / 2 + ((columns - 1) / 2 - group) * cell - button, y: 104 + row * pitch })) }
}
export const newDrops = (count: number): Drop[] => Array.from({ length: count }, () => ({ p: 0, v: 0, hot: 0 }))

/** Ein Zeitschritt. Der oberste Tropfen einer Gruppe zieht vorneweg, so dehnt sich die Säule. Gibt zurück, ob alles ruht. */
export function step(drops: Drop[], open: boolean, hot: number, seconds: number): boolean {
  let still = true
  drops.forEach((d, i) => {
    const goal = open ? 1 : 0
    const { group, row } = seat(i, drops.length)
    const lead = row / (ROWS - 1)
    const pull = open ? 200 + 100 * lead - 18 * group : 420 - 120 * lead
    const drag = open ? 22 : 38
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

/** Erst steigen die Tropfen auf, dann fächern sie zur Seite. Unterwegs sind sie klein und wachsen erst oben auf volle Größe. */
export const ballOf = (d: Drop, spot: Spot): Ball => ({ x: spot.x * (d.p > 1 ? d.p : Math.max(0, d.p) ** 1.7), y: spot.y * d.p, r: 14 + 16 * Math.min(1, Math.max(0, d.p)) ** 2 + 4 * d.hot })

/** Hals zwischen zwei Kreisen. Wird mit dem Abstand dünner und reißt dann ab. */
export function neck(a: Ball, b: Ball): string {
  const d = Math.hypot(b.x - a.x, b.y - a.y)
  const touch = a.r + b.r
  if (d >= Math.max(REACH, touch) || d <= Math.abs(a.r - b.r)) return ''
  const overlap = d < touch
  const ua = overlap ? Math.acos((a.r ** 2 + d ** 2 - b.r ** 2) / (2 * a.r * d)) : 0
  const ub = overlap ? Math.acos((b.r ** 2 + d ** 2 - a.r ** 2) / (2 * b.r * d)) : 0
  const spread = Math.acos((a.r - b.r) / d)
  const thick = 0.62 * (overlap ? 1 : 1 - (d - touch) / (REACH - touch)) + 0.04
  // Gerechnet wird, als stünde b senkrecht über a, die Winkel gelten links und rechts gespiegelt
  const from = ua + (spread - ua) * thick
  const to = ub + (Math.PI - ub - spread) * thick
  const ax = Math.sin(from) * a.r, ay = Math.cos(from) * a.r
  const bx = Math.sin(to) * b.r, by = d - Math.cos(to) * b.r
  const bend = Math.min(thick * 2.4, Math.hypot(ax - bx, ay - by) / touch) * Math.min(1, (d * 2) / touch)
  const cax = ax - Math.cos(from) * a.r * bend, cay = ay + Math.sin(from) * a.r * bend
  const cbx = bx - Math.cos(to) * b.r * bend, cby = by - Math.sin(to) * b.r * bend
  // Erst hier in die echte Richtung gedreht. In der Zeichnung zeigt die Achse nach unten, deshalb das Minus.
  const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d
  const at = (x: number, y: number) => `${(a.x + x * uy + y * ux).toFixed(2)} ${(-(a.y - x * ux + y * uy)).toFixed(2)}`
  return `M${at(ax, ay)}C${at(cax, cay)} ${at(cbx, cby)} ${at(bx, by)}L${at(-bx, by)}C${at(-cbx, cby)} ${at(-cax, cay)} ${at(-ax, ay)}Z`
}

const circle = ({ x, y, r }: Ball) => `M${(x - r).toFixed(2)} ${(-y).toFixed(2)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`

/** Alles als eine Form. Jeder Tropfen hängt am nächsten darunter, der unterste einer Gruppe an der Gruppe daneben, der erste am Knopf. */
export function shape(drops: Drop[], spots: Spot[]): string {
  const balls = drops.map((d, i) => ballOf(d, spots[i]))
  const below = (i: number) => {
    const { group, row } = seat(i, balls.length)
    return i === 0 ? BUTTON : balls[row === ROWS ? group * ROWS + ROWS - 1 : row ? i - 1 : i - ROWS]
  }
  return balls.map((b, i) => neck(below(i), b) + circle({ ...b, r: Number(b.r.toFixed(2)) })).join('')
}
