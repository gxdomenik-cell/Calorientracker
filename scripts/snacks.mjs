// Zeichnet Getränke, Imbiss und die Zutaten des Baukastens im Stil der übrigen Essensbilder.
// Aufruf: npm install --no-save sharp, dann: node scripts/snacks.mjs [Zielordner]
import { body, ellipse, grain, paint, seeds } from './brush.mjs'

let ids = 0
const line = (d, stroke, width, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`
const sesame = () => grain(4.2, 2.5, '#FFEFC4', '#fff')

/* ---------- Gläser, Tassen, Dosen ---------- */

/** Umriss, Mitte des Rands, halbe Breite oben, Rand oben, Boden. */
const SHAPES = {
  tumbler: { d: 'M40 20H128L117 142C116 149 111 152 104 152H64C57 152 52 149 51 142Z', cx: 84, rx: 44, top: 20, bottom: 148 },
  tall: { d: 'M50 10H118L111 146C110 152 106 155 100 155H68C62 155 58 152 57 146Z', cx: 84, rx: 34, top: 10, bottom: 151 },
  weizen: { d: 'M46 10H122C126 44 112 66 106 96C103 114 108 136 110 148C111 153 107 156 101 156H67C61 156 57 153 58 148C60 136 65 114 62 96C56 66 42 44 46 10Z', cx: 84, rx: 38, top: 10, bottom: 152 },
  stange: { d: 'M58 8H110L106 150C106 154 103 156 99 156H69C65 156 62 154 62 150Z', cx: 84, rx: 26, top: 8, bottom: 152 },
  tulip: { d: 'M44 14H124C130 52 122 90 91 99V138C108 140 118 144 118 150C118 155 103 157 84 157C65 157 50 155 50 150C50 144 60 140 77 138V99C46 90 38 52 44 14Z', cx: 84, rx: 40, top: 14, bottom: 94, stem: true },
  wine: { d: 'M50 12H118C128 52 118 84 90 90V136C106 139 114 144 114 149C114 154 101 156 84 156C67 156 54 154 54 149C54 144 62 139 78 136V90C50 84 40 52 50 12Z', cx: 84, rx: 34, top: 12, bottom: 88, stem: true },
  flute: { d: 'M62 6H106C112 48 104 86 88 94V138C102 141 108 145 108 150C108 154 98 156 84 156C70 156 60 154 60 150C60 145 66 141 80 138V94C64 86 56 48 62 6Z', cx: 84, rx: 22, top: 6, bottom: 92, stem: true },
}
const cube = (x, y, turn, size = 26) => `<g transform="translate(${x} ${y}) rotate(${turn})"><rect x="${-size / 2}" y="${-size / 2}" width="${size}" height="${size}" rx="6" fill="#fff" opacity=".34"/><rect x="${-size / 2 + 2}" y="${-size / 2 + 2}" width="${size - 4}" height="${size - 4}" rx="5" fill="none" stroke="#fff" stroke-width="2.4" opacity=".75"/><path d="M${-size / 2 + 6} ${size / 2 - 9}L${size / 2 - 9} ${-size / 2 + 6}" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/></g>`
const slice = (x, y, r, skin, flesh, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})"><circle r="${r}" fill="${skin}"/><circle r="${r * 0.86}" fill="#FFF7DC"/>${[0, 60, 120, 180, 240, 300].map((a) => `<path d="M0 0L${r * 0.74} ${-r * 0.32}A${r * 0.8} ${r * 0.8} 0 0 1 ${r * 0.74} ${r * 0.32}Z" transform="rotate(${a}) translate(${r * 0.05} 0)" fill="${flesh}"/>`).join('')}<path d="M${-r * 0.6} ${-r * 0.6}A${r * 0.85} ${r * 0.85} 0 0 1 ${r * 0.1} ${-r * 0.84}" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/></g>`
const LEMON = ['#F6C324', '#FFE05C'], LIME = ['#6FAE2C', '#B9DE6A'], ORANGE = ['#F08A1D', '#FFB44C']
const mint = (x, y) => [[-24, 0], [18, -4], [-4, -26]].map(([a, turn]) => `<g transform="translate(${x + a * 0.45} ${y + turn * 0.4}) rotate(${a * 1.7})"><path d="M0 4C-12 -4 -12 -18 0 -26C12 -18 12 -4 0 4Z" fill="#4E9A34"/><path d="M0 2V-20" stroke="#A9DA7E" stroke-width="2" stroke-linecap="round"/></g>`).join('')
const straw = (x1, y1, x2, y2, color) => line(`M${x1} ${y1}L${x2} ${y2}`, '#0003', 9, 'transform="translate(1.500 1)"') + line(`M${x1} ${y1}L${x2} ${y2}`, '#fff', 8) + `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${color}" stroke-width="8" stroke-dasharray="7 11"/>`

/** colors: oben, Mitte, unten. foam: Höhe des Schaums. */
function glass(shape, colors, { level = 24, foam = 0, foamColor = '#FFFBEF', inside = '', back = '', front = '', bubbles = 0 } = {}) {
  const { d, cx, rx, top, bottom, stem } = SHAPES[shape], id = `g${ids++}`
  const y = top + level, near = rx * (1 - (level / (bottom - top)) * 0.14)
  const dots = Array.from({ length: bubbles }, (_, i) => `<circle cx="${cx + Math.sin(i * 2.4) * rx * 0.62}" cy="${y + 14 + ((i * 37) % (bottom - y - 22))}" r="${1.8 + (i % 3) * 0.8}" fill="#fff" opacity=".6"/>`).join('')
  return `${back}<defs><linearGradient id="${id}" x1="0" y1="${y}" x2="0" y2="${bottom}" gradientUnits="userSpaceOnUse">${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>
    <clipPath id="${id}c"><path d="${d}"/></clipPath>
    <linearGradient id="${id}s" x1="${cx - rx}" x2="${cx + rx}" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#20323A" stop-opacity=".34"/><stop offset=".16" stop-color="#fff" stop-opacity=".5"/><stop offset=".34" stop-color="#fff" stop-opacity=".04"/><stop offset=".74" stop-color="#1C2C34" stop-opacity=".02"/><stop offset="1" stop-color="#1C2C34" stop-opacity=".36"/></linearGradient></defs>
  <path d="${d}" fill="#D9EAF1" opacity=".72"/>
  <g clip-path="url(#${id}c)">
    <rect x="0" y="${y}" width="168" height="${bottom - y}" fill="url(#${id})"/>${stem ? '' : `<rect x="0" y="${bottom}" width="168" height="20" fill="#F4FBFE" opacity=".8"/>`}
    <ellipse cx="${cx}" cy="${y}" rx="${near}" ry="7" fill="${foam ? foamColor : colors[0]}"/>${foam ? '' : `<ellipse cx="${cx}" cy="${y}" rx="${near * 0.9}" ry="4.600" fill="#fff" opacity=".35"/>`}
    ${dots}${inside}
    ${foam ? `<rect x="0" y="${y - foam}" width="168" height="${foam + 4}" fill="${foamColor}"/>${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${cx - rx + 6 + i * ((rx * 2 - 10) / 5)}" cy="${y + 3}" r="${5.5 + (i % 2) * 2}" fill="${foamColor}"/>`).join('')}<rect x="0" y="${y - foam}" width="168" height="${foam + 6}" fill="#E9C98A" opacity=".16"/>` : ''}
    <path d="${d}" fill="url(#${id}s)"/>
  </g>
  ${foam ? `<ellipse cx="${cx}" cy="${y - foam}" rx="${near + 1}" ry="8" fill="${foamColor}"/>${[-0.6, -0.15, 0.35, 0.7].map((k, i) => `<circle cx="${cx + near * k}" cy="${y - foam - 1 - (i % 2) * 3}" r="${9 + (i % 2) * 3}" fill="${foamColor}"/>`).join('')}<ellipse cx="${cx - near * 0.3}" cy="${y - foam - 5}" rx="${near * 0.4}" ry="4" fill="#fff"/>` : ''}
  <path d="${d}" fill="none" stroke="#9DB7C2" stroke-width="2.600" opacity=".7"/>
  <ellipse cx="${cx}" cy="${top}" rx="${rx}" ry="6" fill="none" stroke="#fff" stroke-width="2.600" opacity="${foam ? 0 : 0.95}"/>
  ${line(`M${cx - rx * 0.72} ${top + 22}L${cx - rx * 0.62} ${top + (bottom - top) * 0.62}`, '#fff', 6, 'opacity=".75"')}${front}`
}
/** Platz für Strohhalm, Minze und Obst über dem Glas. */
const lower = (art) => `<g transform="translate(8 20) scale(.88)">${art}</g>`
const cold = (colors, more = {}) => lower(glass('tumbler', colors, { bubbles: 8, ...more, inside: cube(64, 62, -14) + cube(98, 70, 16) + cube(76, 96, 30, 24) + (more.inside ?? '') }))

const cup = (inner, { body: tone = ['#FFFFFF', '#F3F1EC', '#CFCBC2'], w = 1 } = {}) => {
  const [x0, x1] = [84 - 52 * w, 84 + 52 * w]
  return `${body(ellipse(84, 142, 72 * w, 14), ['#FFFFFF', '#EFECE6', '#C6C1B7'], { edge: 4 })}
  <path d="M${x1 - 6} 66C${x1 + 30} 60 ${x1 + 28} 108 ${x1 - 12} 106" fill="none" stroke="#CFCBC2" stroke-width="13" stroke-linecap="round"/><path d="M${x1 - 6} 65C${x1 + 28} 59 ${x1 + 26} 105 ${x1 - 12} 104" fill="none" stroke="#FBFAF7" stroke-width="8" stroke-linecap="round"/>
  ${body(`<path d="M${x0} 52H${x1}C${x1} 100 ${x1 - 14} 140 84 140C${x0 + 14} 140 ${x0} 100 ${x0} 52Z"/>`, tone, { edge: 7, shine: 0.8 })}
  <ellipse cx="84" cy="52" rx="${52 * w}" ry="${17 * w}" fill="#fff"/><ellipse cx="84" cy="53" rx="${47 * w}" ry="${14 * w}" fill="#8D867A" opacity=".35"/>${inner}`
}
/** Dose mit Blitz, ohne Marke. */
const can = (tone, mark, top = '#E9EEF0') => { const id = `d${ids++}`; return `<defs><linearGradient id="${id}"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".18" stop-color="#fff" stop-opacity=".52"/><stop offset=".34" stop-color="#fff" stop-opacity=".06"/><stop offset=".72" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient><clipPath id="${id}c"><path d="M44 30C44 23 50 20 53 14H115C118 20 124 23 124 30V138C124 145 118 148 115 153H53C50 148 44 145 44 138Z"/></clipPath></defs>
  <ellipse cx="84" cy="156" rx="38" ry="6" fill="#0C1108" opacity=".22"/><g clip-path="url(#${id}c)"><rect width="168" height="168" fill="${tone}"/><path d="M36 122C60 106 78 136 104 120S130 112 136 118V170H36Z" fill="${mark}" opacity=".55"/><path d="M92 42L60 92H82L74 126L110 74H87Z" fill="${mark}"/><rect y="146" width="168" height="10" fill="#C3CCD1"/><rect width="168" height="168" fill="url(#${id})"/></g>
  <ellipse cx="84" cy="14" rx="31" ry="6" fill="${top}"/><ellipse cx="84" cy="14.500" rx="26" ry="4.200" fill="#A9B4BA"/><ellipse cx="88" cy="14" rx="9" ry="2" fill="#F3F6F7"/>` }

/* ---------- Imbiss ---------- */

const BUN = ['#FFD68C', '#F0A94E', '#C97631']
const patty = (y, tone = ['#A8663F', '#7E4526', '#512813'], h = 20) => body(`<rect x="14" y="${y}" width="140" height="${h}" rx="${h / 2}"/>`, tone, { edge: 4, shine: 0.25 })
const leaf = (y) => body(`<path d="M8 ${y + 6}C18 ${y - 6} 28 ${y + 10} 40 ${y + 2}C52 ${y - 6} 60 ${y + 10} 74 ${y + 3}C88 ${y - 5} 98 ${y + 10} 112 ${y + 2}C124 ${y - 5} 136 ${y + 9} 148 ${y}C158 ${y - 5} 166 ${y + 6} 158 ${y + 13}C140 ${y + 22} 28 ${y + 22} 10 ${y + 14}C4 ${y + 12} 4 ${y + 9} 8 ${y + 6}Z"/>`, ['#C6E27F', '#8DBB48', '#5A8A2C'], { edge: 4 })
const melted = (y) => `<path d="M14 ${y}H154L140 ${y + 6}L122 ${y + 19}L104 ${y + 6}H70L54 ${y + 16}L40 ${y + 6}Z" fill="#D98A12" opacity=".5" transform="translate(0 3)"/><path d="M14 ${y}H154L140 ${y + 6}L122 ${y + 19}L104 ${y + 6}H70L54 ${y + 16}L40 ${y + 6}Z" fill="#FFC73A"/>${line(`M24 ${y + 2}H92`, '#FFEDA8', 3)}`
const redRow = (y) => body(`<rect x="18" y="${y}" width="132" height="11" rx="5.500"/>`, ['#FF8A78', '#E2483B', '#A8261F'], { edge: 3 })
const crown = (y, h = 56) => body(`<path d="M14 ${y + h}C10 ${y + h * 0.35} 46 ${y} 84 ${y}C122 ${y} 158 ${y + h * 0.35} 154 ${y + h}C152 ${y + h + 8} 16 ${y + h + 8} 14 ${y + h}Z"/>`, BUN, { inside: seeds(18, sesame, { cx: 80, cy: y + h * 0.42, rx: 50, ry: h * 0.32, gap: 14, seed: 12 }) })
const heel = (y) => body(`<path d="M14 ${y}H154C156 ${y + 20} 144 ${y + 26} 130 ${y + 26}H38C24 ${y + 26} 12 ${y + 20} 14 ${y}Z"/>`, BUN, { edge: 6 })
const crisp = ['#FFD37A', '#E39A35', '#A9611B']
const crumbs = (cx, cy, rx, ry, seed) => seeds(26, (k) => `<ellipse rx="${2 + k * 2}" ry="${1.6 + k}" fill="${k < 0.5 ? '#FFE3A1' : '#B9691F'}" opacity=".7"/>`, { cx, cy, rx, ry, gap: 6, seed })
const nugget = (x, y, turn, seed) => `<g transform="rotate(${turn} ${x} ${y})">${body(`<path d="M${x - 34} ${y}C${x - 36} ${y - 20} ${x - 14} ${y - 26} ${x + 4} ${y - 23}C${x + 26} ${y - 24} ${x + 38} ${y - 8} ${x + 34} ${y + 8}C${x + 30} ${y + 24} ${x + 8} ${y + 24} ${x - 8} ${y + 22}C${x - 26} ${y + 22} ${x - 34} ${y + 14} ${x - 34} ${y}Z"/>`, crisp, { edge: 6, shine: 0.4, inside: crumbs(x, y, 28, 18, seed) })}</g>`
const ring = (x, y, r, seed) => `<ellipse cx="${x + 1}" cy="${y + 4}" rx="${r}" ry="${r * 0.82}" fill="none" stroke="#7A3F10" stroke-width="20" opacity=".3"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.82}" fill="none" stroke="#B96F22" stroke-width="20"/><ellipse cx="${x - 0.8}" cy="${y - 1.4}" rx="${r}" ry="${r * 0.82}" fill="none" stroke="#EDAB47" stroke-width="15"/>${Array.from({ length: 30 }, (_, i) => { const a = i * 2.399 + seed, k = r + Math.sin(i * 5) * 6; return `<circle cx="${(x + Math.cos(a) * k).toFixed(1)}" cy="${(y + Math.sin(a) * k * 0.82).toFixed(1)}" r="${2 + (i % 3) * 0.7}" fill="${i % 3 ? '#FFE3A1' : '#B9691F'}" opacity=".75"/>` }).join('')}`
const roll = (x, y, turn) => `<g transform="rotate(${turn} ${x} ${y})">${body(`<rect x="${x - 58}" y="${y - 17}" width="116" height="34" rx="14"/>`, ['#FFDB8C', '#EBA845', '#B96F22'], { edge: 6, inside: [-34, -8, 20, 44].map((a) => line(`M${x + a} ${y - 20}L${x + a - 12} ${y + 20}`, '#B96A1E', 2.6, 'opacity=".5"')).join('') })}</g>`
const falafel = (x, y, r, seed) => body(ellipse(x, y, r, r * 0.92), ['#C98F4A', '#9A5F27', '#643713'], { edge: 6, shine: 0.28, inside: seeds(22, (k) => `<ellipse rx="${2 + k * 1.6}" ry="1.700" fill="${k < 0.35 ? '#8FB350' : k < 0.7 ? '#E3B871' : '#5B3010'}" opacity=".85"/>`, { cx: x, cy: y, rx: r * 0.8, ry: r * 0.72, gap: 6, seed }) })
const tray = (y = 92) => body(`<path d="M6 ${y}H162L146 ${y + 54}C145 ${y + 60} 140 ${y + 63} 134 ${y + 63}H34C28 ${y + 63} 23 ${y + 60} 22 ${y + 54}Z"/>`, ['#FFFFFF', '#F6EFE4', '#D8CAB4'], { edge: 5, inside: [26, 54, 82, 110, 138].map((x) => `<path d="M${x} ${y}L${x + (84 - x) * 0.1} ${y + 70}" stroke="#E2473C" stroke-width="10" opacity=".92"/>`).join('') })
const wurst = (x, y) => body(ellipse(x, y, 17, 14, -12), ['#E9A07A', '#B95B3A', '#7A2F1B'], { edge: 4, shine: 0.4 })
/** Fleischstreifen vom Spieß. */
const shreds = (n, tones, box, seed = 3) => seeds(n, (k) => `<path d="M-17 2C-12 -7 10 -8 17 -1C12 6 -10 7 -17 2Z" fill="#4A2110" opacity=".35" transform="translate(1.500 3)"/><path d="M-17 2C-12 -7 10 -8 17 -1C12 6 -10 7 -17 2Z" fill="${tones[Math.floor(k * tones.length)]}"/><path d="M-10 -1.500C-4 -5 6 -5 11 -2.500" stroke="#FFD9AE" stroke-width="2" fill="none" stroke-linecap="round" opacity=".55"/>`, { gap: 12, seed, ...box })
/** Belegtes Baguette von der Seite. */
const longRoll = (filling) => `<g transform="rotate(-9 84 84) translate(0 2)">
  ${body('<path d="M8 98H160C163 120 146 130 128 130H40C22 130 5 120 8 98Z"/>', BUN, { edge: 6 })}
  ${body('<path d="M4 92C14 84 22 98 34 92C46 86 54 100 68 93C82 86 92 100 106 93C118 86 128 99 140 92C152 86 164 92 160 102C142 112 24 112 8 104C2 100 0 95 4 92Z"/>', ['#C6E27F', '#8DBB48', '#5A8A2C'], { edge: 4 })}
  <path d="M10 88H158L146 98H132L122 106L110 97H72L60 107L48 97H22Z" fill="#D98A12" opacity=".5" transform="translate(0 3)"/><path d="M10 88H158L146 98H132L122 106L110 97H72L60 107L48 97H22Z" fill="#FFC73A"/>
  ${filling}
  ${body('<path d="M6 80C2 48 38 34 84 34C130 34 166 48 162 80C161 88 7 88 6 80Z"/>', BUN, { inside: [-46, -16, 14, 44].map((a) => line(`M${70 + a} 72C${74 + a} 58 ${82 + a} 48 ${94 + a} 42`, '#FFF1D2', 7, 'opacity=".85"')).join('') })}</g>`
/** Halber Wrap, schräg aufgeschnitten, sodass man die Füllung sieht. */
const wrapped = (x, y, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})">
  ${body('<path d="M-30 -30C-32 6 -28 40 -22 52C-14 62 14 62 22 52C28 40 32 6 30 -30Z"/>', ['#FFF3D6', '#F4D9A2', '#CDA262'], { edge: 7, inside: seeds(9, (k) => `<ellipse rx="${4 + k * 3}" ry="${3 + k}" fill="#C98F47" opacity=".55"/>`, { cx: 0, cy: 18, rx: 24, ry: 30, gap: 13 }) })}
  <ellipse cy="-31" rx="31" ry="17" fill="#CDA262"/><ellipse cy="-32" rx="30" ry="16" fill="#FFF0CC"/><ellipse cy="-32" rx="25" ry="12.500" fill="#8DBB48"/>
  ${[[-13, -33, '#E9B26A', 9], [3, -38, '#E2483B', 7], [12, -29, '#FFE6B8', 9], [-2, -26, '#FFC73A', 6], [-18, -27, '#E2483B', 5]].map(([a, b, tone, r]) => `<ellipse cx="${a + 1}" cy="${b + 1.500}" rx="${r}" ry="${r * 0.62}" fill="#3E5A18" opacity=".35"/><ellipse cx="${a}" cy="${b}" rx="${r}" ry="${r * 0.62}" fill="${tone}"/><ellipse cx="${a - r * 0.25}" cy="${b - r * 0.2}" rx="${r * 0.45}" ry="${r * 0.2}" fill="#fff" opacity=".5"/>`).join('')}</g>`
const tender = (x, y, turn, seed) => `<g transform="rotate(${turn} ${x} ${y})">${body(`<path d="M${x - 58} ${y + 2}C${x - 60} ${y - 14} ${x - 38} ${y - 20} ${x - 14} ${y - 17}C${x + 10} ${y - 22} ${x + 40} ${y - 18} ${x + 56} ${y - 8}C${x + 64} ${y + 2} ${x + 50} ${y + 14} ${x + 24} ${y + 16}C${x - 6} ${y + 22} ${x - 54} ${y + 22} ${x - 58} ${y + 2}Z"/>`, crisp, { edge: 6, shine: 0.4, inside: crumbs(x, y, 50, 14, seed) })}</g>`
const bottle = (tone, cap) => `<path d="M76 10H92L95 34H73Z" fill="${cap}"/><path d="M78 12L81 32" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/>${body('<rect x="58" y="32" width="52" height="16" rx="6"/>', [cap, cap, cap], { edge: 3, shine: 0.4 })}${body('<path d="M52 62C52 50 58 46 66 46H102C110 46 116 50 116 62V140C116 150 110 156 100 156H68C58 156 52 150 52 140Z"/>', tone, { edge: 8, shine: 0.75 })}`

const ART = {
  // Getränke
  cola: () => cold(['#7A3B1C', '#3E1A0D', '#1E0B06'], { front: straw(98, 58, 122, -2, '#E2483B') }),
  colamix: () => cold(['#C8762B', '#8A4216', '#5A260C'], { back: slice(120, 30, 24, ...ORANGE), front: straw(76, 60, 58, -2, '#F2A03A') }),
  orangenlimo: () => cold(['#FFC25A', '#FB9A23', '#EE7A0E'], { back: slice(120, 30, 24, ...ORANGE), front: straw(76, 60, 58, -2, '#4E9A34') }),
  zitronenlimo: () => cold(['#F9FFD6', '#EBF6B0', '#D3E98C'], { back: slice(120, 30, 24, ...LEMON), front: straw(76, 60, 58, -2, '#4E9A34') }),
  eistee: () => cold(['#F0B768', '#D98A35', '#B9661D'], { bubbles: 0, back: slice(120, 30, 24, ...LEMON), front: mint(52, 26) }),
  schorle: () => cold(['#FFF0A6', '#F7DA68', '#E9BC3C'], { bubbles: 12 }),
  saftglas: () => lower(glass('tumbler', ['#FFC65A', '#FFA62B', '#F48A12'], { back: slice(120, 30, 24, ...ORANGE), front: straw(76, 60, 58, -2, '#E2483B') })),
  apfelsaft: () => glass('tumbler', ['#FFE48A', '#F5C542', '#E3A220'], {}),
  smoothie: () => lower(glass('tall', ['#FFB0BE', '#F2708C', '#D84B6C'], { level: 16, front: straw(90, 40, 112, -4, '#7CC24A') })),
  milchshake: () => lower(glass('tall', ['#FFE9DD', '#F6CDB9', '#E8AF97'], { level: 20, foam: 14, foamColor: '#FFFDF8', front: straw(96, 20, 114, -6, '#E8578C') + '<circle cx="70" cy="8" r="9" fill="#D62F45"/><circle cx="67" cy="5" r="2.600" fill="#FFB3BC"/>' })),
  latte: () => glass('tall', ['#C99566', '#E9CDA8', '#F7EADA'], { level: 40, foam: 22, foamColor: '#FFF9EE' }),
  eiskaffee: () => lower(glass('tall', ['#B98457', '#8A5630', '#6A3B1D'], { level: 30, foam: 12, foamColor: '#FFFDF6', front: straw(100, 26, 118, -6, '#8A5630') + '<g transform="translate(66 14)"><circle r="17" fill="#FFF0CC"/><ellipse cx="-5" cy="-6" rx="7" ry="4" fill="#fff"/></g>' })),
  kakao: () => cup(`<ellipse cx="84" cy="54" rx="45" ry="13" fill="#7B4526"/><ellipse cx="84" cy="51" rx="30" ry="10" fill="#FFF9F0"/><ellipse cx="76" cy="47" rx="14" ry="6" fill="#fff"/>${seeds(12, () => '<ellipse rx="2.400" ry="1.200" fill="#6A3719"/>', { cx: 84, cy: 50, rx: 26, ry: 7, gap: 5 })}`, { body: ['#FFD7A3', '#EFA35B', '#B96A2B'] }),
  espresso: () => cup('<ellipse cx="84" cy="54" rx="33" ry="10" fill="#4A2412"/><ellipse cx="84" cy="54" rx="29" ry="8" fill="#B9763C"/><ellipse cx="78" cy="52" rx="13" ry="3" fill="#E5B074" opacity=".9"/>', { w: 0.74 }),
  cappuccino: () => cup('<ellipse cx="84" cy="54" rx="45" ry="13.500" fill="#9A5B2D"/><ellipse cx="84" cy="53" rx="39" ry="11" fill="#FFF6E6"/><path d="M84 63C62 55 66 44 76 46C81 47 83 50 84 52C85 50 87 47 92 46C102 44 106 55 84 63Z" fill="#B9763C"/>'),
  schwarztee: () => cup('<ellipse cx="84" cy="54" rx="45" ry="13.500" fill="#A8481A"/><ellipse cx="72" cy="50" rx="20" ry="4.500" fill="#E39A5A" opacity=".8"/>' + line('M112 56C120 74 118 82 122 92', '#fff', 2.4) + '<rect x="112" y="90" width="22" height="24" rx="3" fill="#F2B63A" transform="rotate(8 123 100)"/>'),
  gruentee: () => cup('<ellipse cx="84" cy="54" rx="45" ry="13.500" fill="#B7C95A"/><ellipse cx="72" cy="50" rx="20" ry="4.500" fill="#EAF2B4" opacity=".85"/>', { body: ['#DDEFC0', '#A9CB78', '#6D9440'] }),
  kraeutertee: () => cup(`<ellipse cx="84" cy="54" rx="45" ry="13.500" fill="#D9B04A"/><ellipse cx="72" cy="50" rx="20" ry="4.500" fill="#FBE7A4" opacity=".85"/>${mint(104, 54)}`),
  pils: () => glass('tulip', ['#FFE07A', '#F9C433', '#E9A416'], { level: 30, foam: 20, bubbles: 9 }),
  helles: () => glass('tumbler', ['#FFE391', '#F8C93F', '#E8A91C'], { level: 36, foam: 22, bubbles: 10 }),
  weizen: () => glass('weizen', ['#FFD27A', '#F0A93A', '#D98722'], { level: 40, foam: 26 }),
  dunkles: () => glass('tumbler', ['#8A4A22', '#57270F', '#2E1207'], { level: 36, foam: 22, foamColor: '#F7E3C0' }),
  koelsch: () => glass('stange', ['#FFE89A', '#F9CF4C', '#EDB32A'], { level: 28, foam: 17, bubbles: 9 }),
  radler: () => lower(glass('tumbler', ['#FFF3B8', '#FBE07A', '#F0C64A'], { level: 34, foam: 16, bubbles: 12, back: slice(122, 32, 24, ...LEMON) })),
  malzbier: () => glass('stange', ['#7A3D1C', '#4A2110', '#2A1007'], { level: 28, foam: 17, foamColor: '#F1DDBB' }),
  weisswein: () => glass('wine', ['#FBF3B4', '#F2E27E', '#E3C954'], { level: 34 }),
  rose: () => glass('wine', ['#FFD6CE', '#FBAFA6', '#EE8B86'], { level: 34 }),
  weinschorle: () => glass('wine', ['#FCF7CF', '#F6EDAA', '#EADB84'], { level: 22, bubbles: 12, inside: cube(70, 58, -12, 22) + cube(97, 62, 18, 22) }),
  sektglas: () => glass('flute', ['#FFF1B0', '#F8DB72', '#E9BE44'], { level: 20, bubbles: 14 }),
  gluehwein: () => lower(glass('tumbler', ['#B32D3E', '#861A2E', '#560E1E'], { back: slice(122, 28, 24, ...ORANGE), front: line('M58 -4L70 60', '#8A4A22', 8) + line('M57 -2L64 34', '#C98B55', 3) })),
  hugo: () => lower(glass('wine', ['#F4FBD2', '#E3F2AA', '#CBE285'], { level: 20, bubbles: 10, inside: cube(72, 56, -12, 22) + cube(98, 60, 18, 22), front: mint(68, 24) + slice(112, 22, 17, ...LIME) })),
  mojito: () => lower(glass('tall', ['#F5FBE4', '#E2F2BF', '#C9E394'], { level: 18, bubbles: 9, inside: cube(72, 58, -14, 24) + cube(97, 84, 20, 24) + slice(74, 112, 17, ...LIME), front: mint(66, 20) + straw(98, 34, 114, -6, '#4E9A34') })),
  caipirinha: () => lower(glass('tumbler', ['#F3F7D2', '#DFECA6', '#C5DB7C'], { inside: cube(62, 66, -14) + cube(100, 62, 16) + slice(62, 118, 20, ...LIME) + slice(104, 112, 20, ...LIME, 20), front: straw(88, 60, 106, -2, '#3C3C3C') })),
  gintonic: () => lower(glass('tumbler', ['#F4FAFC', '#E6F2F6', '#D4E8EE'], { bubbles: 12, inside: cube(64, 62, -14) + cube(98, 70, 16) + cube(76, 100, 30, 24), front: slice(118, 24, 21, ...LIME) })),
  ayran: () => glass('tumbler', ['#FFFFFF', '#F7F8F4', '#E6E9E0'], { level: 26, foam: 12, foamColor: '#fff' }),
  dose: () => can('#1B1F22', '#8BE03A'),
  doseweiss: () => can('#E9EEF1', '#8D9BA5'),
  dosegelb: () => can('#1F7FC4', '#FFC93A'),
  dosepink: () => can('#F08CB2', '#FFF3D2'),
  doseblau: () => can('#2456A8', '#E9EEF1'),
  doserot: () => can('#C7272E', '#FFD75A'),

  // Imbiss
  currywurst: () => tray(88) + [[34, 84], [62, 74], [92, 72], [122, 78], [48, 98], [78, 94], [108, 94], [136, 92]].map(([x, y]) => wurst(x, y)).join('') + '<path d="M22 84C36 66 58 74 72 66C92 56 112 62 130 70C148 78 146 96 128 94C116 92 112 104 98 98C84 92 78 106 62 98C46 92 20 100 22 84Z" fill="#8E1F12" opacity=".4" transform="translate(1 4)"/><path d="M22 84C36 66 58 74 72 66C92 56 112 62 130 70C148 78 146 96 128 94C116 92 112 104 98 98C84 92 78 106 62 98C46 92 20 100 22 84Z" fill="#D93A22" opacity=".95"/>' + line('M36 80C52 72 66 78 80 70', '#FF9A78', 5, 'opacity=".8" filter="url(#tiny)"') + seeds(40, () => '<circle r="1.500" fill="#F2B22E"/>', { cx: 84, cy: 82, rx: 54, ry: 13, gap: 5, seed: 8 }) + tray(100) + line('M118 74L146 18', '#C98B4B', 6) + line('M118 74L146 18', '#F3CD98', 2.4),
  pommesschale: () => { const sticks = [[34, 40, -16], [50, 24, -9], [66, 34, -4], [80, 18, 2], [96, 30, 5], [112, 20, 10], [128, 38, 16], [58, 48, -14], [90, 46, 9], [106, 50, 14], [74, 52, -6]]; return sticks.map(([x, y, a]) => `<g transform="rotate(${a} ${x} 110)">${body(`<rect x="${x - 8}" y="${y}" width="16" height="96" rx="4"/>`, ['#FFEFA6', '#F9CB4A', '#D8962A'], { edge: 3, shine: 0.7 })}</g>`).join('') + tray(92) + body('<path d="M52 66C48 52 70 46 80 52C92 44 116 50 112 64C122 74 106 84 94 78C82 86 62 82 60 76C52 78 48 72 52 66Z"/>', ['#FFFFFF', '#FFF6DA', '#E8D6A6'], { edge: 4 }) + body('<path d="M70 60C74 48 100 46 104 58C108 68 90 74 82 70C74 72 66 68 70 60Z"/>', ['#FF8A78', '#DE3B2A', '#9E1F16'], { edge: 3 }) },
  nuggets: () => nugget(50, 116, -14, 3) + nugget(118, 118, 12, 5) + nugget(84, 70, -6, 9) + body(ellipse(130, 48, 28, 20), ['#FFFFFF', '#EFE9DF', '#C9BFAE'], { edge: 4 }) + '<ellipse cx="130" cy="45" rx="21" ry="12.500" fill="#B4391F"/><ellipse cx="124" cy="42" rx="9" ry="3" fill="#F28A6A" opacity=".8"/>',
  zwiebelringe: () => ring(48, 58, 31, 1) + ring(122, 62, 30, 2) + ring(84, 118, 36, 3),
  fruehlingsrolle: () => roll(80, 62, -14) + roll(90, 96, -14) + roll(78, 130, -14),
  falafel: () => falafel(84, 56, 32, 3) + falafel(50, 108, 32, 5) + falafel(118, 110, 32, 7) + mint(86, 158),
  kroketten: () => [[60, 58, -30], [112, 62, 24], [58, 110, 12], [116, 114, -18]].map(([x, y, a], i) => `<g transform="rotate(${a} ${x} ${y})">${body(`<rect x="${x - 36}" y="${y - 18}" width="72" height="36" rx="16"/>`, crisp, { edge: 6, inside: crumbs(x, y, 30, 14, 3 + i) })}</g>`).join(''),
  lahmacun: () => body(ellipse(84, 88, 78, 66), ['#FCE0AC', '#EFC07A', '#C28640'], { edge: 6 }) + body(ellipse(84, 86, 66, 54), ['#E0794E', '#BE4E2C', '#8A2F17'], { edge: 4, shine: 0.25, inside: seeds(60, (k) => (k < 0.5 ? '<ellipse rx="4" ry="2.800" fill="#7A2A14" opacity=".75"/>' : k < 0.8 ? '<path d="M-3 0C-1 -4 3 -4 4 0C2 3 -2 3 -3 0Z" fill="#5E9430"/>' : '<ellipse rx="3.400" ry="2.400" fill="#FFB68C"/>'), { cx: 84, cy: 86, rx: 60, ry: 48, gap: 8, seed: 4 }) }) + slice(120, 52, 19, ...LEMON),
  cheeseburger: () => heel(118) + leaf(104) + patty(88) + melted(86) + redRow(78) + crown(20),
  doppelburger: () => heel(130) + patty(114, undefined, 18) + melted(112) + leaf(94) + patty(80, undefined, 18) + melted(78) + crown(14, 50),
  chickenburger: () => heel(118) + body('<path d="M12 104C8 92 24 86 38 90C54 82 72 92 88 88C106 82 124 92 138 87C154 86 164 98 156 108C146 120 24 122 12 104Z"/>', crisp, { edge: 5, inside: crumbs(84, 102, 66, 12, 6) }) + leaf(80) + '<path d="M22 82C50 74 118 74 146 82C140 92 120 84 104 90C88 84 60 92 48 86C36 90 24 88 22 82Z" fill="#FFF8E4"/>' + crown(20),
  fischbroetchen: () => heel(116) + leaf(100) + body('<path d="M4 94C28 74 120 72 150 88L166 80V104L150 98C120 116 28 112 4 94Z"/>', ['#E8F0F4', '#A9BFCB', '#5F7A8A'], { edge: 5, inside: seeds(16, () => '<path d="M-4 0C-4 -5 4 -5 4 0" stroke="#7E97A6" stroke-width="1.800" fill="none"/>', { cx: 80, cy: 92, rx: 56, ry: 10, gap: 9, seed: 2 }) }) + [44, 78, 112].map((x) => `<ellipse cx="${x}" cy="82" rx="17" ry="6" fill="none" stroke="#fff" stroke-width="5"/><ellipse cx="${x}" cy="82" rx="17" ry="6" fill="none" stroke="#C78BC0" stroke-width="1.600"/>`).join('') + crown(18),
  gyros: () => body(ellipse(84, 96, 80, 56), ['#FFFFFF', '#F1EEE8', '#CBC5B9'], { edge: 5 }) + '<ellipse cx="84" cy="92" rx="64" ry="42" fill="#DAD4C8" opacity=".5"/>' + shreds(34, ['#A85A2C', '#8A431D', '#C27A43', '#74350F'], { cx: 70, cy: 88, rx: 46, ry: 30 }) + body(ellipse(126, 102, 24, 18), ['#FFFFFF', '#F6F8F2', '#D5DCCB'], { edge: 3, inside: seeds(9, () => '<ellipse rx="2.600" ry="1.300" fill="#8DBB48"/>', { cx: 126, cy: 101, rx: 18, ry: 12, gap: 6 }) }) + [[104, 58], [124, 70]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="17" ry="8" fill="none" stroke="#fff" stroke-width="5"/><ellipse cx="${x}" cy="${y}" rx="17" ry="8" fill="none" stroke="#C78BC0" stroke-width="1.600"/>`).join(''),
  schnitzel: () => body('<path d="M12 92C6 62 34 38 62 40C84 26 124 30 142 52C164 66 162 104 142 120C124 144 84 140 66 138C38 144 14 122 12 92Z"/>', crisp, { edge: 8, inside: crumbs(84, 88, 62, 42, 4) + crumbs(80, 90, 62, 42, 15) }) + slice(118, 112, 24, ...LEMON),

  // Baukasten
  patty: () => body(ellipse(84, 90, 74, 50), ['#A8663F', '#7E4526', '#512813'], { shine: 0.3, inside: [-38, -13, 12, 37].map((a) => line(`M${66 + a} 132L${102 + a} 48`, '#3A1A0A', 6, 'opacity=".55"')).join('') + seeds(24, (k) => `<ellipse rx="${2 + k * 2}" ry="1.800" fill="#D09468" opacity=".55"/>`, { cy: 90, rx: 62, ry: 38, gap: 10 }) }),
  doenerfleisch: () => shreds(54, ['#A85A2C', '#8A431D', '#C27A43', '#74350F', '#B96C38'], { cx: 84, cy: 90, rx: 62, ry: 46 }, 6),
  haehnchenstreifen: () => shreds(34, ['#F0C27A', '#E2A550', '#F7D79E', '#CF8B38'], { cx: 84, cy: 88, rx: 58, ry: 44, gap: 16 }, 9),
  salami: () => [[58, 62], [112, 74], [74, 116]].map(([x, y], i) => body(ellipse(x, y, 40, 36), ['#F07A68', '#C93A34', '#8A1B1D'], { edge: 5, shine: 0.35, inside: seeds(16, (k) => `<ellipse rx="${2.4 + k * 2.4}" ry="2.200" fill="#FFD9CF" opacity=".9"/>`, { cx: x, cy: y, rx: 32, ry: 28, gap: 9, seed: 5 + i }) })).join(''),
  schinken: () => [[60, 62, -20], [108, 78, 14], [70, 112, -6]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${body(ellipse(x, y, 46, 32), ['#FFF3EC', '#F6D9CF', '#D9A79C'], { edge: 3 })}${body(ellipse(x + 1, y + 1, 40, 26), ['#FFC0B8', '#F09391', '#CB6068'], { edge: 4, shine: 0.6, inside: line(`M${x - 26} ${y + 8}C${x - 10} ${y - 8} ${x + 10} ${y + 14} ${x + 28} ${y - 6}`, '#FFE1DB', 3.4, 'opacity=".8"') + line(`M${x - 14} ${y + 18}C${x} ${y + 8} ${x + 10} ${y + 20} ${x + 22} ${y + 10}`, '#D9767B', 3, 'opacity=".6"') })}</g>`).join(''),
  fladenbrot: () => body(ellipse(84, 86, 78, 58), WHEAT_FLAT, { inside: seeds(26, sesame, { cy: 82, rx: 60, ry: 42, gap: 14, seed: 3 }) + [-36, 0, 36].map((a) => line(`M${62 + a} 44C${70 + a} 70 ${84 + a} 104 ${104 + a} 128`, '#C98A3E', 4, 'opacity=".5"')).join('') }),
  wrap: () => body(ellipse(84, 86, 78, 62), ['#FFF4DC', '#F6DDB0', '#D9AE72'], { edge: 7, inside: seeds(18, (k) => `<ellipse rx="${5 + k * 6}" ry="${4 + k * 3}" fill="#C98A48" opacity=".45" filter="url(#tiny)"/>`, { cy: 86, rx: 66, ry: 50, gap: 18, seed: 6 }) }),
  burgerbun: () => heel(98) + crown(30, 60),
  subbrot: () => body('<path d="M8 104C6 72 34 52 84 52C134 52 162 72 160 104C158 122 128 126 84 126C40 126 10 122 8 104Z"/>', BUN, { inside: [-46, -16, 14, 44].map((a) => line(`M${72 + a} 96C${76 + a} 80 ${84 + a} 68 ${96 + a} 60`, '#FFF1D2', 7, 'opacity=".85"')).join('') }),
  pizzateig: () => body(ellipse(84, 86, 78, 70), WHEAT_FLAT, { edge: 11 }) + `<ellipse cx="84" cy="86" rx="60" ry="53" fill="#F9E2B4"/><ellipse cx="78" cy="78" rx="44" ry="34" fill="#FFF1D2" opacity=".7"/>`,
  tomatensosse: () => body(ellipse(84, 90, 74, 54), ['#FFFFFF', '#EFE9DF', '#C9BFAE'], { edge: 5 }) + body(ellipse(84, 84, 60, 40), ['#FF8A6A', '#DE3B22', '#A32312'], { edge: 4, inside: line('M50 76C64 60 92 58 110 68', '#FFB79C', 6, 'opacity=".9" filter="url(#tiny)"') }) + mint(94, 90),
  champignon: () => [[112, 104, .72, 16], [62, 78, 1, -10]].map(([x, y, s, a]) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${a})">${body('<path d="M-20 0C-18 26 -24 44 -18 54C-10 62 12 62 20 54C24 44 18 26 20 0Z"/>', ['#FFFDF7', '#F4E8D3', '#CDB58F'], { edge: 7, shine: 0.7 })}${body('<path d="M-56 8C-58 -30 -30 -56 0 -56C30 -56 58 -30 56 8C54 22 34 20 24 14C10 8 -10 8 -24 14C-34 20 -54 22 -56 8Z"/>', ['#FFFFFF', '#F6EBD8', '#CFB48C'], { edge: 9, shine: 0.8 })}<ellipse cx="-18" cy="-32" rx="18" ry="9" fill="#fff" opacity=".7" transform="rotate(-28 -18 -32)" filter="url(#tiny)"/></g>`).join(''),
  jalapenos: () => [[56, 64], [112, 78], [72, 114]].map(([x, y]) => body(ellipse(x, y, 34, 29), ['#B6DE6B', '#6FAE2C', '#3F7414'], { edge: 4 }) + `<ellipse cx="${x}" cy="${y}" rx="24" ry="20" fill="#E3F3B4"/><ellipse cx="${x}" cy="${y}" rx="13" ry="10" fill="#9CC95A"/>${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="${x}" cy="${y - 13}" rx="2.600" ry="3.600" fill="#FFF6D2" transform="rotate(${a} ${x} ${y})"/>`).join('')}`).join(''),
  gurkenscheiben: () => [[58, 66], [114, 78], [76, 116]].map(([x, y]) => body(ellipse(x, y, 38, 33), ['#A9C45E', '#74912F', '#4B6118'], { edge: 4 }) + `<ellipse cx="${x}" cy="${y}" rx="30" ry="25.500" fill="#DDE6A0"/>${seeds(9, () => '<ellipse rx="3.400" ry="1.800" fill="#F9F8DC"/>', { cx: x, cy: y, rx: 18, ry: 14, gap: 8, seed: x })}`).join(''),
  krautsalat: () => seeds(54, (k) => line(`M-22 ${-4 + k * 8}C-10 -10 8 10 22 ${4 - k * 8}`, k < 0.6 ? '#E9F2C4' : k < 0.85 ? '#C9DE92' : '#F29B45', 5.5) + line('M-14 -3C-6 -7 4 0 10 1', '#fff', 1.8, 'opacity=".8"'), { cy: 90, rx: 58, ry: 44, gap: 8, seed: 5 }),
  rotkohl: () => seeds(54, (k) => line(`M-22 ${-4 + k * 8}C-10 -10 8 10 22 ${4 - k * 8}`, k < 0.5 ? '#8E3A86' : k < 0.85 ? '#B45CAA' : '#6A2466', 5.5) + line('M-14 -3C-6 -7 4 0 10 1', '#F0C6EA', 1.8, 'opacity=".8"'), { cy: 90, rx: 58, ry: 44, gap: 8, seed: 5 }),
  roestzwiebeln: () => seeds(46, (k) => line(`M-13 5C-10 -9 9 -11 13 ${2 + k * 5}`, '#6A3410', 7, 'opacity=".4" transform="translate(1 3)"') + line(`M-13 5C-10 -9 9 -11 13 ${2 + k * 5}`, k < 0.5 ? '#D08A34' : '#A8601C', 6.5) + line('M-9 0C-5 -7 4 -8 8 -4', '#FFD995', 2, 'opacity=".8"'), { cy: 88, rx: 58, ry: 44, gap: 12, seed: 9 }),
  subhuhn: () => longRoll([26, 52, 78, 104, 130].map((x, i) => body(ellipse(x + 4, 84 + (i % 2) * 3, 18, 12, i % 2 ? 14 : -10), ['#FFE6B8', '#E9B26A', '#B3762E'], { edge: 4, shine: 0.45 })).join('')),
  subwurst: () => longRoll([20, 44, 68, 92, 116, 140].map((x, i) => body(ellipse(x + 2, 84 + (i % 2) * 3, 18, 11, -8), i % 2 ? ['#FFC9BE', '#F09A8C', '#C46456'] : ['#E98A70', '#C4452F', '#86200F'], { edge: 4, shine: 0.4 })).join('')),
  subrind: () => longRoll(shreds(26, ['#A8663F', '#7E4526', '#C08050', '#5F321A'], { cx: 84, cy: 84, rx: 66, ry: 9, gap: 8 })),
  subveggie: () => longRoll([26, 56, 86, 116, 142].map((x, i) => body(ellipse(x, 84, 17, 11, -6), i % 2 ? ['#EAF6C4', '#BFDC86', '#6FA23C'] : ['#FF9A86', '#E2483B', '#A8261F'], { edge: 4, shine: 0.5 })).join('')),
  subthunfisch: () => longRoll(seeds(24, (k) => `<ellipse cx="1" cy="2" rx="${8 + k * 3}" ry="6" fill="#8A6547" opacity=".35"/><ellipse rx="${8 + k * 3}" ry="6" fill="${k < 0.5 ? '#F6DEC4' : '#E3BE9A'}"/>`, { cx: 84, cy: 84, rx: 66, ry: 8, gap: 9 }) + seeds(7, () => '<ellipse rx="4" ry="3" fill="#F7C62E"/>', { cx: 84, cy: 82, rx: 60, ry: 7, gap: 18, seed: 3 })),
  wraprolle: () => wrapped(52, 98, -24) + wrapped(116, 84, 18),
  tenders: () => tender(52, 90, -58, 3) + tender(114, 92, 62, 11) + tender(84, 84, 84, 7),
  feta: () => [[56, 104, 34], [112, 108, 34], [84, 62, 36]].map(([x, y, s]) => body(`<rect x="${x - s}" y="${y - s * 0.8}" width="${s * 2}" height="${s * 1.6}" rx="9"/>`, ['#FFFFFF', '#F8F5EA', '#D9D2BE'], { edge: 5, inside: seeds(7, () => '<ellipse rx="3" ry="2" fill="#D9D0B8"/>', { cx: x, cy: y, rx: s * 0.7, ry: s * 0.5, gap: 10, seed: x }) })).join(''),
  mozzarella: () => [[56, 100, 38], [114, 106, 34], [88, 56, 34]].map(([x, y, r]) => body(ellipse(x, y, r, r * 0.92), ['#FFFFFF', '#FBF9F2', '#DCD6C6'], { edge: 6, shine: 0.9 })).join('') + mint(92, 104),
  kaesescheibe: () => body('<path d="M20 44L118 26L150 110L46 136Z"/>', ['#FFE888', '#FFC73A', '#E39A1E'], { edge: 7, shine: 0.6 }),
  ketchup: () => bottle(['#FF7A66', '#D9301F', '#96190E'], '#F3F1EA'),
  mayo: () => bottle(['#FFFFFF', '#FFF3CF', '#DEC98E'], '#3F8FD0'),
  senf: () => bottle(['#FFE680', '#F2BE22', '#C08A0C'], '#C9362B'),
  bbqsosse: () => bottle(['#A8573A', '#6E2A17', '#3F1409'], '#F2B63A'),
  scharf: () => bottle(['#FF9A5C', '#E2521A', '#A32E08'], '#4E9A34'),
  kraeutersosse: () => bottle(['#F5FBE2', '#CFE5A2', '#93B95A'], '#4E9A34'),
  knoblauchsosse: () => bottle(['#FFFFFF', '#F4F1E6', '#CFC8B4'], '#8A6FB0'),
  honigsenf: () => bottle(['#FFDF9A', '#EDAE3E', '#BC7414'], '#6A3B1D'),
}
const WHEAT_FLAT = ['#FCE0AC', '#EDBB74', '#C78A46']

await paint(ART, process.argv[2] ?? 'src/assets/food')
