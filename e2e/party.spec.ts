import { expect, test } from './mock.ts'

test('Panda-Party: fünfmal schnell antippen, die übrigen Kalorien regnen als Essen', async ({ page, server }) => {
  Object.assign(server.tables.kz_settings[0], { goal_kcal: 2000 })
  await page.goto('')
  const panda = page.getByRole('button', { name: 'Panda antippen' })
  const left = Number((await page.locator('.hero-number strong').textContent())!.replace('.', ''))
  // Einzelne Tipps lassen ihn nur wackeln
  await panda.click()
  await page.waitForTimeout(1000)
  for (let i = 0; i < 4; i++) await panda.click()
  await expect(page.locator('.party')).toHaveCount(0)
  await panda.click()
  const bubble = page.locator('.bubble')
  await expect(bubble).toHaveText(/\skg Bambus!$/)
  const kilos = Math.floor(left / 17) / 10
  await expect(bubble.locator('b')).toHaveText(`${String(kilos).replace('.', ',')}\u00a0kg`)
  expect(await page.locator('.treat').count()).toBeGreaterThan(10)
  await expect(page.locator('.shades')).toHaveCount(1)
  // Danach sitzt er wieder da wie vorher, und beim nächsten Mal gibt es Bananen
  await expect(page.locator('.party')).toHaveCount(0, { timeout: 10_000 })
  for (let i = 0; i < 5; i++) await panda.click()
  await expect(bubble).toHaveText(`${Math.floor(left / (0.79 * 115))} Bananen!`)
  await expect(page.locator('.treat')).toHaveCount(Math.min(34, Math.floor(left / (0.79 * 115))))
})

test('Panda-Party: nur auf der Startseite, an anderen Tagen ohne Zahl', async ({ page }) => {
  await page.goto('./#/profil')
  const panda = page.getByRole('button', { name: 'Panda antippen' })
  for (let i = 0; i < 7; i++) await panda.click()
  await expect(page.locator('.party')).toHaveCount(0)
  await page.evaluate(() => { location.hash = '#/heute?tag=2020-01-01' })
  await expect(page.locator('.balance')).toBeVisible()
  for (let i = 0; i < 5; i++) await panda.click()
  await expect(page.locator('.bubble')).toHaveText('Panda-Party!')
})
