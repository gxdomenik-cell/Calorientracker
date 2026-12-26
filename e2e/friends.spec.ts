import type { Page } from '@playwright/test'
import { entry, expect, test } from './mock.ts'
import { NOTES } from '../src/data/news.ts'
import { addDays, today } from '../src/lib/dates.ts'

const cans = (name: string, count: number) => ({ name, group_name: null, unit: 'ml', amount: count * 500, pieces: count, day: '2026-12-01', kcal_100: 47 })
const LEA = { friend: 'aaaaaaaa-0000-4000-8000-000000000001', name: 'Lea', me: false, current_days: 9, best_days: 12, cards: [cans('Monster Mango Loco', 6)], food: [{ name: 'Döner', meal: 'mittag', icon: 'fastfood', kcal: 690.4 }] }
const TOM = { friend: 'aaaaaaaa-0000-4000-8000-000000000002', name: null, me: false, current_days: 0, best_days: 4, cards: [], food: null }

test('Freunde: Tage in Folge auf dem Bambus, Essen nur nach Freigabe, Karten bleiben geheim', async ({ page, server }) => {
  server.friends = [LEA, TOM]
  server.tables.kz_entries = [entry({ name: 'Suppe', time: '00:01', kcal: 300 }), entry({ day: addDays(today(), -1), name: 'Brot', time: '08:00', kcal: 200 })] as never
  await page.goto('./#/profil')
  await page.getByRole('link', { name: 'Freunde' }).click()
  await expect(page.locator('.perch')).toHaveCount(3)
  expect(await page.locator('.perch').evaluateAll((l) => l.map((b) => b.getAttribute('aria-label')))).toEqual(['Lea, 9 Tage in Folge', 'Domenik, 2 Tage in Folge', 'Panda, 0 Tage in Folge'])
  // Am Anfang steht man selbst da, geteilt wird nichts
  await expect(page.getByRole('region', { name: 'Domenik' })).toBeVisible()
  const share = page.getByRole('switch', { name: 'Mein Essen von heute zeigen' })
  await expect(share).toHaveAttribute('aria-checked', 'false')
  await share.click()
  await expect(share).toHaveAttribute('aria-checked', 'true')
  expect(server.tables.kz_settings).toMatchObject([{ share_food: true, display_name: 'Domenik', goal_kcal: 2500 }])
  await page.getByRole('button', { name: /^Lea/ }).click()
  await expect(page.getByRole('region', { name: 'Lea' })).toContainText('Döner690 kcal')
  await expect(page.getByRole('switch')).toHaveCount(0)
  await page.getByRole('button', { name: /^Panda, 0/ }).click()
  await expect(page.getByText('Essen nicht freigegeben')).toBeVisible()
  // Wer noch kein Monster eingetragen hat, erfährt nichts von Karten
  for (const path of ['freunde', 'profil']) {
    await page.goto(`./#/${path}`)
    if (path === 'profil') await page.getByRole('button', { name: 'Datenschutz' }).click()
    await expect(page.getByText(/Karte|Monster|Kühlschrank/)).toHaveCount(0)
  }
})

test('Freunde: Mit eigenem Monster sieht man auch die Sammelkarten', async ({ page, server }) => {
  server.friends = [LEA, TOM]
  server.tables.kz_entries = [{ ...entry({ name: 'Monster Energy', time: '00:01', kcal: 47 }), unit: 'ml', amount: 500 }] as never
  await page.goto('./#/freunde')
  await expect(page.locator('.friend .facts')).toContainText('1Karten')
  await page.getByRole('button', { name: /^Lea/ }).click()
  await expect(page.locator('.friend .facts')).toContainText('6Karten')
  await page.getByRole('button', { name: 'Mango Loco, 6 Karten' }).click()
  await expect(page.getByRole('dialog', { name: 'Mango Loco' })).toBeVisible()
  await page.getByRole('button', { name: 'Schließen' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

/** Tut so, als gäbe es einen Zustelldienst. */
const fakePush = (page: Page, permission = 'granted') => page.addInitScript((granted) => {
  const w = window as unknown as { made: number }
  w.made = 0
  let now: object | null = null
  const pushManager = {
    getSubscription: async () => now,
    subscribe: async (o: PushSubscriptionOptionsInit) => {
      if (!o.userVisibleOnly || !(o.applicationServerKey as Uint8Array).length) throw new Error('falsch angemeldet')
      const endpoint = `https://fcm.googleapis.com/fcm/send/${++w.made}`
      return (now = { endpoint, toJSON: () => ({ endpoint, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }), unsubscribe: async () => { now = null; return true } })
    },
  }
  Object.defineProperty(navigator.serviceWorker, 'ready', { get: async () => ({ pushManager }) })
  Object.defineProperty(navigator.serviceWorker, 'getRegistration', { value: async () => ({ pushManager }) })
  let state = 'default'
  Object.defineProperty(Notification, 'permission', { get: () => state })
  Object.defineProperty(Notification, 'requestPermission', { value: async () => (state = granted) })
}, permission)

test('Anfeuern: Freund antippen, anfeuern, und es steht da, wie es ankommt', async ({ page, server }) => {
  server.friends = [LEA, TOM]
  server.functions['kz-cheer'] = ({ friend }) => (friend === LEA.friend ? { body: { pushed: true } } : { status: 429, body: { error: 'wait', message: 'Gerade erst angefeuert. In 8 Min. geht es wieder.', retry_after: 421 } })
  await page.goto('./#/freunde')
  // Sich selbst feuert man nicht an
  await expect(page.getByRole('region', { name: 'Domenik' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Anfeuern' })).toHaveCount(0)
  await page.getByRole('button', { name: /^Lea/ }).click()
  await page.getByRole('button', { name: 'Anfeuern' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Lea bekommt es aufs Handy.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Angefeuert!' })).toBeDisabled()
  await expect(page.locator('.perch', { hasText: 'Lea' }).locator('.panda')).toHaveClass(/hop/)
  expect(server.calls).toMatchObject([{ name: 'kz-cheer', body: { friend: LEA.friend } }])
  // Vom Server gebremst: Der Knopf sagt, warum
  await page.getByRole('button', { name: /^Panda, 0/ }).click()
  await page.getByRole('button', { name: 'Anfeuern' }).click()
  await expect(page.getByRole('alert')).toHaveText('Gerade erst angefeuert. In 8 Min. geht es wieder.')
  // Noch 421 von 600 Sekunden: Die Taste ist schon gut ein Viertel voll
  expect(await page.locator('.refill').evaluate((el) => el.getAnimations()[0].effect!.getComputedTiming().progress)).toBeCloseTo(0.298, 1)
  // Zurück bei Lea bleibt es dabei
  await page.getByRole('button', { name: /^Lea/ }).click()
  await expect(page.getByRole('button', { name: 'Angefeuert!' })).toBeDisabled()
  expect(server.calls).toHaveLength(2)
})

test('Angefeuert: Pop-up beim Öffnen, zurück anfeuern, nächstes Mal aufs Handy', async ({ page, server }) => {
  await fakePush(page)
  server.functions['kz-cheer'] = () => ({ body: { pushed: false } })
  server.cheers = [{ friend: LEA.friend, name: 'Lea', times: 1, last: '2026-12-26T18:00:00.5+00:00' }, { friend: TOM.friend, name: null, times: 2, last: '2026-12-26T17:00:00+00:00' }]
  await page.goto('')
  const pop = page.getByRole('dialog', { name: 'Lea und Ein Panda haben dich angefeuert!' })
  await expect(pop).toBeVisible()
  const phone = pop.getByRole('switch', { name: 'Nächstes Mal aufs Handy' })
  await phone.click()
  await expect(phone).toHaveAttribute('aria-checked', 'true')
  expect(server.tables.kz_push).toMatchObject([{ hour: null, cheers: true, p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }])
  await pop.getByRole('button', { name: 'Zurück anfeuern' }).click()
  await expect(pop).toHaveCount(0)
  expect(server.calls.map((c) => c.body.friend)).toEqual([LEA.friend, TOM.friend])
  await expect.poll(() => server.cheers).toEqual([])
  // Kommt wieder jemand dazu, während die App offen ist
  server.cheers = [{ friend: LEA.friend, name: 'Lea', times: 3, last: '2026-12-26T19:00:00+00:00' }]
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(page.getByRole('dialog', { name: 'Lea hat dich 3-mal angefeuert!' })).toBeVisible()
  await expect(page.getByRole('switch')).toHaveCount(0)
  await page.getByRole('button', { name: 'Schließen' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.dock')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('Erinnerung und Anfeuern teilen sich ein Handy, ohne sich gegenseitig auszuschalten', async ({ page, server }) => {
  await fakePush(page)
  server.friends = [LEA]
  await page.goto('./#/freunde')
  const cheer = page.getByRole('switch', { name: 'Anfeuern aufs Handy' })
  await cheer.click()
  await expect(cheer).toHaveAttribute('aria-checked', 'true')
  await page.evaluate(() => { location.hash = '#/profil' })
  const bell = page.getByRole('switch', { name: 'Abends erinnern' })
  await expect(bell).toHaveAttribute('aria-checked', 'false')
  await bell.click()
  await expect.poll(() => server.tables.kz_push).toMatchObject([{ hour: 20, cheers: true }])
  await page.evaluate(() => { location.hash = '#/freunde' })
  await expect(cheer).toHaveAttribute('aria-checked', 'true')
  await cheer.click()
  await expect.poll(() => server.tables.kz_push).toMatchObject([{ hour: 20, cheers: false }])
  await page.evaluate(() => { location.hash = '#/profil' })
  await expect(bell).toHaveAttribute('aria-checked', 'true')
  await bell.click()
  await expect.poll(() => server.tables.kz_push).toEqual([])
})

test('Die kleine Nachricht schaltet Anfeuern aufs Handy gleich ein', async ({ page, server }) => {
  await fakePush(page)
  await page.goto('')
  await page.evaluate((id) => localStorage.setItem('panda-behoben', id), NOTES[0].id)
  await page.reload()
  const note = page.getByRole('dialog', { name: 'Neu: Freunde anfeuern' })
  await note.getByRole('button', { name: 'Nachrichten erlauben' }).click()
  await expect(note).toHaveCount(0)
  expect(server.tables.kz_push).toMatchObject([{ hour: null, cheers: true }])
})

test('Erinnerung einschalten, Uhrzeit ändern, ausschalten und beim Abmelden vergessen', async ({ page, server }) => {
  await fakePush(page)
  await page.goto('./#/profil')
  const bell = page.getByRole('switch', { name: 'Abends erinnern' })
  await expect(bell).toHaveAttribute('aria-checked', 'false')
  expect(server.tables.kz_push).toEqual([])
  await bell.click()
  await expect(page.locator('.toast')).toHaveText('Erinnerung um 20 Uhr')
  expect(server.tables.kz_push).toMatchObject([{ endpoint: 'https://fcm.googleapis.com/fcm/send/1', hour: 20, cheers: false }])
  await page.getByRole('button', { name: '19 Uhr' }).click()
  await expect(page.getByRole('button', { name: '19 Uhr' })).toHaveAttribute('aria-pressed', 'true')
  expect(server.tables.kz_push).toMatchObject([{ hour: 19 }])
  await bell.click()
  await expect(bell).toHaveAttribute('aria-checked', 'false')
  expect(server.tables.kz_push).toEqual([])
  await bell.click()
  await expect.poll(() => server.tables.kz_push.length).toBe(1)
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await expect(page.getByRole('button', { name: 'Anmelden' })).toBeVisible()
  expect(server.tables.kz_push).toEqual([])
})

test('Erinnerung ohne Erlaubnis erklärt, was zu tun ist', async ({ page, server }) => {
  await fakePush(page, 'denied')
  await page.goto('./#/profil')
  const bell = page.getByRole('switch', { name: 'Abends erinnern' })
  await bell.click()
  await expect(page.getByRole('alert')).toContainText('Ohne Erlaubnis kommt keine Nachricht an.')
  await expect(bell).toHaveAttribute('aria-checked', 'false')
  await bell.click()
  await expect(page.getByRole('dialog')).toContainText('ausgeschaltet')
  await page.getByRole('button', { name: 'Okay' }).click()
  expect(server.tables.kz_push).toEqual([])
})

test.describe('iPhone im Browser', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' })
  test('zeigt erst den Weg auf den Home-Bildschirm', async ({ page }) => {
    await page.goto('./#/profil')
    await page.getByRole('switch', { name: 'Abends erinnern' }).click()
    await expect(page.getByRole('dialog', { name: 'Erst auf den Home-Bildschirm' })).toContainText('Teilen')
    await page.getByRole('button', { name: 'Okay' }).click()
    await expect(page.getByRole('switch', { name: 'Abends erinnern' })).toHaveAttribute('aria-checked', 'false')
  })
})

test('Hell, dunkel und automatisch: Die Wahl gilt sofort und bleibt', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('./#/profil')
  const look = page.locator('html'), bar = page.locator('meta[name=theme-color]')
  const choose = (name: string) => page.getByRole('group', { name: 'Aussehen' }).getByRole('button', { name }).click()
  await expect(look).toHaveAttribute('data-theme', 'light')
  await choose('Dunkel')
  await expect(look).toHaveAttribute('data-theme', 'dark')
  await expect(bar).toHaveAttribute('content', '#1C2C4C')
  await page.reload()
  await expect(look).toHaveAttribute('data-theme', 'dark')
  await choose('Automatisch')
  await expect(look).toHaveAttribute('data-theme', 'light')
  // Schaltet das Handy abends um, geht die App mit
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(look).toHaveAttribute('data-theme', 'dark')
  await choose('Hell')
  await expect(look).toHaveAttribute('data-theme', 'light')
})
