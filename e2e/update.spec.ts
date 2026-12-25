import { NEWS } from '../src/data/news.ts'
import { entry, expect, test } from './mock.ts'
import type { Page } from '@playwright/test'

/** Ein Dienst, der eine fertig geladene neue Version bereithält. Nach dem Wechsel ist sie aktiv und nichts wartet mehr. */
const waitingVersion = (page: Page) => page.addInitScript((id) => {
  const done = sessionStorage.getItem('gewechselt') === '1'
  if (done && localStorage.getItem('panda-neu') === id && !sessionStorage.getItem('gezeigt')) { localStorage.setItem('panda-neu', 'alt'); sessionStorage.setItem('gezeigt', '1') }
  const worker = Object.assign(new EventTarget(), { state: 'installed', postMessage(m: { type: string }) {
    if (m.type !== 'SKIP_WAITING') return
    sessionStorage.setItem('gewechselt', '1')
    this.state = 'activated'
    worker.dispatchEvent(new Event('statechange'))
  } })
  const registration = Object.assign(new EventTarget(), { waiting: done ? null : worker, installing: null, active: {}, update: async () => {} })
  Object.defineProperty(navigator, 'serviceWorker', { value: Object.assign(new EventTarget(), { controller: {}, register: async () => registration, ready: new Promise(() => {}), getRegistration: async () => registration }) })
}, NEWS.id)

test('Eine neue Version zeigt groß, dass sie lädt, und danach, was neu ist', async ({ page, server }) => {
  server.tables.kz_entries = [entry({ name: 'Suppe', time: '00:01', kcal: 300 })] as never
  await waitingVersion(page)
  await page.goto('')
  await expect(page.getByRole('heading', { name: 'Neue Version' })).toBeVisible()
  await expect(page.getByRole('progressbar', { name: 'Neue Version wird geladen' })).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  // Sie lädt von allein, ohne einen Tipp
  await expect(page.getByRole('heading', { name: 'Neu für dich' })).toBeVisible()
  for (const { label } of NEWS.tiles) await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Los geht’s' }).click()
  await expect(page.locator('.food-row')).toContainText('Suppe')
  // Beim nächsten Öffnen kommt sie nicht noch einmal
  await page.reload()
  await expect(page.locator('.food-row')).toContainText('Suppe')
  await expect(page.getByRole('heading', { name: 'Neu für dich' })).toHaveCount(0)
})

test('Wer gerade etwas eingibt, wird nicht unterbrochen', async ({ page }) => {
  await waitingVersion(page)
  await page.goto('#/liebling/neu')
  await page.getByRole('textbox', { name: 'Name der Mahlzeit' }).fill('Mein Frühstück')
  await page.waitForTimeout(1500)
  await expect(page.getByRole('heading', { name: 'Neue Version' })).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: 'Name der Mahlzeit' })).toHaveValue('Mein Frühstück')
  // Zurück auf der Hauptseite geht es los
  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect(page.getByRole('heading', { name: 'Neue Version' })).toBeVisible()
})

test('Die Kacheln führen direkt hin', async ({ page }) => {
  for (const { label, path } of [NEWS.big, ...NEWS.tiles]) {
    await page.goto('#/heute')
    await page.evaluate(() => localStorage.setItem('panda-neu', 'alt'))
    await page.reload()
    await page.getByRole('button', { name: label }).click()
    await expect(page).toHaveURL(new RegExp(`#${path}$`))
    await expect(page.locator('main:not(.fresh)')).toBeVisible()
  }
})

test.describe('Ohne Anmeldung', () => {
  test.use({ login: false })
  test('Wer neu dazukommt, sieht keine Neuigkeiten, und halb Getipptes bleibt stehen', async ({ page }) => {
    await waitingVersion(page)
    await page.goto('')
    await page.getByLabel('E-Mail').fill('a@b.de')
    await page.waitForTimeout(1200)
    await expect(page.getByLabel('E-Mail')).toHaveValue('a@b.de')
    await expect(page.getByRole('heading', { name: 'Neue Version' })).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('panda-neu'))).toBe(NEWS.id)
  })
})
