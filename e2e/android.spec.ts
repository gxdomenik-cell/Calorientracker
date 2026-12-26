import { devices, type Page } from '@playwright/test'
import { expect, test } from './mock.ts'

const { defaultBrowserType: _, ...galaxy } = devices['Galaxy S24']
test.use({ ...galaxy })

interface Phone extends Window { opens: string[]; lights: boolean[]; frozen: boolean }
interface Trait { /** So viele Versuche scheitern, weil die Kamera noch belegt ist. */ busy?: number; /** Nach so vielen ms meldet die Kamera ihr Licht. */ late?: number; /** So oft klappt das Licht nicht. */ dark?: number }

/** Ein Handy wie viele Galaxy-Modelle: zwei Kameras vorn, zwei hinten. Ohne genaue Wahl kommt das Weitwinkel, Licht hat nur die Hauptkamera mit der Nummer 0. */
async function handset(page: Page, trait: Trait = {}) {
  await page.addInitScript(({ busy = 0, late = 0, dark = 0 }) => {
    const w = window as unknown as Phone
    Object.assign(w, { opens: [], lights: [], frozen: false })
    const list = [['a1', 'camera2 1, facing front'], ['a3', 'camera2 3, facing front'], ['a2', 'camera2 2, facing back'], ['a0', 'camera2 0, facing back']]
    let allowed = false
    let left = busy
    let fails = dark
    const media = navigator.mediaDevices
    media.enumerateDevices = async () => list.map(([deviceId, label]) => ({ kind: 'videoinput', groupId: '', deviceId: allowed ? deviceId : '', label: allowed ? label : '', toJSON: () => '' }) as MediaDeviceInfo)
    media.getUserMedia = async (c) => {
      const video = c!.video as MediaTrackConstraints
      const id = (video.deviceId as ConstrainDOMStringParameters | undefined)?.exact as string | undefined ?? 'a2'
      if (left > 0) { left--; throw new DOMException('Could not start video source', 'NotReadableError') }
      allowed = true
      w.opens.push(id)
      const canvas = Object.assign(document.createElement('canvas'), { width: 720, height: 960 })
      const ctx = canvas.getContext('2d')!
      let n = 0
      const timer = setInterval(() => { if (w.frozen) return; ctx.fillStyle = `hsl(${n++ % 360} 60% 50%)`; ctx.fillRect(0, 0, 720, 960) }, 40)
      const stream = canvas.captureStream(25)
      const [track] = stream.getVideoTracks()
      const born = performance.now()
      const stop = track.stop.bind(track)
      track.stop = () => { clearInterval(timer); stop() }
      track.getSettings = () => ({ deviceId: id })
      track.getCapabilities = () => ({ deviceId: id, ...(id === 'a0' && performance.now() - born >= late ? { torch: true } : {}) }) as MediaTrackCapabilities
      track.applyConstraints = async (k) => {
        const { torch } = k!.advanced![0] as { torch: boolean }
        if (fails > 0) { fails--; throw new DOMException('setPhotoOptions failed', 'OperationError') }
        w.lights.push(torch)
      }
      return stream
    }
  }, trait)
}
const of = <K extends 'opens' | 'lights'>(page: Page, key: K) => page.evaluate((k) => (window as unknown as Phone)[k], key)
const light = (page: Page) => page.getByRole('button', { name: 'Licht' })
const away = (page: Page, hidden: boolean) => page.evaluate((h) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') })
  document.dispatchEvent(new Event('visibilitychange'))
}, hidden)

test('Mehrere Kameras hinten: Die App nimmt die Hauptkamera, dort gibt es das Licht', async ({ page }) => {
  await handset(page, { late: 900 })
  await page.goto('#/scan')
  await expect(light(page)).toBeVisible()
  expect((await of(page, 'opens')).at(-1)).toBe('a0')
  // Beim nächsten Mal gleich die richtige
  const before = (await of(page, 'opens')).length
  await page.getByRole('button', { name: 'Schließen' }).click()
  await page.locator('.snap').click()
  await expect(light(page)).toBeVisible()
  expect((await of(page, 'opens')).slice(before)).toEqual(['a0'])
  // In jeder Art da und an derselben Stelle
  for (const name of ['Barcode', 'Tabelle', 'Speisekarte', 'KI-Scan']) {
    await page.getByRole('group', { name: 'Was möchtest du scannen?' }).getByRole('button', { name }).click()
    await expect(light(page)).toBeInViewport({ ratio: 1 })
  }
})

test('Licht: an, aus, und nach einem Wechsel in eine andere App stimmt die Anzeige', async ({ page }) => {
  await handset(page, { dark: 1 })
  await page.goto('#/scan?art=barcode')
  // Direkt nach dem Start lehnt die Kamera manchmal einmal ab
  await light(page).click()
  await expect(light(page)).toHaveAttribute('aria-pressed', 'true')
  await light(page).click()
  await expect(light(page)).toHaveAttribute('aria-pressed', 'false')
  await light(page).click()
  await expect(light(page)).toHaveAttribute('aria-pressed', 'true')
  await away(page, true)
  await away(page, false)
  await expect(light(page)).toHaveAttribute('aria-pressed', 'false')
  await light(page).click()
  await expect(light(page)).toHaveAttribute('aria-pressed', 'true')
  expect(await of(page, 'lights')).toEqual([true, false, true, false, true])
})

test('Die Kamera ist noch kurz belegt: Die App versucht es gleich noch einmal', async ({ page }) => {
  await handset(page, { busy: 2 })
  await page.goto('#/scan')
  await expect(light(page)).toBeVisible()
  await expect(page.locator('.camera-off')).toHaveCount(0)
})

test('Bleibt das Bild nach der Rückkehr stehen, startet die Kamera neu', async ({ page }) => {
  await handset(page)
  await page.goto('#/scan')
  await expect(light(page)).toBeVisible()
  const before = (await of(page, 'opens')).length
  await away(page, true)
  await page.evaluate(() => { (window as unknown as Phone).frozen = true })
  await away(page, false)
  await expect.poll(async () => (await of(page, 'opens')).length, { timeout: 6000 }).toBe(before + 1)
  // Läuft das Bild weiter, bleibt alles, wie es ist
  await page.evaluate(() => { (window as unknown as Phone).frozen = false })
  await page.waitForTimeout(400)
  await away(page, true)
  await away(page, false)
  await page.waitForTimeout(3000)
  expect((await of(page, 'opens')).length).toBe(before + 1)
})
