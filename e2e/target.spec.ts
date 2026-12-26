import { addDays, dateShort, today } from '../src/lib/dates.ts'
import { type FullBody, plan } from '../src/lib/plan.ts'
import { expect, type Server, test } from './mock.ts'
import type { Page } from '@playwright/test'

const year = Number(today().slice(0, 4))
const body: FullBody = { goal_type: 'lose', sex: 'male', birth_year: year - 30, height_cm: 180, weight_kg: 88, target_kg: 80, activity: 'light', pace: 0.5 }
const settle = (server: Server, more: object = {}) => Object.assign(server.tables.kz_settings[0], body, { ask_target: true }, more)
const popup = (page: Page) => page.getByRole('dialog', { name: 'Passt dein Ziel noch?' })
const number = (n: number) => n.toLocaleString('de-DE')

test('Wunschgewicht als Zahl eintippen, der Rest wird mit dem neuesten Gewicht neu gerechnet', async ({ page, server }) => {
  settle(server)
  server.tables.kz_daily = [{ user_id: server.tables.kz_settings[0].user_id, day: addDays(today(), -1), weight_kg: 85.5, water_ml: null }]
  const fresh = plan({ ...body, weight_kg: 85.5, target_kg: 77.5 }, year)
  await page.goto('')
  await expect(popup(page)).toContainText('85,5 kg')
  await popup(page).getByLabel('Wunschgewicht').fill('77,5')
  await expect(popup(page)).toContainText(`${number(fresh.kcal)} kcal am Tag`)
  await expect(popup(page)).toContainText('bisher 2.500')
  await expect(popup(page)).toContainText(`77,5 kg bis ${dateShort(addDays(today(), fresh.weeks! * 7))}`)
  await popup(page).getByRole('button', { name: 'Speichern' }).click()
  await expect(popup(page)).toHaveCount(0)
  await expect(page.getByText('Ziel gespeichert')).toBeVisible()
  expect(server.tables.kz_settings[0]).toMatchObject({ target_kg: 77.5, weight_kg: 85.5, pace: 0.5, goal_type: 'lose', goal_kcal: fresh.kcal, goal_protein: fresh.protein, goal_carbs: fresh.carbs, goal_fat: fresh.fat, ask_target: false })
  await page.reload()
  await expect(page.locator('.dock')).toBeVisible()
  await expect(popup(page)).toHaveCount(0)
})

test('Unter der Grenze für Untergewicht und über dem jetzigen Gewicht wird nichts gespeichert', async ({ page, server }) => {
  settle(server)
  await page.goto('')
  for (const wrong of ['40', '59,5', '90', '']) {
    await popup(page).getByLabel('Wunschgewicht').fill(wrong)
    await popup(page).getByRole('button', { name: 'Speichern' }).click()
    await expect(popup(page).getByRole('alert')).toHaveText('Bitte gib 60 bis 87,5 kg ein.')
  }
  expect(server.tables.kz_settings[0]).toMatchObject({ target_kg: 80, goal_kcal: 2500, ask_target: true })
  await popup(page).getByLabel('Wunschgewicht').fill('60')
  await expect(popup(page).getByRole('alert')).toHaveCount(0)
  await popup(page).getByRole('button', { name: 'Speichern' }).click()
  await expect.poll(() => server.tables.kz_settings[0].target_kg).toBe(60)
})

test('Sehr wenige Kalorien müssen auch hier bestätigt werden', async ({ page, server }) => {
  settle(server, { pace: 1, activity: 'low' })
  await page.goto('')
  await popup(page).getByRole('button', { name: 'Speichern' }).click()
  await expect(popup(page).getByRole('alert')).toHaveText('Bitte bestätige das zuerst.')
  expect(server.tables.kz_settings[0].ask_target).toBe(true)
  await popup(page).getByRole('checkbox').check()
  await popup(page).getByRole('button', { name: 'Speichern' }).click()
  await expect(popup(page)).toHaveCount(0)
})

test('„Passt so“ ändert nichts und fragt nicht wieder, Schließen fragt beim nächsten Öffnen noch einmal', async ({ page, server }) => {
  settle(server)
  await page.goto('')
  await popup(page).getByRole('button', { name: 'Schließen' }).click()
  await expect(popup(page)).toHaveCount(0)
  await page.reload()
  await popup(page).getByRole('button', { name: 'Passt so' }).click()
  await expect(popup(page)).toHaveCount(0)
  expect(server.tables.kz_settings[0]).toMatchObject({ target_kg: 80, goal_kcal: 2500, ask_target: false })
  await page.reload()
  await expect(page.locator('.dock')).toBeVisible()
  await expect(popup(page)).toHaveCount(0)
})

test('Ohne Wunschgewicht führt das Pop-up zu den Fragen, und ungefragt erscheint es nie', async ({ page, server }) => {
  await page.goto('')
  await expect(page.locator('.dock')).toBeVisible()
  await page.waitForTimeout(500)
  await expect(popup(page)).toHaveCount(0)
  server.tables.kz_settings[0].ask_target = true
  await page.reload()
  await popup(page).getByRole('button', { name: 'Neu berechnen' }).click()
  await expect(page.getByRole('heading', { name: 'Was ist dein Ziel?' })).toBeVisible()
  expect(server.tables.kz_settings[0].ask_target).toBe(false)
})
