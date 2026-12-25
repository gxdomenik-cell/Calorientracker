import { entry, expect, test } from './mock.ts'

test('Lieblings-Mahlzeit anlegen, mit einem Tipp eintragen, ändern und löschen', async ({ page, server }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const group = { group: '11111111-1111-4111-8111-111111111111', groupName: 'Müsli', meal: 'fruehstueck' } as const
  server.tables.kz_entries = [entry({ day: '2026-12-01', name: 'Hafer', time: '08:00', kcal: 200, ...group }), entry({ day: '2026-12-01', name: 'Milch', time: '08:00', kcal: 90, ...group })] as never
  await page.goto('')
  await page.getByRole('link', { name: 'Lieblings-Mahlzeit speichern' }).click()
  const save = page.getByRole('button', { name: 'Speichern', exact: true })
  await expect(save).toBeDisabled()
  await page.getByRole('button', { name: 'Müsli übernehmen' }).click()
  const name = page.getByRole('textbox', { name: 'Name der Mahlzeit' })
  await expect(name).toHaveValue('Müsli')
  await name.fill('Mein Bürofrühstück')
  // Noch etwas dazu, mit eigener Menge
  await page.getByRole('button', { name: 'Lebensmittel hinzufügen' }).click()
  await page.getByRole('searchbox').fill('hafer')
  await page.getByRole('dialog').getByRole('button', { name: /Hafer Flocken/ }).click()
  await expect(page.locator('.items .item')).toHaveCount(3)
  await save.click()
  await expect(page.getByText('Liebling gespeichert')).toBeVisible()
  expect(server.tables.kz_favorites).toMatchObject([{ name: 'Mein Bürofrühstück', items: [{ name: 'Hafer', meal: 'fruehstueck' }, { name: 'Milch' }, { name: 'Hafer Flocken' }] }])
  expect(server.tables.kz_entries).toHaveLength(2)

  // Ein Tipp trägt alles ein, der nächste nimmt es zurück
  const rail = page.getByRole('region', { name: 'Lieblinge' })
  await rail.getByRole('button', { name: /^Mein Bürofrühstück eintragen/ }).click()
  await expect(page.locator('.toast')).toHaveText('Eingetragen: Frühstück')
  await expect(page.locator('.meal h2')).toHaveText('Frühstück')
  expect(server.tables.kz_entries.slice(2).map((e) => [e.group_name, e.meal])).toEqual(Array(3).fill(['Mein Bürofrühstück', 'fruehstueck']))
  await rail.getByRole('button', { name: 'Mein Bürofrühstück wieder entfernen' }).click()
  await expect(page.locator('.meal h2')).toHaveCount(0)
  expect(server.tables.kz_entries).toHaveLength(2)

  // Ändern
  await rail.getByRole('button', { name: 'Bearbeiten' }).click()
  await rail.getByRole('link', { name: 'Mein Bürofrühstück ändern' }).click()
  await name.fill('Büro')
  await page.getByRole('button', { name: 'Snack', exact: true }).click()
  await save.click()
  await rail.getByRole('button', { name: /^Büro eintragen/ }).click()
  await expect(page.locator('.toast')).toHaveText('Eingetragen: Snack')
  expect(server.tables.kz_favorites).toHaveLength(1)
  // In „Eintragen“ steht er unter Lieblinge
  await page.goto('./#/suche')
  await page.getByRole('button', { name: 'Lieblinge', exact: true }).click()
  await expect(page.locator('.food-list .food-row')).toHaveCount(1)
  await expect(page.locator('.food-list .food-row')).toContainText('Büro')
  // Löschen lässt das Tagebuch in Ruhe
  await page.goto('')
  await rail.getByRole('button', { name: 'Bearbeiten' }).click()
  await rail.getByRole('link', { name: 'Büro ändern' }).click()
  await page.getByRole('button', { name: 'Löschen' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click()
  await expect(page.getByRole('link', { name: 'Lieblings-Mahlzeit speichern' })).toBeVisible()
  expect(server.tables.kz_favorites).toEqual([])
  expect(server.tables.kz_entries).toHaveLength(5)
})

test('Aus einer eingetragenen Mahlzeit wird mit dem Herz ein Liebling', async ({ page, server }) => {
  server.tables.kz_entries = [entry({ name: 'Suppe', time: '00:01', kcal: 300 })] as never
  await page.goto('')
  await page.locator('a.food-row').click()
  await page.getByRole('button', { name: 'Als Liebling merken' }).click()
  await expect(page.getByText('Bei Lieblinge gespeichert')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Als Liebling merken' })).toHaveAttribute('aria-pressed', 'true')
  expect(server.tables.kz_favorites).toMatchObject([{ name: 'Suppe' }])
  await page.getByRole('button', { name: 'Als Liebling merken' }).click()
  await expect(page.getByText('Kein Liebling mehr')).toBeVisible()
  expect(server.tables.kz_favorites).toEqual([])
})
