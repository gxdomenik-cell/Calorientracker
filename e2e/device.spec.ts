import { chromium, expect, test } from '@playwright/test'
import { entry, Server, session, signedIn } from './mock.ts'

const URL = 'http://localhost:4173/Calorientracker/'
const HOST = 'https://pihvkoicldgcddmopcwj.supabase.co/**'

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
