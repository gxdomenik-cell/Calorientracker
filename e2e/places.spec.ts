import { berlin } from '../src/lib/dates.ts'
import { entry, expect, test, USER } from './mock.ts'

const item = (name: string, kcal: number) => ({ name, amount: 100, unit: 'g', per100: { kcal, protein: 10, carbs: 20, fat: 5, sugar: null, fiber: null, sat_fat: null, salt: null }, source: 'manual', source_ref: null, icon: 'fastfood', meal: 'mittag' })
const PLACE = '22222222-2222-4222-8222-222222222221'
const place = { id: PLACE, user_id: USER, name: 'Dönerbude am Eck', picture: 'doner' }
const dish = (id: string, name: string, kcal: number, at: string | null = PLACE) => ({ id, user_id: USER, name, items: [item(name, kcal)], place_id: at })

test('Erstes Stammlokal anlegen, Gericht dazu, mit einem Tipp eintragen und zurücknehmen', async ({ page, server }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  server.tables.kz_entries = [entry({ day: '2026-12-01', name: 'Pizza Salami', time: '12:00', kcal: 800, icon: 'fastfood' })] as never
  await page.goto('')
  await page.locator('.snap').focus()
  await page.keyboard.press('ArrowUp')
  await page.getByRole('button', { name: 'Stammlokal', exact: true }).click()
  // Ohne Lokal geht es gleich mit dem ersten los
  await expect(page.getByRole('heading', { name: 'Neues Stammlokal' })).toBeVisible()
  const next = page.getByRole('button', { name: 'Weiter' })
  await expect(next).toBeDisabled()
  const pictures = page.getByRole('group', { name: 'Bild' })
  await expect(pictures.getByRole('button', { name: 'Döner' })).toHaveAttribute('aria-pressed', 'true')
  // Das Bild folgt dem Namen, bis jemand selbst wählt
  const name = page.getByRole('textbox', { name: 'Name des Lokals' })
  await name.fill('Pizzeria Napoli')
  await expect(pictures.getByRole('button', { name: 'Pizza' })).toHaveAttribute('aria-pressed', 'true')
  await pictures.getByRole('button', { name: 'Pasta' }).click()
  await name.fill('Pizzeria Roma')
  await expect(pictures.getByRole('button', { name: 'Pasta' })).toHaveAttribute('aria-pressed', 'true')
  await next.click()
  await expect(page.getByRole('heading', { name: 'Pizzeria Roma' })).toBeVisible()
  expect(server.tables.kz_places).toMatchObject([{ name: 'Pizzeria Roma', picture: 'spaghetti' }])

  await page.getByRole('link', { name: 'Neues Gericht' }).click()
  await page.getByRole('button', { name: 'Pizza Salami übernehmen' }).click()
  await page.getByRole('textbox', { name: 'Name des Gerichts' }).fill('Die Übliche')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Pizzeria Roma' })).toBeVisible()
  expect(server.tables.kz_favorites).toMatchObject([{ name: 'Die Übliche', place_id: server.tables.kz_places[0].id }])

  await page.getByRole('button', { name: 'Die Übliche eintragen, 800 kcal' }).click()
  await expect(page.locator('.toast')).toContainText('Eingetragen')
  expect(server.tables.kz_entries).toHaveLength(2)
  expect(server.tables.kz_entries[1]).toMatchObject({ group_name: 'Die Übliche', day: berlin().day, kcal: 800 })
  await page.getByRole('button', { name: 'Die Übliche wieder entfernen' }).click()
  await expect(page.locator('.toast')).toContainText('Wieder entfernt')
  expect(server.tables.kz_entries).toHaveLength(1)

  // Zurück führt nicht noch einmal durch das Anlegen
  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect(page).toHaveURL(/#\/heute$|\/$/)
  // Auf „Heute“ steht das Lokal bei den Lieblingen, das Gericht darin aber nicht einzeln
  const rail = page.getByRole('region', { name: 'Lieblinge' })
  await expect(rail.getByRole('link', { name: /Pizzeria Roma/ })).toContainText('1 Gericht')
  await expect(rail.getByRole('button', { name: /Die Übliche/ })).toHaveCount(0)
})

test('Lokal bearbeiten: Gericht ändern und löschen, umbenennen, alles löschen', async ({ page, server }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  server.tables.kz_places = [{ ...place }, { ...place, id: '22222222-2222-4222-8222-222222222222', name: 'Kantine', picture: 'bento' }]
  server.tables.kz_favorites = [dish('d1', 'Döner', 600), dish('d2', 'Dürüm', 700), dish('f1', 'Müsli', 350, null)]
  await page.goto('#/lokale')
  await expect(page.locator('.place-card')).toHaveCount(3)
  await page.getByRole('link', { name: /Dönerbude am Eck/ }).click()
  await expect(page.locator('.dish')).toHaveCount(3)
  await page.getByRole('button', { name: 'Bearbeiten' }).click()
  await page.getByRole('link', { name: 'Döner ändern' }).click()
  await page.getByRole('textbox', { name: 'Name des Gerichts' }).fill('Döner ohne Zwiebeln')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Döner ohne Zwiebeln eintragen/ })).toBeVisible()
  expect(server.tables.kz_favorites.find((f) => f.id === 'd1')).toMatchObject({ name: 'Döner ohne Zwiebeln', place_id: PLACE })

  await page.getByRole('button', { name: 'Bearbeiten' }).click()
  await page.getByRole('link', { name: 'Dürüm ändern' }).click()
  await page.getByRole('button', { name: 'Löschen' }).click()
  await expect(page.getByRole('dialog')).toContainText('Gericht löschen?')
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click()
  await expect(page.locator('.dish')).toHaveCount(2)

  await page.getByRole('button', { name: 'Bearbeiten' }).click()
  await page.getByRole('link', { name: 'Name und Bild' }).click()
  await page.getByRole('textbox', { name: 'Name des Lokals' }).fill('Ali’s Grill')
  await page.getByRole('button', { name: 'Burger' }).click()
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Ali’s Grill' })).toBeVisible()
  expect(server.tables.kz_places[0]).toMatchObject({ id: PLACE, name: 'Ali’s Grill', picture: 'cheeseburger' })

  await page.getByRole('button', { name: 'Bearbeiten' }).click()
  await page.getByRole('link', { name: 'Name und Bild' }).click()
  await page.getByRole('button', { name: 'Löschen' }).click()
  await expect(page.getByRole('dialog')).toContainText('Dein Tagebuch bleibt')
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click()
  await expect(page.getByRole('region', { name: 'Lieblinge' }).getByRole('button', { name: /^Müsli eintragen/ })).toBeVisible()
  expect(server.tables.kz_places.map((p) => p.name)).toEqual(['Kantine'])
  expect(server.tables.kz_favorites.map((f) => f.name)).toEqual(['Müsli'])
  await page.goto(`./#/lokal/${PLACE}`)
  await expect(page.getByText('Dieses Lokal gibt es nicht mehr.')).toBeVisible()
})

test('Das Herz merkt eine Mahlzeit beim Lieblings-Lokal, die Suche findet sie über den Namen des Lokals', async ({ page, server }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  server.tables.kz_places = [{ ...place }]
  server.tables.kz_entries = [entry({ name: 'Yufka', time: '00:01', kcal: 650 })] as never
  await page.goto('')
  await page.locator('a.food-row').click()
  const heart = page.getByRole('button', { name: 'Als Liebling merken' })
  await expect(heart).toHaveAttribute('aria-pressed', 'false')
  await heart.click()
  const sheet = page.getByRole('dialog', { name: 'Merken bei' })
  await sheet.getByRole('button', { name: 'Dönerbude am Eck' }).click()
  await expect(page.getByText('Gemerkt bei Dönerbude am Eck')).toBeVisible()
  await expect(heart).toHaveAttribute('aria-pressed', 'true')
  expect(server.tables.kz_favorites).toMatchObject([{ name: 'Yufka', place_id: PLACE }])
  // Bei Lieblinge lässt sie sich zusätzlich merken
  await heart.click()
  await expect(sheet.getByRole('button', { name: 'Dönerbude am Eck' })).toHaveAttribute('aria-pressed', 'true')
  await sheet.getByRole('button', { name: 'Lieblinge' }).click()
  await expect(page.getByText('Bei Lieblinge gespeichert')).toBeVisible()
  expect(server.tables.kz_favorites.map((f) => f.place_id)).toEqual([PLACE, null])
  await heart.click()
  await sheet.getByRole('button', { name: 'Dönerbude am Eck' }).click()
  await expect(page.getByText('Entfernt aus Dönerbude am Eck')).toBeVisible()
  expect(server.tables.kz_favorites.map((f) => f.place_id)).toEqual([null])

  server.tables.kz_favorites = [dish('d1', 'Döner', 600)]
  await page.goto('./#/suche')
  await page.getByRole('searchbox').fill('dönerbude')
  const row = page.locator('.food-row').filter({ hasText: 'Dönerbude am Eck' })
  await expect(row).toContainText('Döner')
  await row.getByRole('button', { name: 'Döner eintragen' }).click()
  await expect(page.locator('.toast')).toContainText('Eingetragen')
})
