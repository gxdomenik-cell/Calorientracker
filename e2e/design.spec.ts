import type { Page } from '@playwright/test'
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

/** Texte, die breiter sind als der erlaubte Anteil ihres Kastens. */
const tooWide = (page: Page, text: string, frame: string, share: number) => page.locator(text).evaluateAll((list, [frame, share]) => list.flatMap((el) => {
  const range = document.createRange()
  range.selectNodeContents(el)
  const [inner, outer] = [range.getBoundingClientRect().width, el.closest(frame)!.getBoundingClientRect().width * share]
  return inner > outer ? [`${el.textContent}: ${Math.round(inner)} > ${Math.round(outer)}`] : []
}), [frame, share] as const)

for (const [time, look, sky] of [['07:30', 'morgen', '#FFD9B5'], ['14:00', 'tag', '#B5DDF2'], ['18:30', 'abend', '#F6B08F'], ['23:15', 'nacht', '#1C2C4C']] as const) {
  test(`Der Himmel passt zur Uhrzeit ${time}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(`${day}T${time}:00+01:00`))
    await page.goto('')
    await expect(page.locator('html')).toHaveAttribute('data-time', look)
    await expect(page.locator('meta[name=theme-color]')).toHaveAttribute('content', sky)
    await expect(page.locator('.day-title')).toHaveCSS('color', look === 'nacht' ? 'rgb(255, 255, 255)' : 'rgb(20, 28, 14)')
    await page.goto('#/verlauf')
    await expect(page.locator('meta[name=theme-color]')).toHaveAttribute('content', '#EDF1E3')
  })
}

for (const width of [360, 390, 430]) {
  test(`Alle Seiten passen bei ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('')
    await expect(page.getByRole('heading', { name: 'Heute' })).toBeVisible()
    await expect(page.locator('.hero-number')).toHaveText('1.070kcal übrig')
    await expect(page.locator('.macros li').first()).toHaveText('92 / 120 gEiweiß')
    await expect(page.locator('.macros .ring-fill[opacity="1"]')).toHaveCount(3)
    await expect(page.locator('.meal h2')).toHaveText(['Frühstück', 'Mittagessen', 'Snack'])
    await expect(page.locator('.meal-empty')).toHaveText(['Abendessen'])
    await expect(page.locator('.side')).toHaveText(['1.430gegessen', '2.500Ziel'])
    await expect(page.locator('.week [aria-pressed=true]')).toHaveText('D22')
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '57')

    // Der Panda sitzt auf der Karte und verdeckt weder die Woche noch den Ring
    const box = async (s: string) => (await page.locator(s).first().boundingBox())!
    const panda = await box('.scene .panda')
    const card = await box('.balance')
    expect(panda.y + panda.height - card.y).toBeGreaterThan(2)
    expect(panda.y + panda.height).toBeLessThan((await box('.ring')).y)
    expect(panda.y).toBeGreaterThan((await box('.week .mini-ring')).y + 40)
    expect(await tooWide(page, '.hero-number strong', '.ring', 0.72)).toEqual([])
    expect(await tooWide(page, '.macros strong, .macros span', '.macros li', 1)).toEqual([])
    expect(await tooWide(page, '.side strong, .side span', '.side', 1)).toEqual([])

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
      if (path === 'suche') expect(await tooWide(page, '.meal-tabs span', '.meal-tabs button', 1)).toEqual([])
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
    if (kcal > 2500) await expect(page.locator('.hero-number')).toHaveText('9.845kcal drüber')
    await expect(page.locator('.macros li').first()).toContainText('mind. 62 g')
    await expect(page.locator('.side strong').first()).toHaveText(kcal > 2500 ? '12.345' : '1.430')
    expect(await tooWide(page, '.hero-number strong', '.ring', 0.72)).toEqual([])
    expect(await tooWide(page, '.macros strong, .macros span', '.macros li', 1)).toEqual([])
    expect(await tooWide(page, '.side strong, .side span', '.side', 1)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/lang-${kcal}.png` })
  })
}

test('Ohne Ziel lädt die Startseite zum Berechnen ein', async ({ page, server }) => {
  Object.assign(server.tables.kz_settings[0], { goal_kcal: null, goal_protein: null, goal_carbs: null, goal_fat: null })
  await page.goto('')
  await expect(page.getByRole('link', { name: 'Ziel berechnen' })).toBeVisible()
  await expect(page.locator('.hero-number')).toContainText('1.430kcal gegessen')
  await expect(page.locator('.macros .ring-fill[opacity="1"]')).toHaveCount(0)
  await expect(page.locator('.macros li').first()).toHaveText('92 gEiweiß')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/ohne-ziel.png` })
})
