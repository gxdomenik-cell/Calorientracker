import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, expect, test } from '@playwright/test'
import sharp from 'sharp'
import { barcodeSvg, entry, Server, session, signedIn } from './mock.ts'

const URL = 'http://localhost:4173/Calorientracker/'
const HOST = 'https://pihvkoicldgcddmopcwj.supabase.co/**'

async function withCamera(svg: Buffer) {
  const frame = await sharp(svg).flatten().jpeg({ quality: 95 }).toBuffer()
  const video = join(mkdtempSync(join(tmpdir(), 'kamera-')), 'kamera.mjpeg')
  writeFileSync(video, Buffer.concat(Array.from({ length: 10 }, () => frame)))
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`] })
  const context = await browser.newContext({ permissions: ['camera'], viewport: { width: 390, height: 844 } })
  return { browser, page: await context.newPage() }
}

test('Die Kamera erkennt einen Strichcode von allein', async () => {
  const { browser, page } = await withCamera(barcodeSvg('4006381333931'))
  const outside: string[] = []
  page.on('request', (r) => { if (!/localhost|supabase\.co|^data:|^blob:/.test(r.url())) outside.push(r.url()) })
  const server = new Server()
  server.functions['kz-barcode'] = () => ({ body: { found: false } })
  await page.route(HOST, (r) => server.handle(r))
  await signedIn(page)
  await page.goto(`${URL}#/scan`)
  await expect(page.getByRole('heading', { name: 'Neues Produkt' })).toBeVisible({ timeout: 15_000 })
  expect(server.calls).toMatchObject([{ name: 'kz-barcode', body: { barcode: '4006381333931' } }])
  expect(outside).toEqual([])
  await browser.close()
})

test('Der Auslöser fotografiert und schickt nur den sichtbaren Ausschnitt', async () => {
  const { browser, page } = await withCamera(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#b3132b"/></svg>'))
  const server = new Server()
  server.functions['kz-scan'] = () => ({ body: { kind: 'none', is_food: false, meal_name: '', icon: 'other', items: [], hidden_fat_question: null } })
  await page.route(HOST, (r) => server.handle(r))
  await signedIn(page)
  await page.goto(`${URL}#/scan`)
  await expect.poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/kamera.png` })
  await page.getByRole('button', { name: 'Fotografieren' }).click()
  await expect(page.getByRole('alert')).toHaveText('Hier habe ich kein Essen erkannt.')
  const meta = await sharp(Buffer.from((server.calls[0].body as { image: string }).image, 'base64')).metadata()
  expect(meta.height).toBeGreaterThan(meta.width! * 1.9)
  await page.getByRole('button', { name: 'Noch einmal' }).click()
  await expect(page.locator('video')).toBeVisible()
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
  await expect(page.locator('.food-row')).toContainText('Suppe')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.evaluate((s) => localStorage.setItem('kz-auth', s), JSON.stringify({ ...session(), expires_at: 1 }))
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Heute' })).toBeVisible({ timeout: 5000 })
  await expect(page.locator('.food-row')).toContainText('Suppe')

  // Im Zwischenspeicher der App liegt nur die Oberfläche
  const cached = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => r.url)))).flat())
  expect(cached.length).toBeGreaterThan(5)
  expect(cached.filter((u) => !u.startsWith('http://localhost:4173/'))).toEqual([])
  await browser.close()
})
