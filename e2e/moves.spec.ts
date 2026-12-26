import { addDays, today } from '../src/lib/dates.ts'
import { entry, expect, test, USER } from './mock.ts'
import type { Page } from '@playwright/test'

/** Ein kleines Bild, der nachgebaute Dienst liest es nicht wirklich. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const choose = async (page: Page) => {
  const picked = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Bildschirmfoto wählen' }).click()
  const chooser = await picked
  expect(await chooser.element().getAttribute('capture')).toBeNull()
  await chooser.setFiles({ name: 'uhr.png', mimeType: 'image/png', buffer: PNG })
}
const sheet = (page: Page) => page.getByRole('dialog')

// Domenik im Test: Grundumsatz 1760, normale Bewegung im Ziel 660, Ziel 2500
test('Bildschirmfoto auswählen, prüfen, speichern, und das Tagesziel wächst um das Mehr', async ({ page, server }) => {
  server.tables.kz_entries = [entry({ name: 'Suppe', time: '00:01', kcal: 300 })] as never
  server.tables.kz_daily = [{ user_id: USER, day: today(), water_ml: 500, weight_kg: 78, steps: null, pulse: null, burned_kcal: null }]
  server.functions['kz-scan'] = (body) => ({ body: body.mode === 'move' ? { is_health: true, steps: 11248, pulse: 62, active_kcal: 900, total_kcal: null } : {} })
  await page.goto('')
  await expect(page.getByRole('region', { name: 'Wasser' })).toBeVisible()
  await expect(page.locator('.move-row')).toHaveCount(0)
  await page.getByRole('navigation', { name: 'Hauptmenü' }).getByRole('link', { name: 'Bewegung' }).click()
  await expect(page.getByRole('link', { name: 'Bewegung' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByText('Bildschirmfoto machen')).toBeVisible()
  await choose(page)
  await expect(sheet(page).getByRole('heading', { name: 'Stimmt das?' })).toBeVisible()
  await expect(sheet(page).getByLabel('Schritte')).toHaveValue('11248')
  // Vor dem Bestätigen steht nichts in der Datenbank
  expect(server.tables.kz_daily[0].steps).toBeNull()
  await sheet(page).getByLabel('Schritte').fill('11300')
  await sheet(page).getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByLabel('Zum Essen dazu')).toContainText('+240 kcal')
  expect(server.tables.kz_daily[0]).toMatchObject({ steps: 11300, pulse: 62, burned_kcal: 900, water_ml: 500, weight_kg: 78 })
  await page.getByRole('link', { name: 'Heute' }).click()
  await expect(page.getByLabel('Kalorien', { exact: true })).toContainText('2.740')
  await expect(page.getByLabel('Kalorien', { exact: true })).toContainText('+240')
  await expect(page.locator('.hero-number')).toContainText('2.440')
  await expect(page.locator('.move-row')).toContainText('11.300 Schritte')
})

test('Gesamtverbrauch wird umgerechnet, und ein zweites Bild ergänzt nur, was fehlte', async ({ page, server }) => {
  const day = addDays(today(), -1)
  const active = 2300 - (1760 - (Number(day.slice(0, 4)) - 2026) * 5)
  const replies = [{ is_health: true, steps: 4000, pulse: null, active_kcal: null, total_kcal: 2300 }, { is_health: true, steps: null, pulse: 58, active_kcal: null, total_kcal: null }]
  server.functions['kz-scan'] = () => ({ body: replies.shift() })
  await page.goto(`#/bewegung?tag=${day}`)
  await expect(page.getByRole('heading', { name: 'Gestern' })).toBeVisible()
  await choose(page)
  await expect(sheet(page)).toContainText('2.300 kcal mit Ruheverbrauch')
  await expect(sheet(page).getByLabel('Aktiv verbrannt')).toHaveValue(String(active))
  await sheet(page).getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByLabel('Zum Essen dazu')).toContainText('+0 kcal')
  await choose(page)
  await expect(sheet(page).getByLabel('Puls')).toHaveValue('58')
  await expect(sheet(page).getByLabel('Schritte')).toHaveValue('4000')
  await sheet(page).getByRole('button', { name: 'Speichern' }).click()
  await expect(sheet(page)).toHaveCount(0)
  expect(server.tables.kz_daily).toMatchObject([{ day, steps: 4000, pulse: 58, burned_kcal: active }])
})

test('Eintippen, falsche Zahlen und ein Bild ohne Werte', async ({ page, server }) => {
  server.functions['kz-scan'] = () => ({ body: { is_health: false, steps: null, pulse: null, active_kcal: null, total_kcal: null } })
  await page.goto('#/bewegung')
  await choose(page)
  await expect(page.getByRole('alert')).toHaveText('Hier habe ich keine Schritte, Kalorien oder Pulswerte gefunden.')
  await page.getByRole('button', { name: 'Eintippen' }).click()
  await sheet(page).getByLabel('Puls').fill('5')
  await sheet(page).getByRole('button', { name: 'Speichern' }).click()
  await expect(sheet(page).getByRole('alert')).toHaveText('Bitte prüfe Puls: 20 bis 250.')
  await sheet(page).getByLabel('Puls').fill('')
  await sheet(page).getByLabel('Schritte').fill('6000')
  await sheet(page).getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('region', { name: 'Schritte' })).toContainText('6.000')
  expect(server.tables.kz_daily).toMatchObject([{ day: today(), steps: 6000, pulse: null, burned_kcal: null }])
  // Der Tag davor ist leer, die Zukunft gesperrt
  await expect(page.getByRole('button', { name: 'Später' })).toBeDisabled()
  await page.getByRole('button', { name: 'Früher' }).click()
  await expect(page.getByRole('heading', { name: 'Gestern' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Schritte' })).toContainText('–')
})
