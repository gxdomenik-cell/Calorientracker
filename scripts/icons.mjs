// Erzeugt die App-Symbole aus dem gezeichneten Pandakopf. Aufruf: node scripts/icons.mjs
import { writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const head = `<circle cx="14.5" cy="14.5" r="12.5"/><circle cx="71.5" cy="14.5" r="12.5"/>
<path d="M43 5.5C64 5.5 82 19 82 42c0 20-17 29.5-39 29.5S4 62 4 42C4 19 22 5.5 43 5.5Z" fill="#fff" stroke="#0B0B0A" stroke-width="4.6"/>
<ellipse cx="26" cy="40" rx="8.7" ry="12" transform="rotate(38 26 40)"/><ellipse cx="60" cy="40" rx="8.7" ry="12" transform="rotate(-38 60 40)"/>
<path d="M43 47.5c4 0 6 1 6 3 0 2.3-3.4 5-6 5s-6-2.7-6-5c0-2 2-3 6-3Z"/>
<path d="M43 55v2.5m-6 .5c1.5 2.6 4.7 2.6 6-.3 1.3 2.9 4.5 2.9 6 .3" fill="none" stroke="#0B0B0A" stroke-width="2.2" stroke-linecap="round"/>`
const icon = (share, radius = 0) => {
  const width = 100 * share
  const scale = width / 86
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="${radius}" fill="#F7F6F5"/><g transform="translate(${(100 - width) / 2} ${(100 - 73 * scale) / 2}) scale(${scale})" fill="#0B0B0A">${head}</g></svg>`
}
await writeFile('public/icon.svg', icon(0.8, 22))
for (const [name, size, share] of [['icon-192', 192, 0.72], ['icon-512', 512, 0.72], ['icon-maskable-512', 512, 0.58], ['apple-touch-icon', 180, 0.72]])
  await sharp(Buffer.from(icon(share)), { density: 600 }).resize(size, size).png({ palette: true }).toFile(`public/${name}.png`)
