import type { Page } from '@playwright/test'
import sharp from 'sharp'
import { expect, test } from './mock.ts'

const SHOTS = process.env.SHOTS
const NOW = new Date('2026-12-22T12:00:00Z') // 13 Uhr in Berlin
const per100 = (kcal: number, protein: number, carbs: number, fat: number) => ({ kcal, protein, carbs, fat, sugar: null, fiber: null, sat_fat: null, salt: null })
const photo = async () => ({ name: 'tabelle.jpg', mimeType: 'image/jpeg', buffer: await sharp({ create: { width: 800, height: 600, channels: 3, background: '#c96' } }).jpeg().toBuffer() })
const breakfast = {
  kind: 'food', is_food: true, meal_name: 'Eier und Brot', icon: 'egg', hidden_fat_question: null,
  items: [
    { name: 'Hühnerei, gekocht', food_name: 'Hühnerei gekocht', grams: 110, grams_min: 110, grams_max: 110, confidence: 'high', unit: 'g', source: 'bls', source_ref: 'E111100', per100: per100(137, 12, 1, 9) },
    { name: 'Sauerteigbrot', food_name: null, grams: 45, grams_min: 40, grams_max: 60, confidence: 'medium', unit: 'g', source: 'ai_estimate', source_ref: null, per100: per100(230, 7, 45, 1) },
  ],
}

const snap = (page: Page) => page.locator('.snap')
const drop = (page: Page, name: string) => page.locator('.drops').getByRole('button', { name, exact: true })
const middle = async (page: Page, target = snap(page)) => {
  const box = (await target.boundingBox())!
  return { x: box.x + box.width - 31, y: box.y + box.height / 2 }
}
/** Drückt den Kamera-Knopf und wartet, bis die Tropfen oben sind. Der Finger bleibt liegen. */
async function press(page: Page) {
  const { x, y } = await middle(page)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await expect(drop(page, 'Text')).toBeVisible()
  // Der oberste über dem Daumen steht an seinem Platz
  await expect.poll(async () => { const box = (await drop(page, 'Speisekarte').locator('i').boundingBox())!; return box.y + box.height / 2 - y }).toBeCloseTo(-404, 0)
}
async function hold(page: Page) { await press(page); await page.mouse.up() }

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(NOW) })

test('Kamera-Knopf halten: alle Wege steigen auf, jeder führt woandershin', async ({ page }) => {
  await page.goto('')
  const rest = await snap(page).boundingBox()
  await hold(page)
  await expect(page.locator('.drops button')).toHaveText(['KI-Scan', 'Barcode', 'Tabelle', 'Speisekarte', 'Text', 'Einsprechen', 'Rezepte', 'Selbst eintragen', 'Imbiss', 'Bäcker', 'Getränke', 'Baukasten', 'Stammlokal'])
  const boxes = await Promise.all((await page.locator('.drops i').all()).map((i) => i.boundingBox()))
  for (const [i, box] of boxes.entries()) {
    expect(box!.width).toBeGreaterThanOrEqual(60)
    if (i % 4) expect(box!.y + box!.height).toBeLessThan(boxes[i - 1]!.y)
    if (i > 3 && i < 12) expect(box!.x + box!.width).toBeLessThan(boxes[i - 4]!.x)
  }
  expect(await page.locator('.liquid path').getAttribute('d')).toContain('a30 30')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/tropfen.png` })

  for (const [name, hash] of [['Barcode', '#/scan?art=barcode'], ['Tabelle', '#/scan?art=tabelle'], ['KI-Scan', '#/scan'], ['Speisekarte', '#/scan?art=karte'], ['Text', '#/text'], ['Einsprechen', '#/text?art=sprechen'],
    ['Rezepte', '#/rezepte'], ['Selbst eintragen', '#/suche?art=selbst'], ['Imbiss', '#/imbiss'], ['Bäcker', '#/baecker'], ['Getränke', '#/getraenke'], ['Baukasten', '#/baukasten'], ['Stammlokal', '#/lokale']]) {
    if (name !== 'Barcode') await hold(page)
    await drop(page, name).click()
    await expect.poll(() => new URL(page.url()).hash).toBe(hash)
    await expect(snap(page)).toHaveCount(0)
    await page.goBack()
    await expect(snap(page)).toBeVisible()
  }
  // In Ruhe sieht der Knopf aus wie vorher
  await expect(page.locator('.drops, .veil, .liquid')).toHaveCount(0)
  expect(await snap(page).boundingBox()).toEqual(rest)
})

test('Wer sofort zurückgeht, findet die Knöpfe geschlossen vor', async ({ page }) => {
  await page.goto('')
  await hold(page)
  await page.evaluate(() => { document.querySelector<HTMLElement>('[data-way="4"]')!.click(); history.back() })
  await expect(page.locator('.drops, .veil, .liquid')).toHaveCount(0)
  await expect(snap(page)).toHaveAttribute('aria-label', 'Essen hinzufügen')
})

test('Eintragen über das Plus: nur Mahlzeit, Suche und Listen. Eigene Werte gibt es im Kamera-Knopf', async ({ page, server }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Abendessen hinzufügen' }).click()
  await expect(page.getByLabel('Lebensmittel suchen')).toBeVisible()
  await expect(page.locator('.picker')).toHaveText('ZuletztLieblingeProdukteHier steht bald, was du gern isst.')

  await page.goto('')
  await hold(page)
  await drop(page, 'Selbst eintragen').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Selbst eintragen')
  await page.getByRole('button', { name: 'Snack' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Omas Kuchen')
  await page.getByRole('textbox', { name: 'Kalorien' }).fill('350')
  await page.getByRole('button', { name: 'Übernehmen' }).click()
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.locator('.food-row')).toContainText('Omas Kuchen')
  expect(server.tables.kz_entries[0]).toMatchObject({ source: 'manual', meal: 'snack', kcal: 350 })
})

test('Hochziehen und Loslassen wählt in einem Zug', async ({ page }) => {
  await page.goto('')
  await press(page)
  const to = await middle(page, drop(page, 'Barcode'))
  await page.mouse.move(to.x, to.y, { steps: 6 })
  await expect(page.locator('.drops .hot')).toHaveText('Barcode')
  await page.mouse.up()
  await expect.poll(() => new URL(page.url()).hash).toBe('#/scan?art=barcode')
})

test('Kurz tippen öffnet weiter die Kamera, zu frühes Loslassen wählt nichts', async ({ page }) => {
  await page.goto('')
  const { x, y } = await middle(page)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.locator('.drops').waitFor({ state: 'attached' })
  await page.mouse.up()
  await expect(drop(page, 'KI-Scan')).toBeVisible()
  expect(new URL(page.url()).hash).toBe('')

  // Schließen: über den Knopf, daneben oder mit Escape
  await snap(page).click()
  await expect(page.locator('.drops')).toHaveCount(0)
  await hold(page)
  await page.mouse.click(40, 200)
  await expect(page.locator('.drops')).toHaveCount(0)
  await snap(page).focus()
  await page.keyboard.press('ArrowUp')
  await expect(drop(page, 'Text')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.drops')).toHaveCount(0)

  await snap(page).click()
  await expect.poll(() => new URL(page.url()).hash).toBe('#/scan')
})

test('Der Hinweis erscheint nur, bis jemand den Knopf gehalten hat', async ({ page }) => {
  await page.goto('')
  await expect(page.locator('.hold-hint')).toHaveText('Gedrückt halten')
  await hold(page)
  await snap(page).click()
  await expect(page.locator('.drops')).toHaveCount(0)
  await expect(page.locator('.hold-hint')).toHaveCount(0)
  await page.reload()
  await expect(snap(page)).toBeVisible()
  await expect(page.locator('.hold-hint')).toHaveCount(0)
})

test.describe('Weniger Bewegung', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  test('Die Knöpfe stehen sofort oben', async ({ page }) => {
    await page.goto('')
    await snap(page).focus()
    await page.keyboard.press('ArrowUp')
    const { y } = await middle(page)
    const box = (await drop(page, 'Speisekarte').locator('i').boundingBox())!
    expect(box.y + box.height / 2 - y).toBeCloseTo(-404, 0)
    await page.keyboard.press('Escape')
    await expect(page.locator('.drops')).toHaveCount(0)
  })
})

test('Text: ein Satz wird zu geprüften Zutaten am richtigen Tag', async ({ page, server }) => {
  let answer: { status?: number; body: unknown } = { body: { kind: 'none', is_food: false, meal_name: '', icon: 'other', items: [], hidden_fat_question: null } }
  server.functions['kz-scan'] = () => answer
  await page.goto('#/heute?tag=2026-12-21')
  await hold(page)
  await drop(page, 'Text').click()
  const field = page.getByRole('textbox', { name: 'Was gab es?' })
  await expect(field).toBeFocused()
  await expect(page.getByText('Gestern')).toBeVisible()
  await expect(page.getByText('Der Text geht zur Auswertung an Groq.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Weiter' })).toBeDisabled()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/text.png` })

  await field.fill('blabla')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.getByRole('alert')).toHaveText('Darin habe ich kein Essen erkannt.')
  await expect(page.getByRole('link', { name: 'Lieber suchen' })).toHaveAttribute('href', '#/suche?tag=2026-12-21')

  answer = { status: 429, body: { error: 'daily_limit', message: 'Du hast heute schon 20 Texte ausgewertet. Morgen geht es weiter.' } }
  await field.fill('2 gekochte Eier und ein Brot')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await field.press('Enter')
  await expect(page.getByRole('alert')).toContainText('schon 20 Texte')

  answer = { body: breakfast }
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect(page.locator('.item')).toHaveCount(2)
  await expect(page.locator('.item', { hasText: 'Sauerteigbrot' })).toContainText('KI-Schätzung')
  expect(server.calls.at(-1)!.body).toEqual({ mode: 'text', text: '2 gekochte Eier und ein Brot' })
  // Erst die Bestätigung schreibt ins Tagebuch
  expect(server.tables.kz_entries).toHaveLength(0)
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.locator('.food-row')).toContainText('Eier und Brot')
  expect(server.tables.kz_entries.map((e) => [e.day ?? String(e.eaten_at).slice(0, 10), e.amount])).toEqual([['2026-12-21', 110], ['2026-12-21', 45]])
  // Der Text selbst bleibt nirgends liegen
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain('gekochte Eier und')
})

test('Barcode-Modus wertet kein Essen aus, Tabellen-Modus führt direkt zum Produkt', async ({ page, server }) => {
  server.functions['kz-scan'] = () => ({ body: { is_label: true, name: 'Knusperkekse', brand: null, base_unit: 'g', ...per100(480, 6, 62, 22) } })
  await page.goto('#/scan?art=barcode')
  { const chooser = page.waitForEvent('filechooser'); await page.getByRole('button', { name: 'Aus der Galerie' }).click(); await (await chooser).setFiles(await photo()) }
  await expect(page.getByRole('alert')).toHaveText('Auf dem Foto ist kein Barcode zu erkennen.')
  expect(server.calls).toHaveLength(0)

  await page.goto('#/scan?art=tabelle')
  await expect(page.getByRole('button', { name: 'Werte eintippen' })).toBeVisible()
  { const chooser = page.waitForEvent('filechooser'); await page.getByRole('button', { name: 'Aus der Galerie' }).click(); await (await chooser).setFiles(await photo()) }
  await expect(page.getByLabel('Name')).toHaveValue('Knusperkekse')
  expect(server.calls.map((c) => c.body.mode)).toEqual(['label'])
  await page.getByRole('button', { name: 'Übernehmen' }).click()
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.locator('.food-row')).toContainText('480 kcal')
})

test('Zurück bleibt in der App, auch wenn eine Seite direkt geöffnet wurde', async ({ page }) => {
  const hash = () => new URL(page.url()).hash
  for (const [path, button, home] of [['scan', 'Schließen', '#/heute'], ['suche', 'Zurück', '#/heute'], ['ziele', 'Zurück', '#/profil'], ['start', 'Zurück', '#/profil'], ['rezept/shakshuka/aendern', 'Zurück', '#/rezepte']]) {
    // Etwas anderes davor im selben Tab, wie nach einem Link aus einer Nachricht
    await page.goto('icon.svg')
    await page.goto(`#/${path}`)
    await page.getByRole('button', { name: button, exact: true }).click()
    await expect.poll(hash).toBe(home)
  }
  // Von dort geht es wieder ganz normal vor und zurück, auch nach dem Umschalten in der Kamera
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rezepte')
  await page.goto('#/verlauf')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Verlauf')
  await page.reload()
  await snap(page).click()
  await page.getByRole('button', { name: 'Barcode', exact: true }).click()
  await expect.poll(hash).toBe('#/scan?art=barcode')
  await page.getByRole('button', { name: 'Tabelle', exact: true }).click()
  await page.getByRole('button', { name: 'Schließen' }).click()
  await expect.poll(hash).toBe('#/verlauf')
  await page.goBack()
  await page.goForward()
  await expect.poll(hash).toBe('#/verlauf')
})

test('Ein Tipp auf den Tag öffnet den Kalender des Handys', async ({ page }) => {
  await page.addInitScript(() => { HTMLInputElement.prototype.showPicker = function () { (window as unknown as { shown: string }).shown = this.type } })
  await page.goto('#/heute')
  const box = (await page.getByRole('heading', { level: 1 }).boundingBox())!
  // Über die ganze Breite, vom ersten Buchstaben bis zum Pfeil
  for (const x of [box.x + 6, box.x + box.width - 6]) expect(await page.evaluate(([a, b]) => (document.elementFromPoint(a, b) as HTMLInputElement).type, [x, box.y + box.height / 2])).toBe('date')
  await page.mouse.click(box.x + 6, box.y + box.height / 2)
  expect(await page.evaluate(() => (window as unknown as { shown: string }).shown)).toBe('date')
  await page.getByLabel('Anderen Tag wählen').fill('2026-12-01')
  await expect.poll(() => new URL(page.url()).hash).toBe('#/heute?tag=2026-12-01')
})
