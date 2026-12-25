// Zeichnet die Zutaten des Baukastens: Schichten für Burger und Sub (row-), einzelne Stücke für Pizza und Döner (bit-) und die Brote.
// Aufruf: npm install --no-save sharp, dann: node scripts/kit.mjs [Zielordner]
import { body, ellipse, grain, paint, seeds } from './brush.mjs'

const out = process.argv[2] ?? 'src/assets/kit'
const line = (d, stroke, width, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`
const sesame = () => grain(3.8, 2.3, '#FFEFC4', '#fff')
const turned = (x, y, a, art) => `<g transform="translate(${x} ${y}) rotate(${a})">${art}</g>`
const named = (prefix, art) => Object.fromEntries(Object.entries(art).map(([k, v]) => [`${prefix}-${k}`, v]))

/* ---------- Schichten von der Seite, 270 × 90, liegen auf y = 74 auf ---------- */

/** Flache Scheiben nebeneinander, leicht von oben gesehen. */
const discs = (list, rx, ry, h, [light, mid, dark], top, inside = () => '') => list.map(([x, y], i) => `<g>${ellipse(x + 1, y + h + 2, rx, ry).replace('/>', ' fill="#3A1A0A" opacity=".18"/>')}<path d="M${x - rx} ${y}V${y + h}A${rx} ${ry} 0 0 0 ${x + rx} ${y + h}V${y}Z" fill="${mid}"/><path d="M${x + rx * 0.35} ${y}V${y + h + ry * 0.93}A${rx} ${ry} 0 0 0 ${x + rx} ${y + h}V${y}Z" fill="${dark}" opacity=".45"/>${line(`M${x - rx * 0.86} ${y + ry * 0.52 + h * 0.5}Q${x - rx * 0.6} ${y + ry * 0.8 + h * 0.5} ${x - rx * 0.3} ${y + ry * 0.95 + h * 0.5}`, light, 2, 'opacity=".9"')}<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${top}"/>${inside(x, y, i)}</g>`).join('')
const four = [[58, 60], [212, 60], [110, 62], [162, 62]], five = [[44, 60], [226, 60], [88, 62], [182, 62], [135, 63]]
const slab = (tone, h, more = {}) => body(`<rect x="22" y="${74 - h}" width="226" height="${h}" rx="${h / 2.1}"/>`, tone, { edge: 5, shine: 0.3, ...more })
const rough = (tone, h, seed, more = {}) => {
  const top = 74 - h
  return body(`<path d="M20 ${top + h * 0.6}C16 ${top + 4} 34 ${top - 3} 52 ${top + 3}C70 ${top - 5} 92 ${top + 3} 112 ${top - 1}C134 ${top - 5} 156 ${top + 3} 178 ${top - 1}C198 ${top - 5} 218 ${top + 2} 232 ${top + 2}C250 ${top + 4} 256 ${top + h * 0.5} 248 ${top + h * 0.78}C244 ${top + h + 2} 28 ${top + h + 3} 20 ${top + h * 0.6}Z"/>`, tone, { edge: 5, shine: 0.35, inside: seeds(50, (k) => `<ellipse rx="${1.6 + k * 2.4}" ry="${1.4 + k}" fill="${k < 0.5 ? '#FFF0C0' : '#7A3F14'}" opacity=".5"/>`, { cx: 135, cy: top + h / 2, rx: 112, ry: h * 0.45, gap: 7, seed }), ...more })
}
const sheet = (tone, dark, light) => { const d = 'M18 62L60 55H210L252 62L222 66L204 84L184 67H122L98 82L78 67H46Z'; return `<path d="${d}" fill="${dark}" opacity=".55" transform="translate(0 3)"/><path d="${d}" fill="${tone}"/>${line('M40 61H150', light, 3, 'opacity=".9"')}` }
const wave = (y, amp, seed) => { const k = (i) => Math.sin(i * 1.9 + seed) * amp; let d = `M10 ${y}`; for (let i = 0; i < 10; i++) d += `Q${22 + i * 25} ${y - 9 + k(i)} ${35 + i * 25} ${y + (i % 2 ? 3 : -2) + k(i + 3) * 0.4}`; d += `C268 ${y + 4} 262 ${y + 15} 250 ${y + 12}`; for (let i = 0; i < 9; i++) d += `Q${238 - i * 25} ${y + 21 + k(i + 5)} ${224 - i * 25} ${y + 12 + (i % 2 ? 3 : 0)}`; return `${d}C10 ${y + 14} 2 ${y + 6} 10 ${y}Z` }
const leafRow = (tone, vein, seed) => body(`<path d="${wave(57, 4, seed)}"/>`, tone, { edge: 5, shine: 0.55, inside: [40, 86, 132, 178, 224].map((x) => line(`M${x} 74C${x + 4} 66 ${x + 2} 60 ${x + 8} 54`, vein, 2.2, 'opacity=".7"')).join('') })
const scatter = (n, draw, seed = 3, ry = 7, gap = 9) => seeds(n, draw, { cx: 135, cy: 66, rx: 106, ry, gap, seed })
const ROWS = {
  patty: () => rough(['#A8663F', '#7E4526', '#4A2310'], 27, 3, { shine: 0.2 }),
  crispy: () => rough(['#FFD37A', '#E39A35', '#A9611B'], 28, 5),
  chicken: () => rough(['#FFE6B8', '#EDBE7C', '#C08A44'], 20, 7, { inside: [50, 92, 134, 176, 218].map((x) => line(`M${x} 50L${x - 14} 78`, '#8A4F1E', 4, 'opacity=".55"')).join('') }),
  halloumi: () => slab(['#FFF4D8', '#F2D49A', '#C99A50'], 22, { inside: [54, 98, 142, 186, 226].map((x) => line(`M${x} 48L${x - 12} 78`, '#A8682A', 4, 'opacity=".5"')).join('') }),
  falafel: () => rough(['#C98F4A', '#9A5F27', '#5D3311'], 25, 9, { inside: scatter(48, (k) => `<ellipse rx="${1.8 + k * 1.8}" ry="1.600" fill="${k < 0.4 ? '#8FB350' : k < 0.7 ? '#E3B871' : '#4F290C'}" opacity=".9"/>`, 4, 14, 7) }),
  ham: () => [0, 1].map((i) => body(`<path d="${wave(53 + i * 6, 3, 2 + i * 3)}"/>`, ['#FFD0C8', '#F09A98', '#C9626A'], { edge: 3, shine: 0.7 })).join(''),
  salami: () => discs(five, 29, 7.5, 4, ['#FF9A8A', '#C93A34', '#7F1A1C'], '#D8453C', (x, y) => seeds(8, () => '<ellipse rx="2.300" ry="1" fill="#FFD9CF"/>', { cx: x, cy: y, rx: 22, ry: 4.5, gap: 5, seed: x })),
  bacon: () => [[54, 0], [62, 9]].map(([y, s]) => `<path d="M16 ${y}Q36 ${y - 11} 56 ${y}T96 ${y}T136 ${y}T176 ${y}T216 ${y}T254 ${y - 2}V${y + 11}Q236 ${y + 21} 216 ${y + 12}T176 ${y + 12}T136 ${y + 12}T96 ${y + 12}T56 ${y + 12}T16 ${y + 12}Z" fill="#A32B26"/>${line(`M18 ${y + 4 + s * 0}Q38 ${y - 6} 57 ${y + 4}T96 ${y + 4}T136 ${y + 4}T176 ${y + 4}T216 ${y + 4}T252 ${y + 3}`, '#FFD9C4', 3.6)}${line(`M18 ${y + 9}Q38 ${y - 1} 57 ${y + 9}T96 ${y + 9}T136 ${y + 9}T176 ${y + 9}T216 ${y + 9}T252 ${y + 8}`, '#E46A56', 2.6)}`).join(''),
  tuna: () => scatter(46, (k) => `<path d="M-11 2C-8 -6 8 -6 11 0C8 5 -8 6 -11 2Z" fill="${k < 0.4 ? '#F3D9C2' : k < 0.75 ? '#E3BD9F' : '#CFA184'}"/>${line('M-6 -1C-2 -4 4 -3 7 -1', '#FFF3E6', 1.6)}`, 5, 9, 7),
  egg: () => body('<path d="M14 66C10 54 40 52 66 54C100 46 172 46 204 54C232 52 262 56 256 67C252 80 226 74 206 78C176 82 92 82 66 77C42 80 18 78 14 66Z"/>', ['#FFFFFF', '#FBFAF6', '#DDD8CA'], { edge: 4 }) + body(ellipse(135, 54, 36, 17), ['#FFE27A', '#FFB81F', '#E08A08'], { edge: 4, shine: 0.7 }),
  lettuce: () => leafRow(['#D8F08F', '#93C04C', '#5A8A2C'], '#E9F8BE', 1),
  rocket: () => scatter(20, (k) => `<path d="M-19 4C-14 -3 -10 -1 -8 -6C-4 -2 0 -3 3 -7C6 -1 12 -3 20 -2C12 4 6 2 2 6C-3 3 -8 6 -19 4Z" fill="${k < 0.5 ? '#4E9A34' : '#77B53F'}"/>${line('M-15 3L15 -1', '#C5E89A', 1.6)}`, 8, 8, 12),
  spinach: () => leafRow(['#7FB84A', '#4A8A2A', '#275A14'], '#A9DA7E', 4),
  tomato: () => discs(four, 40, 9, 7, ['#FFB0A0', '#E2483B', '#A8261F'], '#F0695A', (x, y) => [-22, -8, 8, 22].map((a) => `<ellipse cx="${x + a}" cy="${y + (Math.abs(a) > 10 ? 0 : 2)}" rx="6" ry="3" fill="#FFB39A"/>`).join('')),
  cucumber: () => discs(five, 28, 7, 5, ['#A9D66B', '#4E8A2C', '#2F5E16'], '#E4F3B9', (x, y) => `<ellipse cx="${x}" cy="${y}" rx="15" ry="3.400" fill="#F6FBE0"/>`),
  pickle: () => discs(five, 27, 7, 5, ['#C9D977', '#7C9A32', '#4B6118'], '#C9D68A', (x, y) => `<ellipse cx="${x}" cy="${y}" rx="15" ry="3.400" fill="#E9EFC0"/>`),
  onion: () => five.map(([x, y]) => `<ellipse cx="${x}" cy="${y + 5}" rx="26" ry="7" fill="none" stroke="#9C6AA8" stroke-width="7"/><ellipse cx="${x}" cy="${y + 3}" rx="26" ry="7" fill="none" stroke="#FBF3FA" stroke-width="5"/><ellipse cx="${x}" cy="${y + 3}" rx="15" ry="3.600" fill="none" stroke="#E7D3EA" stroke-width="3.400"/>`).join(''),
  friedonion: () => scatter(34, (k) => line(`M-11 4C-8 -7 8 -9 11 ${2 + k * 4}`, k < 0.5 ? '#D08A34' : '#A8601C', 5.5) + line('M-7 0C-4 -5 3 -6 6 -3', '#FFD995', 1.8, 'opacity=".9"'), 9, 8, 10),
  corn: () => scatter(44, (k) => body(ellipse(0, 0, 6, 5), ['#FFF0A0', k < 0.5 ? '#FFCB2E' : '#F7B71E', '#D88E0A'], { edge: 1.5 }), 6, 8, 8),
  olive: () => scatter(15, () => `<ellipse rx="11" ry="5.500" fill="none" stroke="#26282A" stroke-width="6"/>${line('M-9 -4C-4 -7 4 -7 9 -4', '#7B7F86', 1.8)}`, 6, 7, 18),
  pepper: () => scatter(20, (k) => line('M-18 4C-10 -8 10 -8 18 3', k < 0.6 ? '#D8322A' : '#F2A81D', 7) + line('M-13 0C-6 -7 6 -7 13 0', '#FFC2B0', 1.8, 'opacity=".9"'), 3, 7, 14),
  jalapeno: () => discs([[52, 60], [218, 60], [92, 63], [178, 63], [135, 62]], 19, 6, 5, ['#B6DE6B', '#5E9A24', '#3F7414'], '#D9EDA0', (x, y) => `<ellipse cx="${x}" cy="${y}" rx="8" ry="2.600" fill="#8FBE4E"/>`),
  mushroom: () => scatter(18, () => '<path d="M-16 2C-16 -11 16 -11 16 2C10 5 6 3 5 4V9H-5V4C-6 3 -10 5 -16 2Z" fill="#8A6A4C"/><path d="M-13 1C-12 -8 12 -8 13 1C8 3 4 2 3 3V8H-3V3C-4 2 -8 3 -13 1Z" fill="#F3E7D5"/>', 4, 7, 15),
  feta: () => scatter(22, (k) => body(`<rect x="-10" y="-7" width="${17 + k * 5}" height="14" rx="3"/>`, ['#FFFFFF', '#F8F5EA', '#D2CAB4'], { edge: 2 }), 4, 7, 13),
  mozzarella: () => discs([[60, 58], [210, 58], [135, 61]], 45, 10, 8, ['#FFFFFF', '#F4F1E6', '#D3CCB8'], '#FFFEFA'),
  cheddar: () => sheet('#FFB92E', '#C77A0C', '#FFE39A'),
  gouda: () => sheet('#FFE07A', '#CFA02A', '#FFF6CF'),
  avocado: () => discs(five, 30, 8, 6, ['#A9D66B', '#6E9A32', '#3F6414'], '#DDEB9A', (x, y) => `<ellipse cx="${x}" cy="${y}" rx="18" ry="4.500" fill="#F4F2B4"/>`),
}

/* ---------- Einzelne Stücke von oben, 80 × 80 um die Mitte ---------- */

const coin = (r, tone, rim, inside) => body(ellipse(40, 40, r, r), tone, { edge: 3 }) + `<circle cx="40" cy="40" r="${r - rim}" fill="${tone[0]}" opacity=".85"/>${inside}`
const strip = (tones, a = 0) => turned(40, 40, a, `<path d="M-30 3C-22 -12 18 -13 30 -2C22 11 -18 12 -30 3Z" fill="#3A1A0A" opacity=".3" transform="translate(1 3)"/>${body('<path d="M-30 3C-22 -12 18 -13 30 -2C22 11 -18 12 -30 3Z"/>', tones, { edge: 3, shine: 0.3 })}${line('M-16 -3C-6 -8 10 -8 18 -4', '#FFE1BC', 2.4, 'opacity=".6"')}`)
const curls = (tones, seed) => seeds(11, (k) => line(`M-20 ${-3 + k * 6}C-9 -9 8 9 20 ${3 - k * 6}`, tones[Math.floor(k * tones.length)], 4.6) + line('M-12 -3C-5 -6 4 0 9 1', '#fff', 1.4, 'opacity=".65"'), { cx: 40, cy: 40, rx: 17, ry: 15, gap: 4, seed })
const leafBit = (tone, vein) => body('<path d="M6 44C4 30 14 32 18 20C28 24 30 10 42 12C50 18 60 10 66 24C76 28 72 40 76 48C68 54 66 66 54 64C46 72 36 64 28 68C18 66 8 58 6 44Z"/>', tone, { edge: 5, inside: line('M14 48C30 44 48 40 66 34', vein, 3) + line('M32 44L28 58M46 40L52 54M34 43L32 28M50 39L52 26', vein, 2) })
const BITS = {
  doner: () => strip(['#C27A43', '#9A5226', '#6A2F10'], -14),
  gyros: () => strip(['#D8A062', '#A9652E', '#7A3D14'], 12),
  chicken: () => strip(['#FFE3AE', '#EDBB74', '#C08038'], 8),
  mince: () => seeds(12, (k) => body(ellipse(0, 0, 6 + k * 4, 5 + k * 3), ['#B5764C', '#824A28', '#532911'], { edge: 2, shine: 0.25 }), { cx: 40, cy: 40, rx: 22, ry: 20, gap: 10, seed: 5 }),
  falafel: () => body(ellipse(40, 40, 28, 26), ['#C98F4A', '#9A5F27', '#643713'], { edge: 5, shine: 0.28, inside: seeds(20, (k) => `<ellipse rx="${2 + k * 1.6}" ry="1.700" fill="${k < 0.35 ? '#8FB350' : k < 0.7 ? '#E3B871' : '#5B3010'}" opacity=".85"/>`, { cx: 40, cy: 40, rx: 23, ry: 20, gap: 6, seed: 4 }) }),
  halloumi: () => body('<rect x="12" y="22" width="56" height="36" rx="7"/>', ['#FFF4D8', '#F2D49A', '#C99A50'], { edge: 4, inside: line('M22 60L34 20M42 60L54 20', '#A8682A', 5, 'opacity=".55"') }),
  ham: () => body('<path d="M8 46C10 28 26 34 32 22C44 14 52 30 66 26C78 34 70 52 60 56C46 52 42 66 28 62C16 64 8 58 8 46Z"/>', ['#FFC9C2', '#F09A98', '#CB6068'], { edge: 4, shine: 0.6, inside: line('M16 48C30 40 44 48 62 36', '#FFE1DB', 3) }),
  salami: () => coin(31, ['#EE6F5E', '#C93A34', '#8A1B1D'], 6, seeds(12, (k) => `<ellipse rx="${2 + k * 2.4}" ry="2" fill="#FFD9CF" opacity=".95"/>`, { cx: 40, cy: 40, rx: 24, ry: 24, gap: 9, seed: 7 })),
  bacon: () => turned(40, 40, -10, `<path d="M-34 -7Q-22 -17 -11 -7T12 -7T34 -9V8Q22 17 12 8T-11 8T-34 8Z" fill="#A32B26"/>${line('M-32 -2Q-21 -11 -11 -2T12 -2T32 -3', '#FFD9C4', 4)}${line('M-32 4Q-21 -5 -11 4T12 4T32 3', '#E46A56', 3)}`),
  tuna: () => seeds(12, (k) => `<path d="M-13 2C-9 -7 9 -7 13 0C9 6 -9 7 -13 2Z" fill="${k < 0.4 ? '#F3D9C2' : k < 0.75 ? '#E3BD9F' : '#CFA184'}"/>${line('M-7 -1C-2 -5 5 -4 8 -1', '#FFF3E6', 1.8)}`, { cx: 40, cy: 40, rx: 19, ry: 17, gap: 8, seed: 5 }),
  egg: () => body('<path d="M8 42C4 22 24 10 42 12C62 8 78 24 72 44C76 62 56 72 40 68C22 74 8 60 8 42Z"/>', ['#FFFFFF', '#FBFAF6', '#DDD8CA'], { edge: 4 }) + body(ellipse(41, 39, 15, 14), ['#FFE27A', '#FFB81F', '#E08A08'], { edge: 3, shine: 0.8 }),
  lettuce: () => leafBit(['#D8F08F', '#93C04C', '#5A8A2C'], '#EEFAC8'),
  spinach: () => leafBit(['#7FB84A', '#4A8A2A', '#275A14'], '#A9DA7E'),
  rocket: () => [[34, 34, 20], [46, 46, -50]].map(([x, y, a]) => turned(x, y, a, `<path d="M-32 5C-22 -4 -16 0 -13 -10C-7 -3 0 -4 5 -12C9 -1 20 -5 32 -2C20 6 9 3 4 10C-4 4 -12 9 -32 5Z" fill="#5AA038"/>${line('M-26 4L24 -1', '#CDEBA4', 2)}`)).join(''),
  tomato: () => coin(31, ['#FF8B78', '#E2483B', '#B32B22'], 5, [0, 72, 144, 216, 288].map((a) => turned(40, 40, a, '<ellipse cy="-14" rx="6.500" ry="8" fill="#FFC2A6"/><circle cx="-2" cy="-15" r="1.700" fill="#FFF1C4"/><circle cx="2.500" cy="-11" r="1.700" fill="#FFF1C4"/>')).join('')),
  cucumber: () => body(ellipse(40, 40, 30, 30), ['#8CC24E', '#4E8A2C', '#2F5E16'], { edge: 3 }) + `<circle cx="40" cy="40" r="25" fill="#E9F6C2"/><circle cx="40" cy="40" r="14" fill="#F8FCE4"/>${seeds(8, () => '<ellipse rx="3" ry="1.400" fill="#CBDf9A"/>'.replace('CBDf', 'CBDF'), { cx: 40, cy: 40, rx: 11, ry: 11, gap: 6, seed: 3 })}`,
  onion: () => `<ellipse cx="40" cy="42" rx="26" ry="22" fill="none" stroke="#9C6AA8" stroke-width="7"/><ellipse cx="40" cy="41" rx="26" ry="22" fill="none" stroke="#FBF3FA" stroke-width="4.600"/><ellipse cx="42" cy="42" rx="14" ry="11" fill="none" stroke="#B98BC2" stroke-width="5"/><ellipse cx="42" cy="41.500" rx="14" ry="11" fill="none" stroke="#FFFAFF" stroke-width="3"/>`,
  redcabbage: () => curls(['#8E3A86', '#B45CAA', '#6A2466'], 5),
  cabbage: () => curls(['#EFF6CF', '#D3E5A0', '#F7FAE6'], 8),
  corn: () => seeds(8, () => body(ellipse(0, 0, 8, 7), ['#FFF0A0', '#FFCB2E', '#D88E0A'], { edge: 2 }), { cx: 40, cy: 40, rx: 24, ry: 22, gap: 14, seed: 4 }),
  olive: () => '<circle cx="41" cy="43" r="17" fill="none" stroke="#000" opacity=".25" stroke-width="13"/><circle cx="40" cy="40" r="17" fill="none" stroke="#2B2D30" stroke-width="13"/>' + line('M22 34C26 22 38 18 48 21', '#8C9098', 3),
  pineapple: () => body('<path d="M12 56L30 18C32 14 48 14 50 18L68 56C58 66 22 66 12 56Z"/>', ['#FFF0A0', '#FFD23C', '#E0A010'], { edge: 4, inside: line('M30 30L22 58M40 26V62M50 30L58 58', '#E5AE1C', 2.6) }),
  pepper: () => line('M14 52C16 20 60 14 66 46', '#8F1712', 13) + line('M14 51C16 19 60 13 66 45', '#E0392E', 10.5) + line('M21 40C26 24 48 21 57 34', '#FFB6A6', 2.6),
  jalapeno: () => body(ellipse(40, 40, 24, 24), ['#B6DE6B', '#6FAE2C', '#3F7414'], { edge: 3 }) + `<circle cx="40" cy="40" r="18" fill="#E3F3B4"/><circle cx="40" cy="40" r="9" fill="#9CC95A"/>${[0, 72, 144, 216, 288].map((a) => turned(40, 40, a, '<ellipse cy="-10" rx="2.200" ry="3" fill="#FFF6D2"/>')).join('')}`,
  mushroom: () => body('<path d="M8 38C8 8 72 8 72 38C66 46 54 40 50 44V64C50 70 30 70 30 64V44C26 40 14 46 8 38Z"/>', ['#B08A66', '#8A6A4C', '#5E442C'], { edge: 3 }) + '<path d="M14 37C16 15 64 15 66 37C58 40 48 36 45 41V62C44 65 36 65 35 62V41C32 36 22 40 14 37Z" fill="#F7ECDC"/><path d="M24 34C28 26 52 26 56 34C50 33 46 32 44 38H36C34 32 30 33 24 34Z" fill="#B99C7E"/>',
  feta: () => [[30, 34, 8], [50, 48, -14]].map(([x, y, a]) => turned(x, y, a, body('<rect x="-14" y="-12" width="28" height="24" rx="4"/>', ['#FFFFFF', '#F8F5EA', '#D2CAB4'], { edge: 3 }))).join(''),
  mozzarella: () => body('<path d="M8 42C4 22 26 8 44 12C64 10 78 26 72 46C72 64 52 72 38 68C20 70 8 60 8 42Z"/>', ['#FFFFFF', '#FFF9E8', '#EBDDB8'], { edge: 5, shine: 0.9, inside: '<ellipse cx="52" cy="52" rx="9" ry="6" fill="#E9B868" opacity=".45" filter="url(#tiny)"/>' }),
  gouda: () => body('<path d="M6 46C2 30 20 30 24 18C36 6 50 20 62 18C78 28 66 42 74 54C64 70 50 58 38 68C22 70 8 62 6 46Z"/>', ['#FFE993', '#FFCB4A', '#E9A22A'], { edge: 4, shine: 0.6, inside: '<ellipse cx="30" cy="50" rx="9" ry="6" fill="#D98A2A" opacity=".45" filter="url(#tiny)"/>' }),
  blue: () => body('<path d="M10 44C6 26 22 18 34 20C46 8 66 18 68 34C76 50 60 64 44 62C28 70 12 60 10 44Z"/>', ['#FFFFFF', '#F6F2DE', '#D8D0AE'], { edge: 4, inside: seeds(8, () => '<path d="M-6 0C-3 -4 3 -3 6 1C2 4 -3 4 -6 0Z" fill="#5B83A0" opacity=".85"/>', { cx: 40, cy: 42, rx: 22, ry: 18, gap: 10, seed: 6 }) }),
  parmesan: () => seeds(11, () => '<path d="M-11 2L-3 -5L12 -2L3 5Z" fill="#C9A24A" opacity=".5" transform="translate(1 2)"/><path d="M-11 2L-3 -5L12 -2L3 5Z" fill="#FFF0BE"/>', { cx: 40, cy: 40, rx: 24, ry: 22, gap: 11, seed: 8 }),
  fries: () => turned(40, 40, -58, body('<rect x="-34" y="-7" width="68" height="14" rx="3"/>', ['#FFEFA6', '#F9CB4A', '#D8962A'], { edge: 3, shine: 0.7 })),
}

/* ---------- Brote, 360 × 270 ---------- */

const WHEAT = ['#FFD68C', '#F0A94E', '#C97631'], BRIOCHE = ['#F7B968', '#D9812F', '#9A4C14'], DARK = ['#D9A062', '#A86A34', '#6E3C16'], FLAT = ['#FCE0AC', '#EDBB74', '#C78A46']
const crown = (tone, sesam) => body('<path d="M59 150C48 74 112 34 180 34C248 34 312 74 301 150C298 164 62 164 59 150Z"/>', tone, { edge: 14, inside: (sesam ? seeds(34, sesame, { cx: 176, cy: 88, rx: 88, ry: 36, gap: 17, seed: 12 }) : '') + '<ellipse cx="136" cy="70" rx="46" ry="15" fill="#fff" opacity=".28" filter="url(#soft)" transform="rotate(-18 136 70)"/>' })
const heel = (tone) => body('<path d="M59 100H301C305 130 288 142 266 142H94C72 142 55 130 59 100Z"/>', tone, { edge: 10, inside: '<rect x="50" y="98" width="260" height="9" fill="#FFE9BE" opacity=".8"/>' })
const loaf = (tone, x0, x1) => body(`<path d="M${x0} 128C${x0 - 6} 88 ${x0 + 34} 72 ${x0 + 70} 70H${x1 - 70}C${x1 - 34} 72 ${x1 + 6} 88 ${x1} 128C${x1 - 4} 146 ${x0 + 4} 146 ${x0} 128Z"/>`, tone, { edge: 11, inside: Array.from({ length: Math.round((x1 - x0) / 56) }, (_, i) => line(`M${x0 + 34 + i * 54} 112C${x0 + 40 + i * 54} 98 ${x0 + 52 + i * 54} 88 ${x0 + 66 + i * 54} 82`, '#FFF1D2', 8, 'opacity=".8"')).join('') })
const sole = (tone, x0, x1) => body(`<path d="M${x0} 100H${x1}C${x1 + 4} 122 ${x1 - 10} 134 ${x1 - 32} 134H${x0 + 32}C${x0 + 10} 134 ${x0 - 4} 122 ${x0} 100Z"/>`, tone, { edge: 8, inside: `<rect x="${x0 - 8}" y="98" width="${x1 - x0 + 16}" height="8" fill="#FFE9BE" opacity=".75"/>` })
const blisters = (seed, cx, cy, rx, ry) => seeds(16, (k) => `<ellipse rx="${6 + k * 8}" ry="${4 + k * 4}" fill="#B9702A" opacity=".34" filter="url(#tiny)"/>`, { cx, cy, rx, ry, gap: 22, seed })
const BREADS = {
  'bun-top': () => crown(WHEAT, true), 'bun-bottom': () => heel(WHEAT), 'brioche-top': () => crown(BRIOCHE, false), 'brioche-bottom': () => heel(BRIOCHE),
  'sub-top': () => loaf(WHEAT, 58, 302), 'sub-bottom': () => sole(WHEAT, 58, 302), 'subdark-top': () => loaf(DARK, 58, 302), 'subdark-bottom': () => sole(DARK, 58, 302),
  'long-top': () => loaf(WHEAT, 10, 350), 'long-bottom': () => sole(WHEAT, 10, 350), 'longdark-top': () => loaf(DARK, 10, 350), 'longdark-bottom': () => sole(DARK, 10, 350),
  plate: () => body(ellipse(180, 118, 150, 22), ['#FFFFFF', '#EFECE6', '#C6C1B7'], { edge: 6 }) + '<ellipse cx="180" cy="115" rx="112" ry="13" fill="#D9D4CA" opacity=".55"/>',
  // Tasche: hinten hoch, vorn niedriger, dazwischen liegt die Füllung
  'pocket-back': () => body('<path d="M22 150C22 66 96 26 180 26C264 26 338 66 338 150C338 200 300 240 180 240C60 240 22 200 22 150Z"/>', FLAT, { edge: 12, inside: blisters(4, 180, 80, 130, 44) }) + '<path d="M44 150C52 92 110 62 180 62C250 62 308 92 316 150Z" fill="#8A4F1E" opacity=".28"/>',
  'pocket-front': () => body('<path d="M22 146C54 168 112 176 180 176C248 176 306 168 338 146C346 214 284 256 180 256C76 256 14 214 22 146Z"/>', FLAT, { edge: 11, inside: blisters(7, 180, 212, 136, 34) + seeds(26, sesame, { cx: 180, cy: 212, rx: 130, ry: 30, gap: 18, seed: 5 }) }) + line('M26 150C60 171 116 178 180 178C244 178 300 171 334 150', '#FFF1D2', 5, 'opacity=".9"'),
  'wrap-back': () => body('<path d="M88 96C92 66 268 66 272 96L262 250H98Z"/>', ['#FFF4DC', '#F6DDB0', '#D9AE72'], { edge: 10 }) + '<ellipse cx="180" cy="98" rx="84" ry="24" fill="#8A4F1E" opacity=".34"/>',
  'wrap-front': () => body('<path d="M88 98C108 126 252 126 272 98L256 246C254 262 106 262 104 246Z"/>', ['#FFF4DC', '#F6DDB0', '#D9AE72'], { edge: 9, inside: blisters(6, 180, 150, 70, 26) }) + body('<path d="M95 164L268 146L257 246C254 264 106 264 103 246Z"/>', ['#FFFFFF', '#F3F4EF', '#CDD2C6'], { edge: 7, inside: [120, 160, 200, 240].map((x) => line(`M${x} 150L${x - 10} 262`, '#5E9430', 9, 'opacity=".75"')).join('') }),
  'tray-back': () => body('<path d="M52 118H308L296 150H64Z"/>', ['#EFE6D8', '#DCCFBB', '#B9A98F'], { edge: 6 }),
  'tray-front': () => body('<path d="M40 150H320L296 246C294 256 286 260 276 260H84C74 260 66 256 64 246Z"/>', ['#FFFFFF', '#F6EFE4', '#D8CAB4'], { edge: 8, inside: [64, 112, 160, 208, 256, 304].map((x) => `<path d="M${x - 9} 150L${x - 9 + (180 - x) * 0.12} 262" stroke="#E2473C" stroke-width="16" opacity=".9"/>`).join('') }) + line('M42 151H318', '#fff', 5),
  pizza: () => body(ellipse(180, 138, 126, 126), FLAT, { edge: 16, inside: blisters(9, 180, 138, 116, 116) }) + '<circle cx="180" cy="138" r="104" fill="#F6DCA6"/><circle cx="180" cy="138" r="100" fill="#FBE8BE"/>',
  sauce: () => body('<path d="M180 40C214 36 252 56 266 92C284 120 280 158 262 188C244 222 208 238 178 237C142 240 104 220 90 186C74 156 78 112 94 86C112 54 148 38 180 40Z"/>', ['#F0694A', '#D8432A', '#AE2A16'], { edge: 7, shine: 0.25, inside: seeds(26, (k) => `<ellipse rx="${6 + k * 9}" ry="${4 + k * 4}" fill="${k < 0.5 ? '#FF8E6C' : '#B02C18'}" opacity=".4" filter="url(#tiny)"/>`, { cx: 180, cy: 138, rx: 84, ry: 84, gap: 20, seed: 4 }) }),
}

await paint(named('row', ROWS), out, [270, 90], [540, 180])
await paint(named('bit', BITS), out, [80, 80], [128, 128])
await paint(BREADS, out, [360, 270], [720, 540])
