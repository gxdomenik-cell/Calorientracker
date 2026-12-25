import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { parseFoods } from '../demo/data.ts'
import { DRINK_CODES } from '../src/lib/drinks.ts'
import { KIT_CODES } from '../src/lib/kit.ts'
import { SNACK_CODES } from '../src/lib/snacks.ts'
import { entry, expect, test } from './mock.ts'

const codes = new Set([...DRINK_CODES, ...KIT_CODES, ...SNACK_CODES])
const foods = parseFoods(readFileSync('data/bls.csv', 'utf8')).filter((f) => codes.has(String(f.code)))
test.beforeEach(async ({ page, server }) => {
  server.tables.kz_foods = foods
  await page.emulateMedia({ reducedMotion: 'reduce' })
})
const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click()

test('Imbiss: Größe wechseln, mehreres nehmen, zusammen eintragen', async ({ page, server }) => {
  await page.goto('./#/imbiss?mahlzeit=mittag')
  await press(page, 'Döner, normal dazulegen')
  const size = page.getByRole('button', { name: /^Pommes: Größe/ })
  const before = await size.textContent()
  await size.click()
  await expect(size).not.toHaveText(before!)
  await press(page, /^Pommes, groß dazulegen/)
  await press(page, /^Pommes, groß, 1 mal dazulegen/)
  await expect(page.getByRole('button', { name: 'Eintragen' })).toContainText('3 Stück')
  await press(page, /^Eintragen/)
  await expect(page.locator('.items')).toContainText('2 × Pommes')
  await press(page, 'Ins Tagebuch')
  await expect(page.getByText('Gespeichert')).toBeVisible()
  expect(server.tables.kz_entries).toHaveLength(2)
  expect(server.tables.kz_entries.map((e) => [e.name, e.pieces, e.meal])).toEqual([['Döner', 1, 'mittag'], ['Pommes', 2, 'mittag']])
  // Die Suche kennt dieselben Sachen, auch unter anderem Namen
  await page.goto('./#/suche')
  await page.getByRole('searchbox').fill('currywurst')
  await expect(page.locator('.food-row').first()).toContainText('Currywurst')
})

test('Ketten: eigene Reiter, Größen, gemischt mit dem Imbiss', async ({ page, server }) => {
  await page.goto('./#/imbiss?mahlzeit=abend')
  const tabs = page.getByRole('group', { name: 'Auswahl' }).getByRole('button')
  await expect(tabs).toHaveText(['Imbiss', 'McDonald’s', 'Burger King', 'Subway', 'KFC'])
  await press(page, 'McDonald’s')
  await expect(page.getByRole('region', { name: 'Weitere' })).toContainText('Übliche Werte')
  await press(page, 'Big Mac dazulegen')
  await press(page, 'Subway')
  await press(page, 'Tuna Sub: Größe 15 cm, ändern')
  await press(page, 'Tuna Sub, 30 cm dazulegen')
  await press(page, 'KFC')
  await expect(page.getByRole('region', { name: 'Hähnchen' })).toBeVisible()
  await press(page, 'Imbiss')
  await press(page, 'Döner, normal dazulegen')
  await expect(page.getByRole('button', { name: 'Eintragen' })).toContainText('3 Stück')
  await press(page, /^Eintragen/)
  await press(page, 'Ins Tagebuch')
  await expect(page.getByText('Gespeichert')).toBeVisible()
  expect(server.tables.kz_entries.map((e) => [e.name, e.amount])).toEqual([['Big Mac (McDonald’s)', 232], ['Tuna Sub (Subway)', 454], ['Döner', 350]])
  await page.goto('./#/suche')
  await page.getByRole('searchbox').fill('whopper')
  await expect(page.locator('.food-row').first()).toContainText('Whopper')
  await expect(page.locator('.food-row').first()).toContainText('Burger King')
})

test('Getränke: Koffein und Wasser zählen mit, auf Heute steht die Summe', async ({ page, server }) => {
  await page.goto('')
  await expect(page.getByText('Koffein')).toHaveCount(0)
  await page.goto('./#/getraenke')
  const coffee = page.getByRole('region', { name: 'Koffein' })
  await expect(coffee).toContainText('0 mg')
  await press(page, /^Kaffee, 0,2 l dazulegen/)
  await expect(coffee).toContainText('90 mg')
  await press(page, /^Kaffee, 0,2 l, 1 mal dazulegen/)
  await expect(coffee).toContainText('180 mg')
  await expect(page.getByRole('img', { name: 'So viel wie 2 Tassen Kaffee' })).toBeVisible()
  await press(page, 'Energy')
  await press(page, /^Red Bull, 0,25 l dazulegen/)
  await expect(coffee).toContainText('260 mg')
  await press(page, 'Red Bull: einmal weniger')
  await expect(coffee).toContainText('180 mg')
  // Was in der Auswahl liegt, füllt den Wasserzähler schon mit, das Glas kommt dazu
  const water = page.getByRole('region', { name: 'Wasser' })
  await expect(water).toContainText('0,4 l')
  await press(page, 'Ein Glas Wasser dazu')
  await expect(water).toContainText('0,65 l')
  await press(page, /^Eintragen/)
  await press(page, 'Ins Tagebuch')
  const row = page.getByRole('link', { name: /Koffein/ })
  await expect(row).toContainText('180 mg')
  await expect(water).toContainText('0,65 l')
  expect(server.tables.kz_entries).toMatchObject([{ name: 'Kaffee', amount: 400, pieces: 2, unit: 'ml' }])
  await row.click()
  await expect(coffee).toContainText('180 mg')
})

test('Baukasten: Jede Zutat landet im Bild und in der Summe', async ({ page, server }) => {
  await page.goto('./#/imbiss?mahlzeit=abend')
  await page.getByRole('link', { name: 'Selbst zusammenbauen' }).click()
  await press(page, 'Burger')
  await expect(page.getByRole('region', { name: /Burger/ })).toBeVisible()
  const kcal = async () => Number((await page.locator('.built-kcal strong').textContent())!.replace('.', ''))
  const parts = page.locator('.built .drop')
  const [start, count] = [await kcal(), await parts.count()]
  await press(page, 'Bacon dazu')
  await expect.poll(kcal).toBeGreaterThan(start)
  await expect.poll(() => parts.count()).toBeGreaterThan(count)
  const withBacon = await kcal()
  await press(page, /^Rindfleisch, 1 mal dazu/)
  await expect.poll(kcal).toBeGreaterThan(withBacon + 80)
  await press(page, 'Rindfleisch: einmal weniger')
  await expect.poll(kcal).toBe(withBacon)
  await press(page, 'Bacon: einmal weniger')
  await expect.poll(kcal).toBe(start)
  // Zurück aus der Prüfansicht steht alles noch da
  await press(page, 'Eintragen')
  await expect(page.locator('.page-header')).toContainText('Prüfen')
  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect.poll(kcal).toBe(start)
  await press(page, 'Von vorn')
  await expect(page.locator('.bake.in')).toHaveCount(0)
  await expect.poll(kcal).toBeLessThan(start)

  for (const kit of ['Döner', 'Pizza', 'Sub']) {
    await press(page, kit)
    await expect(page.locator('.bake.in').first()).toBeVisible()
    for (const base of await page.getByRole('group', { name: 'Unterlage' }).getByRole('button').all()) {
      await base.click()
      await expect(base).toHaveAttribute('aria-pressed', 'true')
      await expect.poll(kcal).toBeGreaterThan(100)
    }
  }
  await press(page, 'Eintragen')
  await press(page, 'Ins Tagebuch')
  await expect(page.getByText('Gespeichert')).toBeVisible()
  expect(server.tables.kz_entries.length).toBeGreaterThan(3)
  expect(new Set(server.tables.kz_entries.map((e) => `${e.group_name} ${e.meal}`)).size).toBe(1)
})

for (const width of [320, 390]) {
  test(`Neue Seiten passen auf ${width} Pixel, alles ist gut zu treffen`, async ({ page, server }) => {
    server.tables.kz_entries = [entry({ name: 'Suppe', time: '00:01', kcal: 300 })] as never
    await page.setViewportSize({ width, height: 700 })
    const check = async (place: string) => {
      await page.waitForTimeout(150)
      const bad = await page.evaluate(() => {
        const wide = document.documentElement.scrollWidth > innerWidth ? ['Seite zu breit'] : []
        // Kleine runde Knöpfe reagieren auch ein Stück daneben, sieben Wochentage teilen sich die Breite
        const small = [...document.querySelectorAll('main button:not(.plus, .week button), main a')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.width < 43.5 || r.height < 43.5) }).map((b) => `zu klein: ${b.getAttribute('aria-label') ?? b.textContent}`)
        const cut = [...document.querySelectorAll('.bake strong, .drops button, .tiles a, .scan-modes button, .perch strong, .hours button, .looks button')].filter((s) => s.scrollWidth > s.clientWidth + 1).map((s) => `abgeschnitten: ${s.textContent}`)
        return [...wide, ...small, ...cut]
      })
      expect.soft(bad, place).toEqual([])
    }
    await page.goto('./#/heute')
    await page.locator('.snap').focus()
    await page.keyboard.press('ArrowUp')
    await page.waitForTimeout(700)
    await check('Kamera-Knopf gehalten')
    await page.keyboard.press('Escape')
    for (const path of ['heute', 'suche', 'suche?art=selbst', 'liebling/neu', 'freunde', 'profil']) {
      await page.goto(`./#/${path}`)
      await page.locator('main .card').first().waitFor()
      await check(path)
    }
    for (const shelf of ['getraenke', 'imbiss']) {
      await page.goto(`./#/${shelf}`)
      await page.locator('.bake').first().waitFor()
      for (const tab of await page.locator('.shops button').all()) { await tab.click(); await check(`${shelf} ${await tab.textContent()}`) }
    }
    await page.goto('./#/baukasten')
    for (const kit of ['Döner', 'Burger', 'Pizza', 'Sub']) { await press(page, kit); await page.locator('.bake').first().waitFor(); await check(`baukasten ${kit}`) }
  })
}
