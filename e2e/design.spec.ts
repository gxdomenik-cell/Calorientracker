import { entry, expect, test } from './mock.ts'

const SHOTS = process.env.SHOTS
// Der Entwurf zeigt Dienstag, den 22. um 9:41 Uhr
const NOW = new Date('2026-12-22T13:00:00Z')

test.beforeEach(async ({ page, server }) => {
  await page.clock.setFixedTime(NOW)
  const day = '2026-12-22'
  server.tables.kz_entries = [
    entry({ day, name: 'Beeren-Porridge', time: '08:10', kcal: 450, meal: 'fruehstueck', icon: 'bowl', protein: 14, carbs: 70, fat: 10 }),
    entry({ day, name: 'Banane & Mandeln', time: '10:30', kcal: 300, meal: 'snack', icon: 'nuts', protein: 8, carbs: 32, fat: 12 }),
    entry({ day, name: 'Lachs-Bowl', time: '12:45', kcal: 680, meal: 'mittag', icon: 'fish', protein: 70, carbs: 60, fat: 24 }),
  ] as never
})

for (const width of [360, 390, 430]) {
  test(`Start und Tagebuch bei ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('')
    await expect(page.getByRole('heading', { name: 'Hallo, Domenik!' })).toBeVisible()
    await expect(page.locator('.hero-number')).toHaveText('1.430 kcal')
    await expect(page.getByText('1.070 kcal übrig')).toBeVisible()
    await expect(page.locator('.macro').first()).toContainText('92 g')
    await expect(page.locator('.recent-row')).toHaveCount(2)
    await expect(page.locator('.recent-row').first()).toContainText('Lachs-Bowl')

    // Der Panda verdeckt weder Begrüßung noch Zahl noch Balken
    const box = async (s: string) => (await page.locator(s).first().boundingBox())!
    const panda = await box('.hero .panda')
    const visibleLeft = panda.x + panda.width * 0.03
    for (const s of ['.hero-number', '.hero-label']) { const b = await box(s); expect(b.x + b.width, s).toBeLessThanOrEqual(visibleLeft + 1) }
    expect(panda.y + panda.height).toBeLessThanOrEqual((await box('.hero .bar')).y + 2)
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/start-${width}.png` })

    await page.getByRole('link', { name: 'Tagebuch', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Tagebuch' })).toBeVisible()
    await expect(page.locator('.meal h2')).toHaveText(['Frühstück', 'Snack', 'Mittagessen'])
    await expect(page.locator('.add-meal')).toHaveText(['Abendessen hinzufügen'])
    await expect(page.locator('.week [aria-pressed=true]')).toHaveText('Di22')
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/tagebuch-${width}.png` })
    for (const path of ['heute', 'tagebuch', 'verlauf', 'profil', 'ziele', 'suche', 'barcode', 'favoriten']) {
      await page.goto(`#/${path}`)
      await page.locator('main').waitFor()
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width)
      if (SHOTS) { await page.waitForTimeout(200); await page.screenshot({ path: `${SHOTS}/${path}-${width}.png`, fullPage: true }) }
    }
  })
}

for (const [name, kcal] of [['Maximiliane-Charlotte von der Lind', 12345], ['Bernadette-Sophie', 1430]] as const) {
  test(`Lange Namen und große Zahlen passen: ${name}`, async ({ page, server }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    server.tables.kz_settings[0].display_name = name
    server.tables.kz_entries = [entry({ day: '2026-12-22', name: 'Viel', time: '12:00', kcal, protein: null, carbs: 10, fat: 3 }),
      entry({ day: '2026-12-22', name: 'Mehr', time: '12:10', kcal: 0, protein: 62, carbs: 10, fat: 3 })] as never
    await page.goto('')
    const panda = (await page.locator('.hero .panda').boundingBox())!
    for (const s of ['.hero-number', '.greeting']) {
      const b = (await page.locator(s).boundingBox())!
      expect(b.x + b.width, s).toBeLessThanOrEqual(panda.x + panda.width * 0.12)
      expect(await page.locator(s).evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1), s).toBe(true)
    }
    await expect(page.locator('.macro').first()).toContainText('mind. 62 g')
    if (kcal > 2500) await expect(page.getByText('9.845 kcal über dem Ziel')).toBeVisible()
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/lang-${kcal}.png` })
  })
}

test('Ohne Ziel werden Balken und Rest ausgeblendet', async ({ page, server }) => {
  Object.assign(server.tables.kz_settings[0], { goal_kcal: null, goal_protein: null, goal_carbs: null, goal_fat: null })
  await page.goto('')
  await expect(page.getByRole('link', { name: 'Ziel festlegen' })).toBeVisible()
  await expect(page.getByRole('progressbar')).toHaveCount(0)
  await expect(page.locator('.ring-value')).toHaveCount(0)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/ohne-ziel.png` })
})
