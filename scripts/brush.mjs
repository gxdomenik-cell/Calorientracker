// Pinsel für die gezeichneten Essensbilder. Benutzt von rolls.mjs und snacks.mjs.
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

/** Immer dieselben Zufallszahlen, damit jedes Bild gleich bleibt. */
export const random = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 }
let ids = 0

/** Ein weich ausgeleuchteter Körper: Licht von links oben, warmer Schatten rechts unten. */
export function body(path, [light, mid, dark], { edge = 9, turn = '', shine = 0.5, inside = '' } = {}) {
  const id = `b${ids++}`
  return `<defs>
    <radialGradient id="${id}" cx=".36" cy=".26" r=".86"><stop offset="0" stop-color="${light}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
    <clipPath id="${id}c">${path}</clipPath></defs>
  <g transform="${turn}">
    <g fill="url(#${id})">${path}</g>
    <g clip-path="url(#${id}c)">
      <g fill="none" stroke="${dark}" stroke-width="${edge * 2}" opacity=".55" filter="url(#soft)" transform="translate(-3 -5)">${path}</g>
      <g fill="none" stroke="#F0846A" stroke-width="${edge}" opacity=".4" filter="url(#soft)" transform="translate(-1 -1)">${path}</g>
      <g fill="none" stroke="#fff" stroke-width="${edge * 0.8}" opacity="${shine}" filter="url(#soft)" transform="translate(5 6)">${path}</g>
      ${inside}
    </g>
  </g>`
}
export const ellipse = (cx, cy, rx, ry, turn = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${turn} ${cx} ${cy})"/>`
/** Streut Körner in eine Ellipse, mit Abstand zueinander. */
export function seeds(n, draw, { cx = 84, cy = 80, rx = 52, ry = 40, turn = 0, gap = 11, seed = 7 } = {}) {
  const next = random(seed), list = []
  for (let tries = 0; list.length < n && tries < 4000; tries++) {
    const a = next() * Math.PI * 2, r = Math.sqrt(next()), t = (turn * Math.PI) / 180
    const [u, v] = [Math.cos(a) * r * rx, Math.sin(a) * r * ry]
    const p = [cx + u * Math.cos(t) - v * Math.sin(t), cy + u * Math.sin(t) + v * Math.cos(t)]
    if (list.every(([x, y]) => Math.hypot(x - p[0], y - p[1]) > gap)) list.push([...p, next() * 180, next()])
  }
  return list.map(([x, y, a, k]) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(0)})">${draw(k)}</g>`).join('')
}
export const grain = (rx, ry, fill, glow) => `<ellipse cx=".8" cy="1.6" rx="${rx}" ry="${ry}" fill="#5B2C10" opacity=".35"/><ellipse rx="${rx}" ry="${ry}" fill="${fill}"/><ellipse cx="${-rx * 0.25}" cy="${-ry * 0.3}" rx="${rx * 0.5}" ry="${ry * 0.32}" fill="${glow}" opacity=".75"/>`

/** Zeichnet alle Bilder als WebP. size: Zeichenfläche, output: Pixel. */
export async function paint(art, out, size = [168, 168], output = size) {
  await mkdir(out, { recursive: true })
  const [w, h] = size, zoom = Math.max(4, (2 * output[0]) / w)
  await Promise.all(Object.entries(art).map(async ([name, draw]) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * zoom}" height="${h * zoom}" viewBox="0 0 ${w} ${h}"><defs><filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter><filter id="tiny" x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="2"/></filter></defs>${draw()}</svg>`
    await sharp(Buffer.from(svg)).resize(...output).webp({ quality: 80, alphaQuality: 85, effort: 6 }).toFile(`${out}/${name}.webp`).catch((e) => { throw new Error(`${name}: ${e.message}`) })
  }))
  console.log(`${Object.keys(art).length} Bilder`)
}
