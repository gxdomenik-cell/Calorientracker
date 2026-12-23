import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { parseFoods } from '../demo/data.ts'
import type { Server } from './mock.ts'
import { entry, expect, test } from './mock.ts'

const SHOTS = process.env.SHOTS
const FOODS = parseFoods(readFileSync('data/bls.csv', 'utf8'))
const DAY = '2026-12-22'
const NOW = new Date('2026-12-22T17:30:00Z') // 18:30 Uhr in Berlin

test.beforeEach(async ({ page, server }) => {
  await page.clock.setFixedTime(NOW)
  server.tables.kz_foods = FOODS
  server.match = (term) => FOODS.filter((f) => String(f.name).toLowerCase().includes(term)).slice(0, 25)
})
const goal = (server: Server, values: object) => Object.assign(server.tables.kz_settings[0], values)
const rail = (page: Page) => page.getByRole('region', { name: 'Ideen fürs Abendessen' })
const cards = (page: Page, name: string) => page.getByRole('region', { name, exact: true }).locator('.dish-card')
async function addFood(page: Page, search: string, name: string, amount: string) {
  await page.getByRole('button', { name: 'Zutat hinzufügen' }).click()
  await page.getByLabel('Lebensmittel suchen').fill(search)
  await page.getByRole('dialog').getByRole('button', { name, exact: false }).first().click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByLabel(`Menge ${name}`).fill(amount)
}

test('Heute schlägt etwas für die nächste Mahlzeit vor, von dort bis ins Tagebuch', async ({ page, server }) => {
  goal(server, { goal_type: 'lose', goal_kcal: 1500, goal_protein: 120 })
  server.tables.kz_entries.push({ ...entry({ name: 'Müsli', time: '08:00', kcal: 400, meal: 'fruehstueck', day: DAY }) }, { ...entry({ name: 'Suppe', time: '12:30', kcal: 500, meal: 'mittag', day: DAY }) })
  await page.goto('')
  await expect(rail(page).locator('.dish-card')).toHaveCount(7)
  if (SHOTS) { await rail(page).scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/ideen.png` }) }
  await rail(page).locator('.dish-card').first().click()
  const name = await page.locator('.recipe-name h2').innerText()
  const kcal = Number(await page.locator('.donut strong').innerText())
  // Noch 600 kcal für Abendessen und Snack, also rund 450
  expect(kcal).toBeGreaterThan(300)
  expect(kcal).toBeLessThan(600)
  await page.getByRole('button', { name: /eintragen$/ }).click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue(name)
  expect(server.tables.kz_entries).toHaveLength(2)
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.getByRole('region', { name: 'Abendessen', exact: true })).toContainText(name)
  const saved = server.tables.kz_entries.slice(2)
  expect(saved.length).toBeGreaterThan(2)
  expect(saved.every((e) => e.group_name === name && e.meal === 'abend' && e.source === 'bls' && e.day === DAY)).toBe(true)
  expect(Math.abs(saved.reduce((a, e) => a + (e.kcal as number), 0) - kcal)).toBeLessThan(12)
  // Danach geht es um den Snack
  await expect(page.getByRole('region', { name: 'Ideen für einen Snack' })).toBeVisible()
})

test('Vorschläge richten sich nach dem Ziel und dem, was übrig ist', async ({ page, server }) => {
  goal(server, { goal_type: 'lose', goal_kcal: 1500, goal_protein: 120 })
  await page.goto('#/rezepte?mahlzeit=mittag')
  await expect(page.getByRole('heading', { name: 'Passt zum Abnehmen' })).toBeVisible()
  await expect(cards(page, 'Vorschläge')).toHaveCount(6)
  const light = await cards(page, 'Vorschläge').locator('strong').allTextContents()
  goal(server, { goal_type: 'bulk', goal_kcal: 3400, goal_protein: 150 })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Passt zum Bulking' })).toBeVisible()
  await expect(cards(page, 'Vorschläge').getByText(/Portionen/).first()).toBeVisible()
  const rich = await cards(page, 'Vorschläge').locator('strong').allTextContents()
  expect(rich).not.toEqual(light)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/rezepte.png` })
  // Portion aus dem Vorschlag ist auf der Rezeptseite schon gewählt
  const card = cards(page, 'Vorschläge').filter({ hasText: '1½ Portionen' }).first()
  await card.click()
  await expect(page.getByRole('button', { name: '1½ Portionen eintragen' })).toBeVisible()
  // Tagesziel erreicht: keine Leiste mehr auf Heute
  server.tables.kz_entries.push({ ...entry({ name: 'Festessen', time: '13:00', kcal: 3600, meal: 'mittag', day: DAY }) })
  await page.goto('#/heute')
  await page.reload()
  await expect(page.getByText('Festessen')).toBeVisible()
  await expect(page.locator('.ideas')).toHaveCount(0)
})

test('Ohne Ziel gibt es Ideen und den Weg zur Zielberechnung', async ({ page, server }) => {
  goal(server, { goal_type: null, goal_kcal: null, goal_protein: null, goal_carbs: null, goal_fat: null })
  await page.goto('#/rezepte?mahlzeit=snack')
  await expect(page.getByRole('heading', { name: 'Ideen', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Ziel berechnen' }).click()
  await expect(page.getByRole('heading', { name: 'Was ist dein Ziel?' })).toBeVisible()
})

test('Eigenes Rezept anlegen, eintragen, ändern und löschen', async ({ page, server }) => {
  await page.goto('#/suche?mahlzeit=abend')
  await page.getByRole('link', { name: 'Rezepte' }).click()
  await page.getByRole('link', { name: 'Eigenes Rezept anlegen' }).last().click()
  await expect(page.getByRole('button', { name: 'Speichern' })).toBeDisabled()
  await page.getByLabel('Name des Rezepts').fill('Omas Nudeltopf')
  await page.getByRole('group', { name: 'Passt zu' }).getByRole('button', { name: 'Mittagessen' }).click()
  await addFood(page, 'teigwaren eifrei, roh', 'Teigwaren eifrei, roh', '400')
  // Zurück und wieder hinein: Das Angefangene ist noch da
  await page.goBack()
  await page.getByRole('link', { name: 'Eigenes Rezept anlegen' }).last().click()
  await expect(page.getByLabel('Name des Rezepts')).toHaveValue('Omas Nudeltopf')
  await addFood(page, 'tomate roh', 'Tomate roh', '500')
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Reicht für: mehr' }).click()
  await page.getByLabel('Dauer in Minuten').fill('25')
  await page.getByLabel('Zubereitung').fill('Nudeln kochen.\n\nTomaten dazu.')
  // 400 g × 346 + 500 g × 22 = 1.494 kcal für 4 Portionen
  await expect(page.locator('.donut')).toContainText('374')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/rezept-neu.png`, fullPage: true })
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.recipe-name')).toContainText('Omas Nudeltopf')
  await expect(page.locator('.steps li')).toHaveText(['Nudeln kochen.', 'Tomaten dazu.'])
  const [saved] = server.tables.kz_recipes
  expect(saved).toMatchObject({ name: 'Omas Nudeltopf', meals: ['mittag', 'abend'], portions: 4, minutes: 25 })
  expect((saved.items as unknown[]).length).toBe(2)

  // Doppelte Portion, Zutaten für 6
  await page.getByRole('group', { name: 'Portionen' }).getByRole('button', { name: '2', exact: true }).click()
  await expect(page.locator('.donut')).toContainText('747')
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Zutaten für: mehr' }).click()
  await expect(page.getByRole('region', { name: 'Zutaten' })).toContainText('600 g')
  await page.getByRole('button', { name: '2 Portionen eintragen' }).click()
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.getByRole('region', { name: 'Abendessen', exact: true })).toContainText('747')
  expect(server.tables.kz_entries.map((e) => e.amount)).toEqual([200, 250])

  // Über die Suche wiederfinden, ändern, löschen
  await page.goto('#/suche?mahlzeit=mittag')
  await page.getByLabel('Lebensmittel suchen').fill('nudeltopf')
  await page.getByRole('button', { name: /Omas Nudeltopf/ }).first().click()
  await page.getByRole('link', { name: 'Rezept ändern' }).click()
  await page.getByRole('button', { name: 'Reicht für: weniger' }).click()
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.donut')).toContainText('498')
  expect(server.tables.kz_recipes).toHaveLength(1)
  await page.getByRole('link', { name: 'Rezept ändern' }).click()
  await page.getByRole('button', { name: 'Löschen' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click()
  await expect(page.getByRole('heading', { name: 'Deine Rezepte' })).toBeVisible()
  expect(server.tables.kz_recipes).toHaveLength(0)
  expect(server.tables.kz_entries).toHaveLength(2)
})

test('Ein mitgeliefertes Rezept wird beim Anpassen zur eigenen Kopie', async ({ page, server }) => {
  await page.goto('#/rezept/shakshuka')
  await page.getByRole('link', { name: 'Als eigenes Rezept anpassen' }).click()
  await page.getByLabel('Menge Feta').fill('100')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('link', { name: 'Rezept ändern' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Zutaten' })).toContainText('100 g')
  expect(server.tables.kz_recipes).toHaveLength(1)
  await page.goto('#/rezepte?mahlzeit=abend')
  await expect(cards(page, 'Deine Rezepte')).toHaveCount(1)
  await page.goto('#/rezept/gibt-es-nicht')
  await expect(page.getByText('Dieses Rezept gibt es nicht mehr.')).toBeVisible()
})

test('Gegessene Gramm eintragen statt ganzer Portionen', async ({ page, server }) => {
  await page.goto('#/rezept/haehnchen-reis?mahlzeit=abend')
  const eaten = page.getByLabel('Gegessen in Gramm')
  const whole = page.getByLabel('Ganzes Gericht in Gramm')
  const size = (name: string) => page.getByRole('group', { name: 'Portionen', exact: true }).getByRole('button', { name, exact: true })
  const kcal = async () => Number(await page.locator('.donut strong').innerText())
  // Die Zahl im Ring zählt weich zum neuen Wert
  const reaches = (n: number) => expect.poll(async () => Math.abs(await kcal() - n)).toBeLessThan(2)
  await expect(whole).toHaveValue('1150')
  await expect(eaten).toHaveValue('575')
  await reaches(561)
  const one = await kcal()
  await size('½').click()
  await expect(eaten).toHaveValue('288')
  // Genau gewogen: 230 g sind zwei Fünftel einer Portion
  await eaten.fill('230')
  await expect(size('½')).toHaveAttribute('aria-pressed', 'false')
  await reaches(one * 0.4)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/rezept-gramm.png` })
  // Das fertige Gericht wiegt weniger als gedacht, also steckt in 230 g mehr
  await whole.fill('920')
  await reaches(one * 0.5)
  // Doppelt gekocht, gleicher Topf: Das Gewogene bleibt stehen
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Zutaten für: mehr' }).click()
  await expect(whole).toHaveValue('920')
  await expect(eaten).toHaveValue('230')
  await reaches(one)
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Zutaten für: weniger' }).click()
  await eaten.fill('')
  await expect(page.getByRole('button', { name: /eintragen$/ })).toBeDisabled()
  await eaten.fill('230')
  await page.getByRole('button', { name: '230 g eintragen' }).click()
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.getByRole('region', { name: 'Abendessen', exact: true })).toContainText('Hähnchen-Reis-Pfanne')
  const sum = server.tables.kz_entries.reduce((a, e) => a + (e.kcal as number), 0)
  expect(Math.abs(sum - one / 2)).toBeLessThan(6)
})

test('Eigenes Rezept merkt sich, was es fertig gekocht wiegt', async ({ page, server }) => {
  await page.goto('#/rezept/linsensuppe/aendern')
  const weight = page.getByLabel('Fertiges Gewicht in Gramm')
  await expect(weight).toHaveValue('1550')
  // Mehr Linsen: Das Gewicht wächst im selben Verhältnis mit
  await page.getByLabel('Menge Rote Linsen').fill('267')
  await expect(weight).toHaveValue('1705')
  await weight.fill('1800')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByLabel('Ganzes Gericht in Gramm')).toHaveValue('1800')
  await expect(page.getByLabel('Gegessen in Gramm')).toHaveValue('600')
  expect(server.tables.kz_recipes[0].weight).toBe(1800)
  await page.getByRole('link', { name: 'Rezept ändern' }).click()
  await weight.fill('')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByLabel('Ganzes Gericht in Gramm')).toHaveValue('957')
  expect(server.tables.kz_recipes[0].weight).toBeNull()
})
