import { readFileSync } from 'node:fs'
import { expect, test } from './mock.ts'
import { parseFoods } from '../demo/data.ts'
import { BAKERY_CODES } from '../src/lib/bakery.ts'

const foods = parseFoods(readFileSync('data/bls.csv', 'utf8')).filter((f) => BAKERY_CODES.includes(String(f.code)))
test.beforeEach(({ server }) => { server.tables.kz_foods = [...server.tables.kz_foods, ...foods] })

test('Beim Bäcker mehreres in die Tüte legen und zusammen eintragen', async ({ page, server }) => {
  await page.goto('./#/suche?mahlzeit=fruehstueck')
  await page.getByRole('link', { name: 'Bäcker', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Brötchen' })).toBeVisible()
  await page.getByRole('button', { name: 'Brötchen dazulegen', exact: true }).click()
  await page.getByRole('button', { name: 'Brötchen, 1 mal dazulegen', exact: true }).click()
  await page.getByRole('button', { name: 'Brötchen, 2 mal dazulegen', exact: true }).click()
  await page.getByRole('button', { name: 'Brötchen: einmal weniger', exact: true }).click()
  await page.getByRole('button', { name: 'Croissant dazulegen', exact: true }).click()

  // Die Tüte bleibt, auch wenn man bei einem anderen Laden weiterschaut
  await page.getByRole('button', { name: 'Lidl', exact: true }).click()
  // Backecke zuerst, mit Hinweis auf übliche Werte, darunter die Packungen
  const fresh = page.getByRole('region', { name: 'Backecke' })
  await expect(fresh).toContainText('Übliche Werte')
  await expect(fresh.getByRole('button', { name: 'Laugenbrezel dazulegen', exact: true })).toContainText('248 kcal')
  await page.getByRole('region', { name: 'Aus der Packung' }).getByRole('button', { name: 'Laugenbrezel dazulegen', exact: true }).click()
  // 2 × 60 g zu 280, 55 g zu 426, 87 g zu 291 kcal
  const bag = page.getByRole('button', { name: 'Eintragen' })
  await expect(bag).toContainText('4 Stück · 823 kcal')
  await bag.click()
  await expect(page.getByRole('listitem', { name: 'Brötchen', exact: true })).toContainText('2 × Brötchen336 kcal')
  await expect(page.getByLabel('Menge Croissant')).toHaveValue('55')
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page).toHaveURL(/#\/heute/)
  const saved = server.tables.kz_entries
  expect(saved.map((e) => [e.name, e.amount, e.pieces, e.source, e.source_ref, e.meal])).toEqual([
    ['Brötchen', 120, 2, 'bls', 'B511000', 'fruehstueck'], ['Croissant', 55, 1, 'bls', 'D771600', 'fruehstueck'], ['Laugenbrezel (Lidl)', 87, 1, 'product', '4056489423867', 'fruehstueck'],
  ])
})

test('Die Suche kennt Semmel und Schrippe und trägt ein Stück ein', async ({ page }) => {
  await page.goto('./#/suche')
  const search = page.getByRole('searchbox', { name: 'Lebensmittel suchen' })
  const baker = page.locator('section', { has: page.getByRole('heading', { name: 'Vom Bäcker' }) })
  for (const word of ['Schrippe', 'Semmeln', 'Brötchen']) {
    await search.fill(word)
    await expect(baker.getByRole('listitem').first()).toContainText('Brötchen60 g168 kcal')
  }
  await search.fill('Kaufland Milchbrötchen')
  await expect(baker.getByRole('listitem')).toHaveCount(1)
  await expect(baker).toContainText('Kaufland · 40 g')
  await baker.getByRole('button').first().click()
  await expect(page.getByLabel('Menge Milchbrötchen (Kaufland)')).toHaveValue('40')
  await expect(page.getByLabel('Anzahl Milchbrötchen (Kaufland)')).toHaveValue('1')
})

test('Ohne Netz bleiben die Backwaren da', async ({ page, context }) => {
  await page.goto('./#/baecker')
  await expect(page.getByRole('button', { name: 'Laugenbrezel dazulegen' })).toBeVisible()
  await context.setOffline(true)
  await page.evaluate(() => { location.hash = '#/heute' })
  await page.evaluate(() => { location.hash = '#/baecker' })
  await expect(page.getByRole('button', { name: 'Laugenbrezel dazulegen' })).toBeVisible()
  await page.getByRole('button', { name: 'Globus', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Backecke' })).toBeVisible()
})

for (const width of [320, 390]) {
  test(`Die Theke passt auf ${width} Pixel, alles ist gut zu treffen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await page.goto('./#/baecker')
    await page.getByRole('button', { name: 'Sonnenblumenbrötchen dazulegen' }).click()
    for (const shop of ['Bäcker', 'Kaufland', 'Rewe', 'Globus']) {
      await page.getByRole('button', { name: shop, exact: true }).click()
      const bad = await page.evaluate(() => {
        const wide = document.documentElement.scrollWidth > innerWidth ? ['Seite zu breit'] : []
        const small = [...document.querySelectorAll('main button, main a')].filter((b) => { const r = b.getBoundingClientRect(); return r.width < 44 || r.height < 44 }).map((b) => `zu klein: ${b.textContent}`)
        const cut = [...document.querySelectorAll('.bake strong')].filter((s) => s.scrollWidth > s.clientWidth + 1).map((s) => `abgeschnitten: ${s.textContent}`)
        return [...wide, ...small, ...cut]
      })
      expect(bad, shop).toEqual([])
      // Nach dem Wechsel steht man wieder oben
      await expect(page.locator('.bake').first()).toBeInViewport({ ratio: 1 })
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/theke-${width}-${shop}.png`, animations: 'disabled' })
      await page.evaluate(() => scrollTo(0, 500))
    }
    if (process.env.SHOTS) {
      await page.screenshot({ path: `${process.env.SHOTS}/theke-${width}-tief.png`, animations: 'disabled' })
      await page.goto('./#/suche')
      await page.getByRole('link', { name: 'Bäcker', exact: true }).waitFor()
      await page.screenshot({ path: `${process.env.SHOTS}/theke-${width}-eintragen.png`, animations: 'disabled' })
      await page.getByRole('searchbox').fill('Laugen')
      await page.getByText('Laugenbrezel').first().waitFor()
      await page.screenshot({ path: `${process.env.SHOTS}/theke-${width}-suche.png`, animations: 'disabled' })
    }
  })
}
