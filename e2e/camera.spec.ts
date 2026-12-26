import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, expect, type Page, test } from '@playwright/test'
import sharp from 'sharp'
import { barcodeSvg, entry, Server, signedIn } from './mock.ts'

const URL = 'http://localhost:4173/Calorientracker/'
const HOST = 'https://pihvkoicldgcddmopcwj.supabase.co/**'
const SHOTS = process.env.SHOTS
const CODE = '4006381333931'
const NOTHING = { kind: 'none', is_food: false, meal_name: '', icon: 'other', items: [], hidden_fat_question: null }
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'de-DE' }

/** Ein Handybild, hochkant. Der Strichcode liegt auf der Höhe y. */
const portrait = (y: number, bar = 3) => barcodeSvg(CODE, { width: 1080, height: 1920, x: Math.round(540 - 47.5 * bar), y, bar, tall: 150 })
const IN_SQUARE = portrait(Math.round(1920 * 0.42) - 75)
const BELOW = portrait(1250)
/** Gleich unter dem Viereck, höchstens ein Rand ragt in den weiteren Blick. */
const NEXT_TO = portrait(980)
/** Mittig im Viereck, aber stark schräg. */
const SLANTED = sharp(barcodeSvg(CODE, { width: 380, height: 210, x: 47, y: 30, bar: 3, tall: 150 })).rotate(35, { background: '#fff' }).png().toBuffer({ resolveWithObject: true })
  .then(({ data, info }) => sharp({ create: { width: 1080, height: 1920, channels: 3, background: '#fff' } }).composite([{ input: data, left: Math.round(540 - info.width / 2), top: Math.round(1920 * 0.42 - info.height / 2) }]).png().toBuffer())
/** So nah, dass er links und rechts über das Viereck hinausragt. */
const TOO_CLOSE = portrait(Math.round(1920 * 0.42) - 75, 5)

interface Watched extends Window { opened: number; streams: MediaStream[] }
async function phone(frame: Buffer | null) {
  const args: string[] = []
  if (frame) {
    const jpeg = await sharp(frame).flatten().jpeg({ quality: 95 }).toBuffer()
    const video = join(mkdtempSync(join(tmpdir(), 'kamera-')), 'kamera.mjpeg')
    writeFileSync(video, Buffer.concat(Array.from({ length: 6 }, () => jpeg)))
    args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`)
  }
  const browser = await chromium.launch({ args })
  const context = await browser.newContext({ ...PHONE, permissions: frame ? ['camera'] : [] })
  const page = await context.newPage()
  const server = new Server()
  const problems: string[] = []
  page.on('pageerror', (e) => problems.push(e.message))
  await page.addInitScript((live) => {
    const w = window as unknown as Watched
    Object.assign(w, { opened: 0, streams: [] })
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (c) => {
      w.opened++
      // Wie in einer Seite, die die Kamera nicht freigibt: sofort abgelehnt, ohne zu fragen
      if (!live) throw new DOMException('gesperrt', 'NotAllowedError')
      const stream = await real(c)
      w.streams.push(stream)
      return stream
    }
  }, frame !== null)
  await page.route(HOST, (r) => server.handle(r))
  await signedIn(page)
  return { page, server, close: async () => { await browser.close(); expect(problems).toEqual([]) } }
}
const opened = (page: Page) => page.evaluate(() => (window as unknown as Watched).opened)
/** Das Bild läuft und ist wirklich zu sehen, nicht nur schwarz. */
async function seesPicture(page: Page) {
  await expect.poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => {
    if (!v.videoWidth || v.paused) return 0
    const c = document.createElement('canvas')
    c.width = c.height = 1
    const ctx = c.getContext('2d')!
    ctx.drawImage(v, 0, 0, 1, 1)
    return ctx.getImageData(0, 0, 1, 1).data[0]
  })).toBeGreaterThan(60)
}
const snap = (page: Page) => page.locator('.snap')
async function hold(page: Page, name: string) {
  await snap(page).dispatchEvent('contextmenu')
  await page.waitForTimeout(600)
  await page.locator('.drops button').filter({ hasText: name }).click()
}
const mode = (page: Page, name: string) => page.getByRole('group', { name: 'Was möchtest du scannen?' }).getByRole('button', { name })

test('Die Kamera erscheint über jeden Knopf, der zu ihr führt', async () => {
  const { page, close } = await phone(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><rect width="1080" height="1920" fill="#c96"/></svg>'))
  await page.goto(URL)
  for (const [way, chosen] of [['tippen', 'KI-Scan'], ['KI-Scan', 'KI-Scan'], ['Barcode', 'Barcode'], ['Tabelle', 'Tabelle'], ['Speisekarte', 'Speisekarte']] as const) {
    if (way === 'tippen') await snap(page).tap()
    else await hold(page, way)
    await seesPicture(page)
    await expect(mode(page, chosen)).toHaveAttribute('aria-pressed', 'true')
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/kamera-${way}.png` })
    await page.getByRole('button', { name: 'Schließen' }).click()
    await expect(snap(page)).toBeVisible()
  }
  await page.goto(`${URL}#/scan?mahlzeit=mittag`)
  await seesPicture(page)

  // Umschalten lässt die Kamera einfach weiterlaufen
  const before = await opened(page)
  for (const [name, hash] of [['Barcode', '#/scan?art=barcode&mahlzeit=mittag'], ['Tabelle', '#/scan?art=tabelle&mahlzeit=mittag'], ['KI-Scan', '#/scan?mahlzeit=mittag']] as const) {
    await mode(page, name).click()
    await expect(mode(page, name)).toHaveAttribute('aria-pressed', 'true')
    expect(new globalThis.URL(page.url()).hash).toBe(hash)
    await seesPicture(page)
  }
  expect(await opened(page)).toBe(before)

  // Beendet das Handy die Kamera, etwa nach einem Anruf, startet sie von selbst neu
  await page.evaluate(() => { const [track] = (window as unknown as Watched).streams.at(-1)!.getVideoTracks(); track.stop(); track.dispatchEvent(new Event('ended')) })
  await expect.poll(() => opened(page)).toBe(before + 1)
  await seesPicture(page)
  await close()
})

test('Barcode: nur was im kleinen Viereck liegt, wird gelesen', async () => {
  const [inside, below] = await Promise.all([phone(IN_SQUARE), phone(BELOW)])
  for (const { server } of [inside, below]) server.functions['kz-barcode'] = () => ({ body: { found: false } })
  await Promise.all([inside, below].map(async ({ page }) => { await page.goto(`${URL}#/scan?art=barcode`); await seesPicture(page) }))
  const square = (await below.page.locator('.finder').boundingBox())!
  expect(square.width).toBeLessThanOrEqual(260)
  expect(square.height).toBeLessThan(150)
  await expect(below.page.getByText('Barcode ins Viereck halten')).toBeVisible()
  if (SHOTS) await below.page.screenshot({ path: `${SHOTS}/kamera-daneben.png` })

  await expect(inside.page.getByRole('heading', { name: 'Neues Produkt' })).toBeVisible({ timeout: 15_000 })
  expect(inside.server.calls).toMatchObject([{ name: 'kz-barcode', body: { barcode: CODE } }])
  // Derselbe Strichcode, aber unter dem Viereck: Hier passiert nichts
  await below.page.waitForTimeout(1500)
  expect(below.server.calls).toHaveLength(0)
  await expect(below.page.getByRole('dialog')).toHaveCount(0)
  // Auch nicht, wenn die App nach ein paar Versuchen weiter um das Viereck herum sucht
  await below.page.waitForTimeout(1500)
  expect(below.server.calls).toHaveLength(0)
  // Der KI-Scan nimmt das ganze Bild
  await mode(below.page, 'KI-Scan').click()
  await expect(below.page.getByRole('heading', { name: 'Neues Produkt' })).toBeVisible({ timeout: 15_000 })

  // Weiter zur Tabelle und mit dem X zurück zum Viereck
  await inside.page.getByRole('button', { name: 'Tabelle fotografieren' }).click()
  await expect(inside.page.locator('.finder.tabelle')).toBeVisible()
  await inside.page.getByRole('button', { name: 'Schließen' }).click()
  await expect(inside.page.locator('.finder.barcode')).toBeVisible()
  await Promise.all([inside.close(), below.close()])
})

test('Barcode: schräg oder zu nah klappt auch, direkt neben dem Viereck passiert nichts', async () => {
  const all = await Promise.all([phone(await SLANTED), phone(TOO_CLOSE), phone(NEXT_TO)])
  for (const { server } of all) server.functions['kz-barcode'] = () => ({ body: { found: false } })
  await Promise.all(all.map(async ({ page }) => { await page.goto(`${URL}#/scan?art=barcode`); await seesPicture(page) }))
  const [slanted, close, beside] = all
  for (const { page, server } of [slanted, close]) {
    await expect(page.getByRole('heading', { name: 'Neues Produkt' })).toBeVisible({ timeout: 15_000 })
    expect(server.calls).toMatchObject([{ name: 'kz-barcode', body: { barcode: CODE } }])
  }
  await beside.page.waitForTimeout(2500)
  expect(beside.server.calls).toHaveLength(0)
  await Promise.all(all.map((p) => p.close()))
})

test('Der Auslöser schickt beim KI-Scan das sichtbare Bild, bei der Tabelle nur den Rahmen', async () => {
  const { page, server, close } = await phone(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><rect width="1080" height="1920" fill="#b3132b"/></svg>'))
  server.functions['kz-scan'] = (b) => ({ body: b.mode === 'label' ? { is_label: false } : NOTHING })
  const size = async (n: number) => sharp(Buffer.from((server.calls[n].body as { image: string }).image, 'base64')).metadata()
  await page.goto(`${URL}#/scan`)
  await seesPicture(page)
  await page.getByRole('button', { name: 'Fotografieren' }).click()
  await expect(page.getByRole('alert')).toHaveText('Hier habe ich kein Essen erkannt.')
  const all = await size(0)
  expect(all.height).toBeGreaterThan(all.width! * 1.9)
  await page.getByRole('button', { name: 'Noch einmal' }).click()
  await mode(page, 'Tabelle').click()
  await seesPicture(page)
  await page.getByRole('button', { name: 'Fotografieren' }).click()
  await expect(page.getByRole('alert')).toHaveText('Hier ist keine Nährwerttabelle zu sehen.')
  const table = await size(1)
  expect(table.width! / table.height!).toBeGreaterThan(0.75)
  expect(table.width! / table.height!).toBeLessThan(0.9)
  expect(server.calls.map((c) => c.body.mode)).toEqual(['meal', 'label'])
  await close()
})

test('Ohne Live-Bild öffnet jeder Knopf gleich die Handykamera', async () => {
  const { page, server, close } = await phone(null)
  server.functions['kz-barcode'] = () => ({ body: { found: true, product: { barcode: CODE, name: 'Kekse', brand: null, base_unit: 'g', size: null, serving: 25, kcal: 480, protein: 6, carbs: 62, fat: 22, sugar: null, fiber: null, sat_fat: null, salt: null, prepared: false, image: null } } })
  server.functions['kz-scan'] = () => ({ body: NOTHING })
  server.tables.kz_entries = [entry({ name: 'Suppe', time: '00:01', kcal: 300 })] as never
  await page.goto(URL)
  const chooser = () => page.waitForEvent('filechooser', { timeout: 5000 })
  const jpg = async (svg: Buffer) => ({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await sharp(svg).flatten().jpeg().toBuffer() })

  // Beim ersten Mal versucht die App das Live-Bild und zeigt dann den Knopf für die Handykamera. Danach weiß sie Bescheid
  await snap(page).tap()
  await expect(page.getByText('Das Live-Bild ist hier gesperrt.')).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/kamera-gesperrt.png` })
  let next = chooser()
  await page.getByRole('button', { name: 'Foto machen' }).click()
  await next
  await page.getByRole('button', { name: 'Schließen' }).click()

  for (const [way, button] of [['KI-Scan', 'Foto machen'], ['Tabelle', 'Tabelle fotografieren'], ['Speisekarte', 'Speisekarte fotografieren'], ['Barcode', 'Barcode fotografieren']] as const) {
    next = chooser()
    await hold(page, way)
    await next
    // Wer abbricht, findet denselben Knopf noch einmal groß vor
    next = chooser()
    await page.getByRole('button', { name: button }).click()
    if (way === 'Barcode') await (await next).setFiles(await jpg(portrait(300, 2)))
    else { await next; await page.getByRole('button', { name: 'Schließen' }).click() }
  }
  // Auch ein kleiner Strichcode am Bildrand zählt, wenn es ausdrücklich um einen Barcode geht
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Kekse')
  expect(server.calls.map((c) => c.name)).toEqual(['kz-barcode'])

  await page.goto(`${URL}#/heute`)
  next = chooser()
  await snap(page).tap()
  await (await next).setFiles(await jpg(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#7a5"/></svg>')))
  await expect(page.getByRole('alert')).toHaveText('Hier habe ich kein Essen erkannt.')
  next = chooser()
  await page.getByRole('button', { name: 'Noch einmal' }).click()
  await next
  const tries = await opened(page)
  await page.getByRole('button', { name: 'Live-Bild noch einmal versuchen' }).click()
  await expect.poll(() => opened(page)).toBe(tries + 1)
  await expect(page.getByText('Immer noch gesperrt.')).toBeVisible()
  await close()
})

test('Ist das Foto schneller da als die Foto-Seite, geht es nicht verloren', async () => {
  const { page, server, close } = await phone(null)
  server.functions['kz-scan'] = () => ({ body: NOTHING })
  await page.goto(URL)
  await snap(page).tap()
  await expect(page.getByText('Das Live-Bild ist hier gesperrt.')).toBeVisible()
  // Das Foto kommt noch im selben Fingertipp, bevor die App die Seite wechselt
  await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 60, height: 80 })
    canvas.getContext('2d')!.fillRect(0, 0, 60, 80)
    const photo = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/jpeg'))
    HTMLInputElement.prototype.click = function () {
      const files = new DataTransfer()
      files.items.add(new File([photo], 'a.jpg', { type: 'image/jpeg' }))
      this.files = files.files
      this.dispatchEvent(new Event('change'))
    }
  })
  // Auch von der Seite Bewegung aus, die selbst Bilder annimmt
  for (const from of ['heute', 'bewegung']) {
    await page.goto(`${URL}#/${from}`)
    await snap(page).tap()
    await expect(page.getByRole('alert')).toHaveText('Hier habe ich kein Essen erkannt.')
  }
  expect(server.calls.map((c) => c.body.mode)).toEqual(['meal', 'meal'])
  await close()
})

test('Beendet das Handy das Live-Bild, während die Fotoauswahl offen ist, kommt das Foto trotzdem an', async () => {
  const { page, server, close } = await phone(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><rect width="1080" height="1920" fill="#c96"/></svg>'))
  server.functions['kz-scan'] = () => ({ body: NOTHING })
  await page.goto(`${URL}#/scan`)
  await seesPicture(page)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Aus der Galerie' }).click()
  const picker = await chooser
  // So verhält sich das iPhone, sobald in der Auswahl „Foto aufnehmen“ gewählt wird: Kamera weg und belegt
  await page.evaluate(() => {
    const w = window as unknown as Watched & { real?: MediaDevices['getUserMedia'] }
    w.real = navigator.mediaDevices.getUserMedia
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('belegt', 'NotReadableError') }
    const [track] = w.streams.at(-1)!.getVideoTracks()
    track.stop()
    track.dispatchEvent(new Event('ended'))
  })
  await expect(page.getByText('Die Kamera wird gerade von einer anderen App benutzt.')).toBeVisible()
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = (window as unknown as { real: MediaDevices['getUserMedia'] }).real })
  await picker.setFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await sharp({ create: { width: 600, height: 800, channels: 3, background: '#7a5' } }).jpeg().toBuffer() })
  await expect(page.getByRole('alert')).toHaveText('Hier habe ich kein Essen erkannt.')
  expect(server.calls.map((c) => c.body.mode)).toEqual(['meal'])
  await page.getByRole('button', { name: 'Noch einmal' }).click()
  await seesPicture(page)
  await close()
})
