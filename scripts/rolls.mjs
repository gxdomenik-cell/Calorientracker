// Zeichnet die Backwaren, für die es kein fertiges Bild gibt, im Stil der übrigen Essensbilder.
// Aufruf: npm install --no-save sharp, dann: node scripts/rolls.mjs [Zielordner]
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const out = process.argv[2] ?? 'src/assets/food'
/** Immer dieselben Zufallszahlen, damit jedes Bild gleich bleibt. */
const random = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 }
let ids = 0

/** Ein weich ausgeleuchteter Körper: Licht von links oben, warmer Schatten rechts unten. */
function body(path, [light, mid, dark], { edge = 9, turn = '', shine = 0.5, inside = '' } = {}) {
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
const ellipse = (cx, cy, rx, ry, turn = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${turn} ${cx} ${cy})"/>`
const ROUND = ellipse(84, 88, 70, 60)
const OVAL = ellipse(84, 86, 76, 50, -24)
const STICK = `<rect x="6" y="59" width="156" height="50" rx="25" transform="rotate(-38 84 84)"/>`
const LONG = `<rect x="4" y="54" width="160" height="60" rx="30" transform="rotate(-34 84 84)"/>`

const WHEAT = ['#FBD699', '#EDB266', '#CF8747'], GOLD = ['#FFD68C', '#F2AC50', '#CF7B32'], RYE = ['#C99B6B', '#A87245', '#7C4C2C'], SPELT = ['#EBC38A', '#D19A5B', '#A76D3A'],
  GRAIN = ['#D9AC75', '#B98149', '#8C5A30'], LYE = ['#C9743A', '#A04C20', '#6F2D12'], CRUMB = '#FFF1D2'

/** Streut Körner in eine Ellipse, mit Abstand zueinander. */
function seeds(n, draw, { cx = 84, cy = 80, rx = 52, ry = 40, turn = 0, gap = 11, seed = 7 } = {}) {
  const next = random(seed), list = []
  for (let tries = 0; list.length < n && tries < 4000; tries++) {
    const a = next() * Math.PI * 2, r = Math.sqrt(next()), t = (turn * Math.PI) / 180
    const [u, v] = [Math.cos(a) * r * rx, Math.sin(a) * r * ry]
    const p = [cx + u * Math.cos(t) - v * Math.sin(t), cy + u * Math.sin(t) + v * Math.cos(t)]
    if (list.every(([x, y]) => Math.hypot(x - p[0], y - p[1]) > gap)) list.push([...p, next() * 180, next()])
  }
  return list.map(([x, y, a, k]) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(0)})">${draw(k)}</g>`).join('')
}
const grain = (rx, ry, fill, glow) => `<ellipse cx=".8" cy="1.6" rx="${rx}" ry="${ry}" fill="#5B2C10" opacity=".35"/><ellipse rx="${rx}" ry="${ry}" fill="${fill}"/><ellipse cx="${-rx * 0.25}" cy="${-ry * 0.3}" rx="${rx * 0.5}" ry="${ry * 0.32}" fill="${glow}" opacity=".75"/>`
const poppy = () => grain(2.1, 1.9, '#2F3345', '#8A90AA')
const sesame = () => grain(4.2, 2.5, '#FFEFC4', '#fff')
const pumpkin = () => grain(7.4, 4, '#7C9A45', '#C6D98D')
const sunflower = () => grain(6.4, 3.2, '#D9CDB2', '#fff')
const flax = () => grain(3.8, 2.1, '#8A4B25', '#D39461')
const salt = () => `<rect x="-3" y="-2.4" width="6.2" height="5" rx="1.4" fill="#7A3A16" opacity=".3" transform="translate(.8 1.4)"/><rect x="-3" y="-2.6" width="6" height="5" rx="1.4" fill="#fff"/>`
const mixed = (k) => (k < 0.3 ? pumpkin() : k < 0.55 ? sunflower() : k < 0.8 ? sesame() : flax())

/** Aufgerissene Kruste: helle Krume mit dunklem Rand. */
const cut = (d, wide = 1) => `<path d="${d}" fill="#A9622B" opacity=".55" transform="translate(1.2 2.4)"/><path d="${d}" fill="${CRUMB}"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${1.6 * wide}" opacity=".7"/>`
const lens = (x, y, w, h, turn) => { const p = `M${-w} 0C${-w * 0.45} ${-h} ${w * 0.45} ${-h} ${w} 0C${w * 0.45} ${h * 0.8} ${-w * 0.45} ${h * 0.8} ${-w} 0Z`; return `<g transform="translate(${x} ${y}) rotate(${turn})">${cut(p)}</g>` }
/** Der Stern des Kaiserbrötchens. */
const star = (tone) => [0, 72, 144, 216, 288].map((a) => `<g transform="translate(84 80) scale(1 .86) rotate(${a})"><path d="M0 0C16 -14 26 -34 12 -64" fill="none" stroke="${tone}" stroke-width="7" stroke-linecap="round" opacity=".6"/><path d="M-2 -1C13 -15 22 -34 8 -64" fill="none" stroke="#FFE9BF" stroke-width="3.4" stroke-linecap="round" opacity=".85"/></g>`).join('')
const flour = (n = 5, seed = 3) => seeds(n, (k) => `<ellipse rx="${13 + k * 12}" ry="${4 + k * 3}" fill="#fff" opacity=".38" filter="url(#tiny)"/>`, { gap: 18, rx: 44, ry: 32, seed })

const spiral = (turns, step, squash = 0.86) => { let d = ''; for (let a = 0; a <= turns * 360; a += 12) { const r = 5 + (a / 360) * step, t = (a * Math.PI) / 180; d += `${a ? 'L' : 'M'}${(84 + Math.cos(t) * r).toFixed(1)} ${(84 + Math.sin(t) * r * squash).toFixed(1)}` } return d }
const swirl = (colors, fill, top = '') => body(ROUND, colors, { inside: `<path d="${spiral(2.75, 20)}" fill="none" stroke="${fill}" stroke-width="8.5" stroke-linecap="round" opacity=".9"/><path d="${spiral(2.7, 20)}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".32" transform="translate(-4 -5)"/>${top}` })
const icing = (d) => `<path d="${d}" fill="none" stroke="#D9A7A0" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity=".5" transform="translate(1 2.4)"/><path d="${d}" fill="none" stroke="#FFFDF8" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`
const TRI = '<path d="M84 22C90 22 95 25 99 31L150 118C157 131 150 142 136 142H32C18 142 11 131 18 118L69 31C73 25 78 22 84 22Z"/>'
const layers = (tone) => [34, 52, 70, 88].map((x) => `<path d="M${x} 150C${x + 6} 110 ${x + 22} 62 ${x + 46} 20" fill="none" stroke="${tone}" stroke-width="3.6" opacity=".55"/>`).join('')
const ball = (x, y, r) => body(ellipse(x, y, r, r * 0.94), ['#F3BE73', '#D58B3F', '#A45A22'], { edge: 7, shine: 0.35 }) + `<g>${seeds(16, () => '<rect x="-1.7" y="-1.7" width="3.4" height="3.4" rx=".9" fill="#fff" opacity=".9"/>', { cx: x - 2, cy: y - 4, rx: r * 0.75, ry: r * 0.66, gap: 7, seed: Math.round(x) })}</g>`

const ART = {
  broetchen: () => body(OVAL, WHEAT, { inside: lens(82, 78, 58, 14, -24) }),
  kaiser: () => body(ROUND, WHEAT, { inside: star('#B9702F') }),
  mohnbroetchen: () => body(ROUND, WHEAT, { inside: star('#B9702F') + seeds(120, poppy, { gap: 5.6, rx: 58, ry: 46 }) }),
  sesambroetchen: () => body(ROUND, GOLD, { inside: seeds(52, sesame, { gap: 10.5, rx: 57, ry: 45 }) }),
  kuerbiskern: () => body(OVAL, SPELT, { inside: seeds(26, pumpkin, { gap: 15, rx: 62, ry: 34, turn: -24, cy: 82 }) }),
  sonnenblume: () => body(OVAL, SPELT, { inside: seeds(34, sunflower, { gap: 12.5, rx: 62, ry: 34, turn: -24, cy: 82, seed: 11 }) }),
  koerner: () => body(ROUND, GRAIN, { inside: seeds(44, mixed, { gap: 12, rx: 58, ry: 46, seed: 5 }) }),
  roggen: () => body(ROUND, RYE, { shine: 0.3, inside: lens(70, 78, 34, 7, -58) + lens(98, 82, 34, 7, -58) + flour(7) }),
  dinkel: () => body(OVAL, SPELT, { inside: lens(82, 78, 52, 11, -24) + flour(5, 9) }),
  vollkorn: () => body(ROUND, GRAIN, { shine: 0.35, inside: lens(84, 78, 50, 11, -18) + seeds(20, flax, { gap: 15, rx: 58, ry: 46, seed: 21 }) }),
  laugenbroetchen: () => body(ROUND, LYE, { shine: 0.42, inside: lens(84, 74, 40, 8, -40) + lens(84, 74, 40, 8, 42) + seeds(13, salt, { gap: 19, rx: 58, ry: 46, seed: 4 }) }),
  laugenstange: () => body(LONG, LYE, { shine: 0.42, inside: [-42, 0, 42].map((d) => lens(84 + d * 0.83, 82 - d * 0.56, 21, 8, -78)).join('') + seeds(13, salt, { gap: 15, rx: 68, ry: 17, turn: -34, cy: 84, seed: 31 }) }),
  laugenecke: () => body(TRI, LYE, { shine: 0.4, inside: layers('#F2B26B') + seeds(14, () => salt(), { cx: 84, cy: 100, rx: 42, ry: 34, gap: 15, seed: 2 }) }),
  kaesebroetchen: () => body(OVAL, WHEAT, { inside: `<g transform="rotate(-24 84 82)"><path d="M22 76C30 48 60 42 86 44C118 44 142 52 148 76C150 88 138 86 134 94C130 106 120 104 116 94C110 88 102 92 98 102C94 114 82 112 80 100C76 90 66 92 62 100C56 108 46 104 44 94C40 86 20 90 22 76Z" fill="#E89A2C" opacity=".5" transform="translate(1 4)"/><path d="M22 76C30 48 60 42 86 44C118 44 142 52 148 76C150 88 138 86 134 94C130 106 120 104 116 94C110 88 102 92 98 102C94 114 82 112 80 100C76 90 66 92 62 100C56 108 46 104 44 94C40 86 20 90 22 76Z" fill="#FFD257"/><path d="M36 68C50 54 74 52 96 53" fill="none" stroke="#FFF3BF" stroke-width="6" stroke-linecap="round" filter="url(#tiny)"/></g>` + seeds(10, (k) => `<ellipse rx="${4 + k * 4}" ry="${3 + k * 2}" fill="#DB8420" opacity=".6"/>`, { gap: 18, rx: 48, ry: 17, turn: -24, cy: 72 }) }),
  zwiebelbroetchen: () => body(ROUND, WHEAT, { inside: seeds(20, (k) => `<path d="M-9 3C-6 -6 5 -7 9 1" fill="none" stroke="#8A4A1C" stroke-width="4.6" stroke-linecap="round" opacity=".45" transform="translate(1 1.8)"/><path d="M-9 3C-6 -6 5 -7 9 1" fill="none" stroke="${k < 0.5 ? '#F7DFA6' : '#C98338'}" stroke-width="3.8" stroke-linecap="round"/>`, { gap: 17, rx: 56, ry: 44, seed: 19 }) }),
  milchbroetchen: () => body(OVAL, GOLD, { shine: 0.75, inside: [-40, -13, 14, 41].map((d) => `<path d="M${84 + d - 6} ${116 - d * 0.45}C${84 + d - 12} ${96 - d * 0.45} ${84 + d - 2} ${66 - d * 0.45} ${84 + d + 10} ${50 - d * 0.45}" fill="none" stroke="#C8762E" stroke-width="4" stroke-linecap="round" opacity=".55"/>`).join('') }),
  rosinenbroetchen: () => body(ROUND, GOLD, { shine: 0.7, inside: seeds(12, () => grain(6.4, 4.8, '#4B2436', '#A36E88'), { gap: 24, rx: 54, ry: 42, seed: 13 }) }),
  schokobroetchen: () => body(OVAL, GOLD, { shine: 0.7, inside: seeds(18, () => '<path d="M-5 3.6L0 -5L5 3.6Z" fill="#4A2413" stroke="#4A2413" stroke-width="3" stroke-linejoin="round"/><path d="M-2 0L0 -3.4" stroke="#B27A58" stroke-width="1.8" stroke-linecap="round"/>', { gap: 18, rx: 62, ry: 34, turn: -24, seed: 17 }) }),
  schnecke: () => swirl(GOLD, '#8A4A1F', icing('M34 74L58 58L62 92L92 48L96 110L124 66L132 92')),
  nussschnecke: () => swirl(GOLD, '#7A431F', seeds(24, () => grain(5, 3.6, '#E4B778', '#FFF0D0'), { gap: 14, rx: 56, ry: 46, seed: 6 })),
  mohnschnecke: () => swirl(GOLD, '#30303F', icing('M40 66L70 60M84 118L122 104M100 54L128 70')),
  puddingschnecke: () => swirl(GOLD, '#D98F39', `<ellipse cx="84" cy="82" rx="34" ry="28" fill="#D9921F" opacity=".5"/><ellipse cx="83" cy="79" rx="33" ry="27" fill="#FFE07A"/><ellipse cx="74" cy="70" rx="14" ry="8" fill="#FFF8D6" opacity=".9" filter="url(#tiny)"/>`),
  franzbroetchen: () => body('<path d="M16 88C16 60 44 42 84 42C124 42 152 60 152 88C152 114 124 132 84 132C44 132 16 114 16 88Z"/>', ['#F6BC6E', '#D98D40', '#A65A21'], { inside: [-1, 1].flatMap((side) => [18, 33, 48].map((r) => { const x = 84 + side * 62, d = `M${x + side * 8} ${88 - r * 0.92}C${x - side * r * 1.05} ${88 - r * 0.8} ${x - side * r * 1.05} ${88 + r * 0.8} ${x + side * 8} ${88 + r * 0.92}`; return `<path d="${d}" fill="none" stroke="#6A3011" stroke-width="6" opacity=".85"/><path d="${d}" fill="none" stroke="#FFE0A8" stroke-width="2.4" opacity=".75" transform="translate(${-side * 4} -2)"/>` })).join('') + '<path d="M84 40C78 66 78 110 84 134" fill="none" stroke="#8A451A" stroke-width="13" opacity=".55" filter="url(#tiny)"/><path d="M80 46C75 70 75 106 80 128" fill="none" stroke="#FFDFA3" stroke-width="3" opacity=".7"/>' + seeds(26, () => '<rect x="-1.6" y="-1.6" width="3.2" height="3.2" rx=".9" fill="#fff" opacity=".85"/>', { cy: 88, gap: 12, rx: 58, ry: 36, seed: 5 }) }),
  berliner: () => body(ellipse(84, 90, 68, 56), ['#EDB063', '#CC7F36', '#9A4F1E'], { shine: 0.3, inside: `<path d="M8 96C40 112 128 112 160 96V108C128 124 40 124 8 108Z" fill="#FFE3AC"/><path d="M20 72C34 40 62 34 86 34C112 34 138 44 148 74C132 66 122 82 108 74C96 66 88 82 74 74C60 66 50 84 38 74C30 70 26 70 20 72Z" fill="#fff" opacity=".93"/><circle cx="128" cy="98" r="8" fill="#D62F45"/><circle cx="125.500" cy="95" r="2.600" fill="#FF9DA8"/>` }),
  amerikaner: () => body(ellipse(84, 96, 72, 46), GOLD, { inside: '' }) + body(ellipse(84, 84, 66, 38), ['#FFFFFF', '#FBF6F2', '#E8D6D2'], { edge: 6, shine: 0.9, inside: '<ellipse cx="62" cy="70" rx="26" ry="9" fill="#fff" filter="url(#tiny)"/>' }),
  quarkbaellchen: () => ball(84, 54, 36) + ball(48, 106, 36) + ball(120, 108, 36),
  apfeltasche: () => body(TRI, ['#FFD88F', '#EFA94D', '#C4742C'], { shine: 0.6, inside: layers('#B9671F') + icing('M58 112L74 78L88 116L104 82L116 118') }),
  blaetterteig: () => body(TRI, ['#FFD88F', '#EFA94D', '#C4742C'], { shine: 0.6, inside: layers('#B9671F') + seeds(26, sesame, { cx: 84, cy: 98, rx: 50, ry: 42, gap: 13, seed: 23 }) }),
  nussecke: () => body(TRI, ['#D79A58', '#B3743A', '#7F4A20'], { shine: 0.3, inside: seeds(38, (k) => (k < 0.5 ? grain(6, 4.4, '#E9BE82', '#FFF1D4') : grain(5.4, 4, '#C98B4B', '#F3CD98')), { cx: 84, cy: 96, rx: 60, ry: 48, gap: 11, seed: 9 }) + '<path d="M0 104C22 104 42 122 48 150H0Z" fill="#4A2413"/><path d="M168 104C146 104 126 122 120 150H168Z" fill="#4A2413"/><path d="M14 120C24 122 32 130 36 140" stroke="#A7704F" stroke-width="5" stroke-linecap="round" fill="none" opacity=".8" filter="url(#tiny)"/>' }),
  schweineohr: () => body('<path d="M84 134C62 126 14 108 14 70C14 40 48 28 68 46C76 52 80 58 84 66C88 58 92 52 100 46C120 28 154 40 154 70C154 108 106 126 84 134Z"/>', GOLD, { inside: ['M82 122C52 108 30 90 32 70C34 52 58 50 64 68C68 82 52 88 48 76', 'M86 122C116 108 138 90 136 70C134 52 110 50 104 68C100 82 116 88 120 76'].map((d) => `<path d="${d}" fill="none" stroke="#A85D22" stroke-width="5" stroke-linecap="round" opacity=".75"/>`).join('') + seeds(22, () => '<rect x="-1.6" y="-1.6" width="3.200" height="3.200" rx=".9" fill="#fff" opacity=".9"/>', { gap: 13, rx: 58, ry: 36, seed: 3 }) }),
  muffin: () => body('<path d="M40 86H128L118 142C117 147 113 150 108 150H60C55 150 51 147 50 142Z"/>', ['#F7B9A4', '#E88D79', '#BD5C52'], { edge: 6, inside: [58, 76, 92, 110].map((x) => `<path d="M${x} 88L${x + (84 - x) * 0.14} 150" stroke="#A94B45" stroke-width="3" opacity=".5"/>`).join('') }) + body('<path d="M28 82C24 62 40 54 46 50C50 28 70 20 84 20C102 20 118 28 122 50C130 54 144 62 140 82C138 96 126 98 116 94C106 102 94 102 84 96C74 102 62 102 52 94C42 98 30 96 28 82Z"/>', ['#C78451', '#9C5A30', '#6C3719'], { shine: 0.35, inside: seeds(12, () => grain(5.4, 4.4, '#3F1D0E', '#94644A'), { cx: 84, cy: 60, rx: 44, ry: 28, gap: 19, seed: 14 }) }),
  belegt: () => body(ellipse(84, 116, 70, 30), WHEAT, {}) + body('<path d="M8 98C16 84 26 100 36 92C48 84 56 100 68 94C82 86 92 102 106 94C118 86 130 100 142 90C152 84 162 92 160 102C152 118 120 122 84 122C46 122 14 116 8 98Z"/>', ['#C6E27F', '#8DBB48', '#5A8A2C'], { edge: 5 }) + body('<path d="M16 88C44 80 124 80 152 88C158 98 146 100 138 98C116 110 52 110 30 98C22 100 10 98 16 88Z"/>', ['#FFB9B0', '#F28B87', '#C95560'], { edge: 5 }) + body('<path d="M22 80H146L132 98L112 88L92 102L70 88L48 100Z"/>', ['#FFE888', '#FFCB45', '#E39A1E'], { edge: 4 }) + body('<path d="M14 76C12 44 46 22 84 22C122 22 156 44 154 76C152 86 130 88 84 88C38 88 16 86 14 76Z"/>', WHEAT, { inside: seeds(16, sesame, { cx: 80, cy: 48, rx: 50, ry: 20, gap: 15, seed: 12 }) }),
  pizzastange: () => body(LONG, WHEAT, { inside: `<g transform="rotate(-34 84 84)"><path d="M18 84C16 66 34 62 60 66C84 58 110 62 134 64C152 66 154 84 148 94C132 106 110 98 88 104C60 104 40 106 28 100C20 98 18 92 18 84Z" fill="#E23F2E"/><path d="M26 84C26 72 44 70 66 72C88 66 112 70 130 72C144 74 146 86 138 92C120 98 104 92 86 96C62 96 42 98 34 94C28 92 26 88 26 84Z" fill="#FFD257"/>${[[48, 82], [84, 80], [120, 82]].map(([x, y]) => `<ellipse cx="${x + 1}" cy="${y + 2}" rx="12" ry="9.500" fill="#8E1F1B" opacity=".4"/><ellipse cx="${x}" cy="${y}" rx="12" ry="9.500" fill="#D93B35"/><ellipse cx="${x - 3}" cy="${y - 3}" rx="5" ry="2.600" fill="#FF9A8B" opacity=".8"/>`).join('')}</g>` }),
}

await mkdir(out, { recursive: true })
await Promise.all(Object.entries(ART).map(async ([name, draw]) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="672" height="672" viewBox="0 0 168 168"><defs><filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter><filter id="tiny" x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="2"/></filter></defs>${draw()}</svg>`
  await sharp(Buffer.from(svg)).resize(168, 168).webp({ quality: 80, alphaQuality: 85, effort: 6 }).toFile(`${out}/${name}.webp`)
}))
console.log(`${Object.keys(ART).length} Bilder`)
