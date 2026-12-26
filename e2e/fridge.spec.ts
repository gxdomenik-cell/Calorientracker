import type { Page } from '@playwright/test'
import { entry, expect, test } from './mock.ts'

const SHOTS = process.env.SHOTS
const product = (barcode: string, name: string, kcal = 47) => ({ barcode, name, brand: 'Monster', base_unit: 'ml', serving: 500, size: 500, image: null, kcal, protein: 0, carbs: 12, fat: 0, sugar: 11, fiber: null, sat_fat: null, salt: null })
const tabs = (page: Page) => page.getByRole('navigation', { name: 'Hauptmenü' }).getByRole('link')
const fridge = (page: Page) => page.getByRole('link', { name: 'Kühlschrank' })
const card = (page: Page) => page.locator('.card-win')
const leave = async (page: Page) => { await page.getByRole('button', { name: 'In den Kühlschrank' }).click(); await expect(card(page)).toHaveCount(0) }
async function log(page: Page, search: string, name: RegExp) {
  await page.goto('#/suche')
  await page.getByLabel('Lebensmittel suchen').fill(search)
  await page.getByRole('button', { name }).first().click()
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
}

test('Vor dem ersten Monster verrät nichts den Kühlschrank', async ({ page, server }) => {
  server.tables.kz_entries = [entry({ name: 'Red Bull', time: '00:01', kcal: 45 }), entry({ name: 'Monster Munch', time: '00:02', kcal: 550 })] as never
  await page.goto('')
  await expect(page.locator('.food-row')).toHaveCount(2)
  for (const path of ['heute', 'verlauf', 'bewegung', 'profil']) {
    await page.goto(`#/${path}`)
    await expect(tabs(page)).toHaveCount(4)
    await expect(page.getByText(/Kühlschrank|Sammelkarte/)).toHaveCount(0)
  }
  // Auch die Adresse allein hilft nicht weiter
  await page.goto('#/kuehlschrank')
  await expect.poll(() => new URL(page.url()).hash).toBe('#/heute')
  // Etwas anderes eintragen ändert daran nichts
  await log(page, 'hafer', /Hafer/)
  await expect(page.getByText('Gespeichert')).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  await expect(tabs(page)).toHaveCount(4)
})

test('Das erste Monster schaltet den Kühlschrank frei, jede Dose bringt eine Karte', async ({ page, server }) => {
  server.brands = (q) => [product('5060517888510', 'Monster Juiced - Mango Loco'), product('5060337500401', 'Monster Energy Ultra', 2)].filter((p) => p.name.toLowerCase().includes(q.toLowerCase().split(' ')[0]))
  await log(page, 'mango', /Mango Loco/)
  await expect(card(page).getByRole('heading', { name: 'Kühlschrank entdeckt' })).toBeVisible()
  await expect(card(page)).toContainText('Mango Loco')
  if (SHOTS) { await page.waitForTimeout(1600); await page.screenshot({ path: `${SHOTS}/karte.png` }) }
  await expect(tabs(page)).toHaveCount(4)
  await leave(page)
  await expect(tabs(page)).toHaveCount(5)
  await fridge(page).click()
  await expect(page.getByRole('heading', { name: 'Kühlschrank' })).toBeVisible()
  await expect(page.locator('.shelf button')).toHaveCount(1)
  await expect(page.getByText('1 Karte')).toBeVisible()

  // Zwei Dosen einer neuen Sorte
  await page.goto('#/suche')
  await page.getByLabel('Lebensmittel suchen').fill('ultra')
  await page.locator('.food-row').getByText('Monster Energy Ultra').click()
  await page.getByRole('textbox', { name: /Menge/ }).first().fill('1000')
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(card(page).getByRole('heading', { name: 'Neue Sorte' })).toBeVisible()
  await leave(page)
  // Dieselbe Sorte noch einmal
  await log(page, 'mango', /Mango Loco/)
  await expect(card(page).getByRole('heading', { name: 'Noch eine Karte' })).toBeVisible()
  await leave(page)
  await fridge(page).click()
  await expect(page.locator('.shelf button')).toHaveCount(2)
  await expect(page.getByText('4 Karten')).toBeVisible()
  await expect(page.locator('.shelf button').first()).toHaveAccessibleName('Mango Loco, 2 Karten')

  // Große Karte mit Rückseite
  await page.locator('.shelf button').first().click()
  await expect(page.getByRole('dialog', { name: 'Mango Loco' })).toBeVisible()
  await page.getByRole('button', { name: 'Umdrehen', exact: true }).click()
  await expect(page.locator('.card-view .turner')).toHaveClass(/turned/)
  await expect(page.locator('.card-view .back')).toContainText('2Dosen')
  await expect(page.locator('.card-view .back')).toContainText('240kcal je 500')
  if (SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${SHOTS}/karte-hinten.png` }) }
  await page.getByRole('button', { name: 'Schließen' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('Eine Mahlzeit ändern gibt nur für neue Dosen Karten, Löschen nimmt sie wieder mit', async ({ page, server }) => {
  const can = { ...entry({ name: 'Monster Energy', time: '00:01', kcal: 47 }), amount: 500, unit: 'ml' as const }
  server.tables.kz_entries = [can] as never
  await page.goto('')
  // Schon früher eingetragen: Der Kühlschrank ist einfach da
  await expect(tabs(page)).toHaveCount(5)
  await expect(card(page)).toHaveCount(0)
  await page.goto(`#/eintrag/${can.group_id}`)
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByText('Gespeichert')).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  await page.goto(`#/eintrag/${can.group_id}`)
  await page.getByRole('textbox', { name: /Menge/ }).first().fill('1500')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(card(page).locator('.mcard-count')).toHaveText('×3')
  await leave(page)
  await page.goto(`#/eintrag/${can.group_id}`)
  await page.getByRole('button', { name: 'Löschen' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click()
  await expect(tabs(page)).toHaveCount(4)
})

test('Auch ein Tipp auf Plus bringt die Karte, zwei Sorten kommen nacheinander', async ({ page, server }) => {
  const at = { time: '00:01', group: '22222222-2222-4222-8222-222222222222', groupName: 'Filmabend', icon: 'drink' as const, day: '2026-01-05' }
  server.tables.kz_entries = [entry({ name: 'Monster Ultra Gold', kcal: 2, ...at }), entry({ name: 'The Doctor (Monster)', kcal: 44, ...at })].map((e) => ({ ...e, unit: 'ml', amount: 500 })) as never
  await page.goto('#/suche')
  await page.getByRole('button', { name: 'Filmabend eintragen' }).click()
  await expect(card(page)).toContainText('Ultra Gold')
  await page.getByRole('button', { name: 'Nächste Karte' }).click()
  await expect(card(page)).toContainText('The Doctor')
  await leave(page)
  await page.getByRole('button', { name: 'Fertig' }).click()
  await fridge(page).click()
  await expect(page.locator('.shelf button')).toHaveCount(2)
  await expect(page.getByText('4 Karten')).toBeVisible()
})

test('Auf einem kleinen Handy passt alles, mit wenig Bewegung geht es auch', async ({ page, server }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  server.brands = () => [product('5060896000001', 'Monster Ultra Strawberry Dreams', 3)]
  await log(page, 'strawberry', /Strawberry/)
  await expect(card(page)).toBeVisible()
  const button = (await page.getByRole('button', { name: 'In den Kühlschrank' }).boundingBox())!
  const title = (await card(page).getByRole('heading').boundingBox())!
  expect(title.y).toBeGreaterThanOrEqual(0)
  expect(button.y + button.height).toBeLessThanOrEqual(568)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/karte-klein.png` })
  await leave(page)
  const dock = await page.locator('.dock > *').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => [r.left, r.right]))
  expect(Math.min(...dock.flat())).toBeGreaterThanOrEqual(4)
  expect(Math.max(...dock.flat())).toBeLessThanOrEqual(316)
  // Fünf Zeichen nebeneinander und trotzdem gut zu treffen
  await expect(tabs(page)).toHaveCount(5)
  for (const box of await tabs(page).evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => [r.width, r.height]))) expect(Math.min(...box)).toBeGreaterThanOrEqual(44)
  await fridge(page).click()
  await expect(page.locator('.shelf button')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/kuehlschrank-klein.png`, fullPage: true })
})

test('Mit 5, 15, 30 und 50 Dosen einer Sorte wird die Karte Bronze, Silber, Gold und Rainbow', async ({ page, server }) => {
  const can = (n: number, name: string, amount: number) => ({ ...entry({ name, time: '00:01', kcal: 47, day: `2026-01-${10 + n}` }), amount, unit: 'ml' })
  server.brands = () => [product('5060517888510', 'Monster Juiced - Mango Loco')]
  const steps = [['Bronze', 5, 'Noch 10 bis Silber'], ['Silber', 15, 'Noch 15 bis Gold'], ['Gold', 30, 'Noch 20 bis Rainbow'], ['Rainbow', 50, 'Höchste Stufe']] as const
  for (const [name, count, next] of steps) {
    // Eine Dose fehlt noch zur nächsten Stufe
    server.tables.kz_entries = [can(1, 'Monster Ultra Gold', 500), ...Array.from({ length: count - 1 }, (_, n) => can(2 + (n % 18), 'Monster Mango Loco', 500))] as never
    await page.goto('#/verlauf')
    await page.reload()
    await expect(tabs(page)).toHaveCount(5)
    await log(page, 'mango', /Mango Loco/)
    await expect(card(page).getByRole('heading', { name: `${name}-Karte` })).toBeVisible()
    await expect(card(page).locator('.mcard-count')).toHaveText(`×${count}`)
    if (SHOTS) { await page.waitForTimeout(1700); await page.screenshot({ path: `${SHOTS}/stufe-${count}.png` }) }
    await leave(page)
    await fridge(page).click()
    await page.getByRole('button', { name: `Mango Loco, ${count} Karten, ${name}` }).click()
    await page.getByRole('button', { name: 'Umdrehen', exact: true }).click()
    await expect(page.locator('.card-view .back')).toContainText(next)
    if (SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${SHOTS}/stufe-${count}-hinten.png` }) }
    await page.getByRole('button', { name: 'Schließen' }).click()
  }
  // Dazwischen bleibt die Stufe, und jede Sorte zählt für sich
  await log(page, 'mango', /Mango Loco/)
  await expect(card(page).getByRole('heading', { name: 'Noch eine Karte' })).toBeVisible()
  await leave(page)
  await fridge(page).click()
  await expect(page.getByRole('button', { name: 'Ultra Gold, 1 Karte', exact: true })).toBeVisible()
})

test('20 mal 500 ml in einem Schritt: Kalorien, Karten und Tagebuch zählen alle Dosen', async ({ page, server }) => {
  server.brands = () => [product('5060517888510', 'Monster Juiced - Mango Loco')]
  await page.goto('#/suche')
  await page.getByLabel('Lebensmittel suchen').fill('mango')
  await page.locator('.food-row').getByText('Mango Loco').first().click()
  const pieces = page.getByRole('textbox', { name: /^Anzahl/ })
  await expect(page.getByRole('textbox', { name: /^Menge/ })).toHaveValue('500')
  await expect(pieces).toHaveValue('1')
  await page.getByRole('button', { name: /einmal mehr/ }).click()
  await expect(pieces).toHaveValue('2')
  await expect(page.locator('.sum')).toContainText('480')
  // Gedrückt halten zählt weiter, bis der Finger weggeht
  const plus = (await page.getByRole('button', { name: /einmal mehr/ }).boundingBox())!
  await page.mouse.move(plus.x + 20, plus.y + 20)
  await page.mouse.down()
  await expect.poll(async () => Number(await pieces.inputValue())).toBeGreaterThan(6)
  await page.mouse.up()
  const now = await pieces.inputValue()
  await page.waitForTimeout(350)
  await expect(pieces).toHaveValue(now)
  // Leer geht nicht, zu viel wird begrenzt
  await pieces.fill('')
  await expect(page.getByRole('button', { name: 'Ins Tagebuch' })).toBeDisabled()
  await pieces.fill('500')
  await expect(pieces).toHaveValue('99')
  await pieces.fill('20')
  await expect(page.locator('.item')).toContainText('4.800 kcal')
  if (SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: `${SHOTS}/anzahl.png` }) }
  await page.getByRole('button', { name: 'Als Liebling merken' }).click()
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(card(page).getByRole('heading', { name: 'Kühlschrank entdeckt' })).toBeVisible()
  await expect(card(page).locator('.mcard-count')).toHaveText('×20')
  await leave(page)
  expect(server.tables.kz_entries[0]).toMatchObject({ amount: 10000, pieces: 20, kcal: 4800, unit: 'ml' })
  await expect(page.locator('a.food-row')).toContainText(/20 × .*Mango Loco/)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/anzahl-heute.png` })

  // Wieder öffnen, um eins senken: keine neue Karte
  await page.locator('a.food-row').click()
  await expect(page.getByRole('textbox', { name: /^Menge/ })).toHaveValue('500')
  await expect(pieces).toHaveValue('20')
  await page.getByRole('button', { name: /einmal weniger/ }).click()
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByText('Gespeichert')).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  expect(server.tables.kz_entries[0]).toMatchObject({ amount: 9500, pieces: 19 })

  await expect(page.locator('a.food-row')).toContainText(/19 × .*Mango Loco/)

  // In der Liste steht die Anzahl dabei, ein Tipp auf Plus trägt alle ein
  await page.goto('#/suche')
  await expect(page.locator('.food-row').first()).toContainText('19 × 500 ml')
  await page.getByRole('button', { name: 'Lieblinge' }).click()
  await expect(page.locator('.food-row').first()).toContainText('20 × 500 ml')
  await expect(page.locator('.food-row').first()).toContainText('4.800 kcal')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/anzahl-suche.png` })
  await page.locator('.quick').first().click()
  await expect(card(page).locator('.mcard-count')).toHaveText('×39')
  await leave(page)
  expect(server.tables.kz_entries[1]).toMatchObject({ amount: 10000, pieces: 20 })
})

test('Auch bei mehreren Zutaten lässt sich die Anzahl einstellen', async ({ page, server }) => {
  const at = { time: '00:01', group: '33333333-3333-4333-8333-333333333333', groupName: 'Brotzeit', icon: 'bread' as const }
  const rows = [entry({ name: 'Ei', kcal: 150, ...at }), entry({ name: 'Brot', kcal: 200, ...at })]
  server.tables.kz_entries = rows as never
  await page.goto(`#/eintrag/${at.group}`)
  await page.getByRole('button', { name: 'Ei, Einzelheiten' }).click()
  await page.getByRole('textbox', { name: 'Anzahl Ei' }).fill('3')
  await expect(page.locator('.sheet')).toContainText('450 kcal')
  if (SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/anzahl-zutat.png` }) }
  await page.getByRole('button', { name: 'Schließen' }).click()
  await expect(page.locator('.items')).toContainText('3 × Ei')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/anzahl-mehrere.png` })
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('a.food-row')).toContainText('Brotzeit650 kcal')
})
