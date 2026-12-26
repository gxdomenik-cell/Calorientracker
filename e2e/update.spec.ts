import { NEWS, NOTES } from '../src/data/news.ts'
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

const PAGES = NEWS.chapters.length
const nextOn = (page: number) => (page === PAGES ? 'Alles gelesen' : 'Weiter')
/** Liest die offene Seite zu Ende: wartet, bis alles abgehakt ist, und scrollt, wo es nötig ist. Die Uhr läuft dabei vor. */
const readOn = async (page: Page, next: string) => {
  const button = page.locator('.action-bar button')
  for (let i = 0; i < 40; i++) {
    // Zwischen Lesen und Tippen kann der Knopf schon umgesprungen sein
    if (await button.innerText() === 'Weiter lesen') await page.getByRole('button', { name: 'Weiter lesen' }).click({ timeout: 700 }).catch(() => {})
    else if (await button.isEnabled()) return page.getByRole('button', { name: next, exact: true }).click()
    await page.clock.fastForward(4000)
    await page.waitForTimeout(25)
  }
  throw new Error('Die Seite lässt sich nicht zu Ende lesen')
}

test('Eine neue Version zeigt groß, dass sie lädt, und danach den Bericht Seite für Seite', async ({ page, server }) => {
  await page.clock.install()
  server.tables.kz_entries = [entry({ name: 'Suppe', time: '00:01', kcal: 300 })] as never
  await waitingVersion(page)
  await page.goto('')
  await expect(page.getByRole('heading', { name: 'Neue Version' })).toBeVisible()
  await expect(page.getByRole('progressbar', { name: 'Neue Version wird geladen' })).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  // Sie lädt von allein, ohne einen Tipp
  await expect(page.getByRole('heading', { name: 'Das ist neu' })).toBeVisible()
  for (const { title } of NEWS.chapters) await expect(page.locator('.report-start')).toContainText(title)
  await page.getByRole('button', { name: 'Lesen' }).click()
  for (const [i, { title, steps }] of NEWS.chapters.entries()) {
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await expect(page.getByRole('listitem')).toHaveCount(steps.length)
    await readOn(page, nextOn(i + 1))
  }
  await expect(page.getByRole('heading', { name: 'Probier es aus' })).toBeVisible()
  for (const { label } of NEWS.tiles) await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Los geht’s' }).click()
  await expect(page.locator('.food-row')).toContainText('Suppe')
  // Beim nächsten Öffnen kommt sie nicht noch einmal
  await page.reload()
  await expect(page.locator('.food-row')).toContainText('Suppe')
  await expect(page.locator('.fresh')).toHaveCount(0)
})

/** Als wäre gerade eine neue Version geladen worden. */
const freshly = async (page: Page, read?: number) => {
  await page.goto('#/heute')
  await page.evaluate(([id, n]) => {
    localStorage.setItem('panda-neu', 'alt')
    if (n === undefined) localStorage.removeItem('panda-bericht')
    else localStorage.setItem('panda-bericht', `${id}:${n}`)
  }, [NEWS.id, read] as const)
  await page.reload()
}

test('Der Bericht lässt sich nicht wegdrücken und geht nach einem Neustart auf derselben Seite weiter', async ({ page }) => {
  await freshly(page)
  const next = page.getByRole('button', { name: nextOn(1), exact: true })
  const second = page.getByRole('button', { name: nextOn(2), exact: true })
  await page.getByRole('button', { name: 'Lesen' }).click()
  // Kein Schließen, kein Überspringen, kein Menü
  await expect(page.getByRole('button')).toHaveCount(3)
  for (const name of ['Zurück', 'Panda antippen', 'Weiter']) await expect(page.getByRole('button', { name, exact: true })).toBeVisible()
  await expect(next).toBeDisabled()
  await expect(page.locator('.report-steps li.read')).toHaveCount(1)
  await expect(next).toBeDisabled()
  // Weder Escape noch die Zurück-Geste noch ein anderer Link führen vorbei
  await page.keyboard.press('Escape')
  await page.evaluate(() => { location.hash = '/verlauf' })
  await page.goBack()
  await expect(page.getByRole('heading', { name: NEWS.chapters[0].title })).toBeVisible()
  await page.clock.install()
  await page.reload()
  await expect(page.getByRole('heading', { name: NEWS.chapters[0].title })).toBeVisible()
  await expect(next).toBeDisabled()
  await readOn(page, 'Weiter')
  await expect(page.getByRole('heading', { name: NEWS.chapters[1].title })).toBeVisible()
  await expect(second).toBeDisabled()
  // Zurückblättern geht, Gelesenes muss niemand noch einmal abwarten
  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect(page.getByRole('heading', { name: NEWS.chapters[0].title })).toBeVisible()
  await expect(next).toBeEnabled()
  await page.reload()
  await expect(page.getByRole('heading', { name: NEWS.chapters[1].title })).toBeVisible()
  await expect(second).toBeDisabled()
})

test.describe('Kleines Handy', () => {
  test.use({ viewport: { width: 320, height: 480 } })
  test('Was unten verdeckt ist, zählt erst nach dem Scrollen als gelesen', async ({ page }) => {
    await page.clock.install()
    await freshly(page, 1)
    const steps = NEWS.chapters[0].steps.length
    await expect(page.locator('.report-steps li')).toHaveCount(steps)
    const further = page.getByRole('button', { name: 'Weiter lesen' })
    await expect.poll(async () => { await page.clock.fastForward(4000); return further.isVisible() }).toBe(true)
    // Auch nach langem Warten bleibt es dabei
    await page.clock.fastForward(60_000)
    await expect(further).toBeVisible()
    expect(await page.locator('.report-steps li.read').count()).toBeLessThan(steps)
    await readOn(page, 'Weiter')
    await expect(page.getByRole('heading', { name: NEWS.chapters[1].title })).toBeVisible()
  })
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
    await freshly(page, PAGES + 1)
    await page.getByRole('button', { name: label }).click()
    await expect(page).toHaveURL(new RegExp(`#${path}$`))
    await expect(page.locator('main:not(.fresh)')).toBeVisible()
  }
})

test('Kleine Nachrichten kommen der Reihe nach, jede einmal, nur auf einer Hauptseite', async ({ page }) => {
  await page.goto('#/suche')
  await page.evaluate(() => localStorage.setItem('panda-behoben', 'alt'))
  await page.reload()
  await expect(page.getByRole('searchbox').or(page.getByRole('textbox')).first()).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto('#/heute')
  for (const { title, points } of NOTES) {
    const note = page.getByRole('dialog', { name: title })
    await expect(note).toBeVisible()
    await expect(note.getByRole('listitem')).toHaveCount(points.length)
    await note.getByRole('button', { name: /^(Okay|Später)$/ }).click()
    await expect(note).toHaveCount(0)
  }
  await page.reload()
  await expect(page.locator('.dock')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Wer die erste schon kennt, sieht nur noch die neuere
  await page.evaluate((id) => localStorage.setItem('panda-behoben', id), NOTES[0].id)
  await page.reload()
  await expect(page.getByRole('dialog')).toHaveAccessibleName(NOTES[1].title)
})

test('Nach dem großen Bericht kommt auch noch die kleine Nachricht', async ({ page }) => {
  await page.clock.install()
  await freshly(page)
  await page.evaluate(() => localStorage.setItem('panda-behoben', 'alt'))
  await page.reload()
  await page.getByRole('button', { name: 'Lesen' }).click()
  for (let i = 1; i <= PAGES; i++) await readOn(page, nextOn(i))
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Los geht’s' }).click()
  await expect(page.getByRole('dialog', { name: NOTES[0].title })).toBeVisible()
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
    expect(await page.evaluate(() => [localStorage.getItem('panda-neu'), localStorage.getItem('panda-behoben')])).toEqual([NEWS.id, NOTES.at(-1)!.id])
  })
})
