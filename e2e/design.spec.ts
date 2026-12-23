import { entry, expect, test } from './mock.ts'

const SHOTS = process.env.SHOTS
const NOW = new Date('2026-12-22T13:00:00Z')
const day = '2026-12-22'

test.beforeEach(async ({ page, server }) => {
  await page.clock.setFixedTime(NOW)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  server.tables.kz_entries = [
    entry({ day, name: 'Beeren-Porridge', time: '08:10', kcal: 450, meal: 'fruehstueck', icon: 'bowl', protein: 14, carbs: 70, fat: 10 }),
    entry({ day, name: 'Banane & Mandeln', time: '10:30', kcal: 300, meal: 'snack', icon: 'nuts', protein: 8, carbs: 32, fat: 12 }),
    entry({ day, name: 'Lachs-Bowl', time: '12:45', kcal: 680, meal: 'mittag', icon: 'fish', protein: 70, carbs: 60, fat: 24 }),
  ] as never
})

for (const width of [360, 390, 430]) {
  test(`Alle Seiten passen bei ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('')
    await expect(page.getByRole('heading', { name: 'Heute' })).toBeVisible()
    await expect(page.locator('.hero-number')).toHaveText('1.070kcal übrig')
    await expect(page.locator('.macros li').first()).toContainText('28 g')
    await expect(page.locator('.meal h2')).toHaveText(['Frühstück', 'Snack', 'Mittagessen'])
    await expect(page.locator('.empty-meals button')).toHaveText(['Abendessen'])
    await expect(page.locator('.week [aria-pressed=true]')).toHaveText('D22')
    // Ein Tipp auf die Zahl zeigt, was schon gegessen ist
    await page.locator('.hero-number').click()
    await expect(page.locator('.hero-number')).toHaveText('1.430kcal gegessen')
    await expect(page.locator('.macros li').first()).toContainText('92 g')
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '57')

    // Der Panda sitzt auf der Stange und verdeckt die Zahl nicht
    const box = async (s: string) => (await page.locator(s).first().boundingBox())!
    const panda = await box('.hero .panda')
    const number = await page.locator('.hero-number strong').evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right })
    expect(number).toBeLessThanOrEqual(panda.x + panda.width * 0.08)
    expect(Math.abs(panda.y + panda.height - (await box('.cane-ghost')).y)).toBeLessThan(10)

    for (const path of ['heute', 'verlauf', 'profil', 'ziele', 'suche', 'start', 'scan']) {
      await page.goto(`#/${path}`)
      await page.locator(path === 'scan' ? '.camera-off' : 'main').waitFor()
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width)
      const small = await page.locator('main button:visible, main a:visible, .dock a, .dock button').evaluateAll((list) => list.filter((el) => {
        const b = el.getBoundingClientRect()
        const after = getComputedStyle(el, '::after')
        const extra = after.position === 'absolute' && after.inset.startsWith('-') ? 10 : 0
        // Tage im Monat und Balken sind schmal, weil 7 oder 31 nebeneinander stehen
        return !el.closest('.chart, .week') && (b.height + extra < 44 || b.width + extra < 44) && !el.closest('.segments')
      }).map((el) => `${el.className} ${el.textContent}`))
      expect(small, path).toEqual([])
      if (SHOTS) { await page.waitForTimeout(200); await page.screenshot({ path: `${SHOTS}/${path}-${width}.png` }) }
    }
  })
}

for (const [name, kcal] of [['Maximiliane-Charlotte von der Lind', 12345], ['Bernadette-Sophie', 1430]] as const) {
  test(`Lange Namen und große Zahlen passen: ${name}`, async ({ page, server }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    server.tables.kz_settings[0].display_name = name
    server.tables.kz_entries = [entry({ day, name: `Viel ${'Donaudampfschifffahrt'.repeat(3)}`, time: '12:00', kcal, protein: null, carbs: 10, fat: 3 }),
      entry({ day, name: 'Mehr', time: '12:10', kcal: 0, protein: 62, carbs: 10, fat: 3 })] as never
    await page.goto('')
    await expect(page.locator('.macros li').first()).toContainText('höchst. 58 g')
    if (kcal > 2500) await expect(page.locator('.hero-number')).toHaveText('9.845kcal drüber')
    await page.locator('.hero-number').click()
    await expect(page.locator('.macros li').first()).toContainText('mind. 62 g')
    await expect(page.locator('.hero-number strong')).toHaveText(kcal > 2500 ? '12.345' : '1.430')
    const right = await page.locator('.hero-number strong').evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right })
    const panda = (await page.locator('.hero .panda').boundingBox())!
    expect(right).toBeLessThanOrEqual(panda.x + panda.width * 0.12)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/lang-${kcal}.png` })
  })
}

test('Ohne Ziel lädt die Startseite zum Berechnen ein', async ({ page, server }) => {
  Object.assign(server.tables.kz_settings[0], { goal_kcal: null, goal_protein: null, goal_carbs: null, goal_fat: null })
  await page.goto('')
  await expect(page.getByRole('link', { name: 'Ziel berechnen' })).toBeVisible()
  await expect(page.locator('.hero-number')).toContainText('1.430kcal gegessen')
  await expect(page.locator('.mini-bar')).toHaveCount(0)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/ohne-ziel.png` })
})
