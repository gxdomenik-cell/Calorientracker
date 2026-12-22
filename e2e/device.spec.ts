import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, expect, test } from '@playwright/test'
import sharp from 'sharp'
import { entry, Server, session, signedIn } from './mock.ts'

const URL = 'http://localhost:4173/Calorientracker/'
const HOST = 'https://pihvkoicldgcddmopcwj.supabase.co/**'

/** Zeichnet einen EAN-13-Strichcode. */
function barcodeSvg(code: string) {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
  const parity = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][Number(code[0])]
  const flip = (s: string) => [...s].map((c) => (c === '1' ? '0' : '1')).join('')
  const left = [...code.slice(1, 7)].map((d, i) => (parity[i] === 'L' ? L[Number(d)] : [...flip(L[Number(d)])].reverse().join(''))).join('')
  const bits = `101${left}01010${[...code.slice(7)].map((d) => flip(L[Number(d)])).join('')}101`
  const bars = [...bits].map((b, i) => (b === '1' ? `<rect x="${178 + i * 3}" y="130" width="3" height="190"/>` : '')).join('')
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#fff"/>${bars}</svg>`)
}

test('Die Kamera erkennt einen Strichcode', async () => {
  const frame = await sharp(barcodeSvg('4006381333931')).flatten().jpeg({ quality: 95 }).toBuffer()
  const video = join(mkdtempSync(join(tmpdir(), 'kamera-')), 'kamera.mjpeg')
  writeFileSync(video, Buffer.concat(Array.from({ length: 10 }, () => frame)))
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`] })
  const context = await browser.newContext({ permissions: ['camera'] })
  const page = await context.newPage()
  const outside: string[] = []
  page.on('request', (r) => { if (!/localhost|supabase\.co|^data:|^blob:/.test(r.url())) outside.push(r.url()) })
  const server = new Server()
  server.functions['kz-barcode'] = () => ({ body: { found: false } })
  await page.route(HOST, (r) => server.handle(r))
  await signedIn(page)
  await page.goto(`${URL}#/barcode`)
  await expect(page.getByRole('heading', { name: 'Produkt nicht bekannt' })).toBeVisible({ timeout: 15_000 })
  expect(server.calls).toMatchObject([{ name: 'kz-barcode', body: { barcode: '4006381333931' } }])
  expect(outside).toEqual([])
  await browser.close()
})

test('Installierte App startet offline, auch mit abgelaufener Anmeldung', async () => {
  const browser = await chromium.launch()
  const context = await browser.newContext({ serviceWorkers: 'allow' })
  const page = await context.newPage()
  const server = new Server()
  server.tables.kz_entries = [entry({ name: 'Suppe', time: '00:01', kcal: 300 })] as never
  await context.route(HOST, (r) => server.handle(r))
  await signedIn(page)
  await page.goto(URL)
  await expect(page.locator('.recent-row')).toContainText('Suppe')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.evaluate((s) => localStorage.setItem('kz-auth', s), JSON.stringify({ ...session(), expires_at: 1 }))
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Hallo, Domenik!' })).toBeVisible({ timeout: 5000 })
  await expect(page.locator('.recent-row')).toContainText('Suppe')

  // Im Zwischenspeicher der App liegt nur die Oberfläche
  const cached = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => r.url)))).flat())
  expect(cached.length).toBeGreaterThan(5)
  expect(cached.filter((u) => !u.startsWith('http://localhost:4173/'))).toEqual([])
  await browser.close()
})
