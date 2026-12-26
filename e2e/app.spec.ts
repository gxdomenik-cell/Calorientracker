import type { FileChooser, Page } from '@playwright/test'
import sharp from 'sharp'
import { barcodeSvg, entry, expect, test, USER } from './mock.ts'

const SHOTS = process.env.SHOTS
const NOW = new Date('2026-12-22T12:00:00Z') // 13 Uhr in Berlin
const per100 = (kcal: number, protein: number | null, carbs: number | null, fat: number | null) => ({ kcal, protein, carbs, fat, sugar: null, fiber: null, sat_fat: null, salt: null })
const jpeg = () => sharp({ create: { width: 2400, height: 1800, channels: 3, background: '#c96' } })
  .withExif({ IFD0: { Make: 'GeheimesHandy' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '52/1 31/1 0/1' } }).jpeg().toBuffer()
const photo = async () => ({ name: 'essen.jpg', mimeType: 'image/jpeg', buffer: await jpeg() })

const bowl = {
  kind: 'food', is_food: true, meal_name: 'Lachs-Bowl', icon: 'fish', hidden_fat_question: 'Wurde beim Braten Öl verwendet?',
  items: [
    { name: 'Reis', food_name: 'Reis poliert, gekocht', grams: 200, grams_min: 150, grams_max: 250, confidence: 'hoch', unit: 'g', source: 'bls', source_ref: 'C352111', per100: per100(128, 2.7, 28, 0.2) },
    { name: 'Lachs', food_name: 'Lachs, roh', grams: 150, grams_min: 120, grams_max: 180, confidence: 'mittel', unit: 'g', source: 'bls', source_ref: 'T410111', per100: per100(180, 20, 0, 11) },
    { name: 'Spezialsoße', food_name: null, grams: 30, grams_min: 20, grams_max: 40, confidence: 'niedrig', unit: 'g', source: 'ai_estimate', source_ref: null, per100: per100(200, 1, 20, 12) },
  ],
}

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(NOW) })

test.describe('Anmeldung', () => {
  test.use({ login: false })
  test('falsches Passwort, dann richtig, danach bleibt man angemeldet', async ({ page }) => {
    await page.goto('')
    if (SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/login.png` }) }
    await expect(page.getByLabel('Passwort', { exact: true })).toHaveAttribute('autocomplete', 'current-password')
    await page.getByLabel('E-Mail').fill('test@example.com')
    await page.getByLabel('Passwort', { exact: true }).fill('falsches-passwort')
    await page.getByRole('button', { name: 'Anmelden' }).click()
    await expect(page.getByRole('alert')).toHaveText('E-Mail oder Passwort stimmt nicht.')
    await page.getByLabel('Passwort', { exact: true }).fill('richtiges-passwort')
    await page.getByRole('button', { name: 'Anmelden' }).click()
    await expect(page.getByRole('heading', { name: 'Heute' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Heute' })).toBeVisible()
  })

  test('neues Konto mit Einladungscode', async ({ page, server }) => {
    let tries = 0
    server.functions['kz-register'] = () => (++tries === 1 ? { status: 403, body: { error: 'wrong_code', message: 'Der Einladungscode stimmt nicht.' } } : { body: { ok: true } })
    await page.goto('')
    await page.getByRole('button', { name: 'Neues Konto' }).click()
    await page.getByLabel('Name').fill('Mia')
    await page.getByLabel('E-Mail').fill('mia@example.com')
    await page.getByLabel(/^Passwort(?! wiederholen)/).fill('ein-gutes-passwort')
    await page.getByLabel('Passwort wiederholen').fill('ein-anderes-passwort')
    await page.getByLabel('Einladungscode').fill('code-fuer-tests')
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/registrieren.png`, fullPage: true })
    await page.getByRole('button', { name: 'Konto anlegen' }).click()
    await expect(page.getByRole('alert')).toHaveText('Die beiden Passwörter sind verschieden.')
    expect(server.calls).toHaveLength(0)
    await page.getByLabel('Passwort wiederholen').fill('ein-gutes-passwort')
    await page.getByRole('button', { name: 'Konto anlegen' }).click()
    await expect(page.getByRole('alert')).toHaveText('Der Einladungscode stimmt nicht.')
    await page.getByRole('button', { name: 'Konto anlegen' }).click()
    await expect(page.getByRole('heading', { name: 'Heute' })).toBeVisible()
    expect(server.calls[1].body).toEqual({ name: 'Mia', email: 'mia@example.com', password: 'ein-gutes-passwort', invite_code: 'code-fuer-tests' })
    expect(server.calls[1].headers.authorization).toBeUndefined()
  })
})

test('Fremde Konten kommen nicht hinein', async ({ page, server }) => {
  server.tables.kz_members = []
  await page.goto('')
  await expect(page.getByRole('heading', { name: 'Nicht freigeschaltet' })).toBeVisible()
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await expect(page.getByRole('button', { name: 'Anmelden' })).toBeVisible()
})

test('Beim ersten Start werden die Lebensmittel geladen', async ({ page, server }) => {
  const foods = server.tables.kz_foods
  server.tables.kz_foods = []
  server.functions['kz-import-foods'] = () => { server.tables.kz_foods = foods; return { body: { status: 'geladen', rows: 7140 } } }
  await page.goto('')
  await expect.poll(() => server.calls.map((c) => c.name)).toEqual(['kz-import-foods'])
  expect(server.calls[0].headers.authorization).toMatch(/^Bearer ey/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Heute' })).toBeVisible()
  expect(server.calls).toHaveLength(1)
})

test('Suchen, Menge ändern, speichern, bearbeiten und löschen', async ({ page, server }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Frühstück hinzufügen' }).click()
  await expect(page.locator('.meal-tabs [aria-pressed=true]')).toHaveText('Frühstück')
  await expect(page.getByText('Hier steht bald, was du gern isst.')).toBeVisible()
  await page.getByLabel('Lebensmittel suchen').fill('Haferflocken')
  await page.getByRole('button', { name: /Hafer Flocken/ }).click()
  await expect(page.getByRole('button', { name: /^Frühstück, Heute um 13:00/ })).toBeVisible()
  const amount = page.getByRole('textbox', { name: 'Menge Hafer Flocken' })
  await amount.fill('60')
  await expect(page.locator('.item-open')).toContainText('209 kcal')
  await expect(page.locator('.sum')).toContainText('8 gEiweiß')
  await page.getByRole('button', { name: 'Hafer Flocken: mehr' }).click()
  await expect(amount).toHaveValue('70')
  await page.getByRole('button', { name: 'Hafer Flocken: weniger' }).click()
  await amount.fill('')
  await expect(page.getByRole('button', { name: 'Ins Tagebuch' })).toBeDisabled()
  await amount.fill('60')
  await page.getByRole('button', { name: 'Hafer Flocken, Einzelheiten' }).click()
  await expect(page.locator('.sheet')).toContainText('Eiweiß7,9 g')
  await expect(page.locator('.sheet')).toContainText('Zuckerk. A.')
  await page.getByRole('button', { name: 'Doppelt' }).click()
  await expect(page.locator('.sheet')).toContainText('418 kcal')
  await page.getByRole('button', { name: 'Ganz' }).click()
  await page.getByRole('button', { name: 'Schließen' }).click()
  expect(server.tables.kz_entries).toHaveLength(0)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/editor.png` })
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.locator('.meal h2')).toHaveText('Frühstück')
  await expect(page.locator('.hero-number')).toHaveText('2.291kcal übrig')
  expect(server.tables.kz_entries[0]).toMatchObject({ user_id: USER, day: '2026-12-22', meal: 'fruehstueck', amount: 60, kcal_100: 348, source: 'bls', source_ref: 'C133000', eaten_at: '2026-12-22T12:00:00.000Z', icon: 'bowl' })

  // Bearbeiten: Uhrzeit und zweite Zutat
  await page.locator('.food-row').click()
  await page.getByRole('button', { name: /^Frühstück, Heute/ }).click()
  await page.getByLabel('Uhrzeit').fill('08:10')
  await page.getByRole('button', { name: 'Fertig' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Porridge')
  await page.getByRole('button', { name: 'Zutat hinzufügen' }).click()
  await page.getByLabel('Lebensmittel suchen').fill('Raps')
  await page.getByRole('button', { name: /Rapsöl/ }).click()
  await page.getByRole('textbox', { name: 'Menge Rapsöl/Rüböl' }).fill('5')
  await page.getByRole('button', { name: 'Als Liebling merken' }).click()
  await expect(page.getByText('Bei Lieblinge gespeichert')).toBeVisible()
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.food-row')).toHaveCount(1)
  await expect(page.locator('.food-row')).toContainText('Porridge254 kcal')
  expect(new Set(server.tables.kz_entries.map((e) => e.group_id)).size).toBe(1)
  expect(server.tables.kz_entries[0].eaten_at).toBe('2026-12-22T07:10:00.000Z')

  // Favorit eintragen, danach löschen
  await page.getByRole('button', { name: 'Essen hinzufügen', exact: true }).click()
  await page.getByRole('link', { name: 'Suchen' }).click()
  await expect(page.locator('.meal-tabs [aria-pressed=true]')).toHaveText('Mittagessen')
  await page.getByRole('button', { name: 'Lieblinge' }).click()
  await page.getByRole('button', { name: /^Porridge.*kcal/ }).click()
  await expect(page.getByRole('button', { name: /^Mittagessen, Heute/ })).toBeVisible()
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.locator('.food-row')).toHaveCount(2)
  await page.goto('#/suche')
  await page.getByRole('button', { name: 'Lieblinge' }).click()
  await page.getByRole('button', { name: 'Bearbeiten' }).click()
  await page.getByRole('button', { name: 'Porridge löschen' }).click()
  await page.getByRole('button', { name: 'Löschen', exact: true }).click()
  await expect.poll(() => server.tables.kz_favorites.length).toBe(0)

  await page.goto('#/heute')
  await page.locator('.food-row').first().click()
  await page.getByRole('button', { name: 'Löschen', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen', exact: true }).click()
  await expect(page.locator('.food-row')).toHaveCount(1)
  expect(server.tables.kz_entries).toHaveLength(2)
})

const gallery = (page: Page) => page.getByRole('button', { name: 'Aus der Galerie' })
async function pick(page: Page, file: Parameters<FileChooser['setFiles']>[0]) {
  const chooser = page.waitForEvent('filechooser')
  await gallery(page).click()
  await (await chooser).setFiles(file)
}
const NOTHING = { kind: 'none', is_food: false, meal_name: '', icon: 'other', items: [], hidden_fat_question: null }

test('Foto: drei Zutaten werden geprüft und als ein Eintrag gespeichert', async ({ page, server }) => {
  server.functions['kz-scan'] = () => ({ body: bowl })
  await page.goto('')
  await page.getByRole('button', { name: 'Essen hinzufügen', exact: true }).click()
  await expect(page.getByText('Fotos gehen zur Auswertung an Groq')).toBeVisible()
  await page.getByRole('button', { name: 'Okay' }).click()
  await pick(page, await photo())
  await expect(page.getByRole('button', { name: 'Ins Tagebuch' })).toBeVisible()

  // Das gesendete Bild ist verkleinert und enthält keine Aufnahmedaten mehr
  const sent = server.calls[0].body as { mode: string; image: string; hint: string }
  expect(sent).toMatchObject({ mode: 'meal', hint: '' })
  const bytes = Buffer.from(sent.image, 'base64')
  const meta = await sharp(bytes).metadata()
  expect([meta.format, meta.width, meta.height, meta.exif]).toEqual(['jpeg', 1440, 1080, undefined])
  expect(bytes.includes('GeheimesHandy')).toBe(false)

  // Reis 256, Lachs 270, Soße 60: Lachs hat die meisten Kalorien
  await expect(page.locator('.item', { hasText: 'Menge prüfen' })).toHaveCount(1)
  await expect(page.locator('.item', { hasText: 'Menge prüfen' })).toContainText('Lachs, roh')
  await expect(page.locator('.item').last()).toContainText('KI-Schätzung')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/pruefen.png` })
  await page.getByRole('button', { name: '1 TL' }).click()
  await expect(page.locator('.item')).toHaveCount(4)
  await page.getByRole('button', { name: '1 EL' }).click()
  await expect(page.locator('.item')).toHaveCount(4)
  await page.getByRole('button', { name: 'Nein', exact: true }).click()
  await expect(page.locator('.item')).toHaveCount(3)
  expect(server.tables.kz_entries).toHaveLength(0)
  await expect(page.locator('.sum')).toContainText('586kcal')
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.locator('.food-row')).toHaveCount(1)
  await expect(page.locator('.food-row')).toContainText('Lachs-Bowl586 kcal')
  expect(server.tables.kz_entries).toHaveLength(3)
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain('/9j/')
  // Der Hinweis zu Fotos kommt nur einmal
  await page.goto('#/scan')
  await expect(gallery(page)).toBeVisible()
  await expect(page.getByText('Fotos gehen zur Auswertung an Groq')).toHaveCount(0)
})

test('Foto einer Dose: Sorte wählen, sonst mit Hinweis neu auswerten', async ({ page, server }) => {
  const kind = (barcode: string, name: string, kcal: number) => ({ barcode, name, brand: 'Monster', base_unit: 'ml', serving: null, size: 500, image: null, prepared: false, ...per100(kcal, 0, kcal / 4, 0) })
  const kinds = [kind('5060639123582', 'Monster Pipeline Punch', 37), kind('5056784902301', 'Monster Rio Punch', 30), kind('5060337500401', 'Monster Ultra White', 2)]
  const can = (first: number, sure: boolean) => ({
    ...bowl, meal_name: 'Monster Punch', icon: 'drink', hidden_fat_question: null,
    items: [{ name: 'Energy Drink', food_name: kinds[first].name, grams: 500, grams_min: 500, grams_max: 500, confidence: 'high', unit: 'ml', source: 'product', source_ref: kinds[first].barcode, per100: per100(kinds[first].kcal!, 0, 9, 0), sure, products: [kinds[first], ...kinds.filter((_, i) => i !== first)] }],
  })
  server.functions['kz-scan'] = (b) => ({ body: b.hint ? can(2, true) : can(0, false) })
  await page.goto('#/scan')
  await pick(page, await photo())
  await expect(page.getByRole('heading', { name: 'Welche Sorte ist es?' })).toBeVisible()
  await expect(page.locator('.item-open')).toContainText('185 kcal')
  await expect(page.locator('.number-input').first()).toContainText('ml')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/sorte.png` })
  await page.getByRole('button', { name: /^Monster Rio Punch/ }).click()
  await expect(page.locator('.item-open')).toContainText('150 kcal')
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Monster Rio Punch')
  await expect(page.getByRole('heading', { name: 'Welche Sorte ist es?' })).toHaveCount(0)

  // Dasselbe Foto noch einmal, ohne es neu aufnehmen zu müssen
  await page.getByRole('button', { name: 'Stimmt nicht?' }).click()
  await page.getByLabel('Hinweis zum Foto').fill('Monster Ultra White')
  await page.getByRole('button', { name: 'Foto neu auswerten' }).click()
  await expect(page.locator('.item-open')).toContainText('Monster Ultra White')
  expect(server.calls[1].body).toMatchObject({ mode: 'meal', hint: 'Monster Ultra White' })
  expect(server.calls[1].body.image).toBe(server.calls[0].body.image)
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.locator('.food-row')).toContainText('Monster Ultra White10 kcal')
  expect(server.tables.kz_entries[0]).toMatchObject({ unit: 'ml', amount: 500, source: 'product', source_ref: '5060337500401' })
  expect(server.tables.kz_products[0]).toMatchObject({ barcode: '5060337500401', serving: 500, image_url: null })
})

test('Foto: bei vollem Minutenlimit wartet die App und versucht es selbst', async ({ page, server }) => {
  let n = 0
  server.functions['kz-scan'] = () => (++n < 3 ? { status: 429, body: { error: 'busy', message: 'Gerade viel los', retry_after: 2 } } : { body: { ...bowl, hidden_fat_question: null } })
  await page.goto('#/scan')
  await pick(page, await photo())
  await expect(page.getByText('Viel los, weiter in 2 s')).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/warten.png` })
  await expect(page.getByRole('button', { name: 'Ins Tagebuch' })).toBeVisible({ timeout: 10_000 })
  expect(n).toBe(3)
})

test('Foto: Fehler und Fotos ohne Essen werden erklärt', async ({ page, server }) => {
  server.functions['kz-scan'] = () => ({ status: 503, body: { error: 'missing_secret', message: 'In Supabase fehlt noch der Eintrag GROQ_API_KEY.', secret: 'GROQ_API_KEY' } })
  await page.goto('#/scan')
  await pick(page, await photo())
  await expect(page.getByRole('alert')).toContainText('GROQ_API_KEY')
  server.functions['kz-scan'] = () => ({ body: NOTHING })
  await page.getByRole('button', { name: 'Noch einmal' }).click()
  await pick(page, await photo())
  await expect(page.getByRole('alert')).toContainText('kein Essen erkannt')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/kein-essen.png` })
  await expect(page.getByRole('link', { name: 'Suchen' })).toBeVisible()
})

test('Foto einer Nährwerttabelle führt gleich zum Formular', async ({ page, server }) => {
  server.functions['kz-scan'] = () => ({ body: { ...NOTHING, kind: 'label', label: { is_label: true, name: 'Müsliriegel', brand: null, base_unit: 'g', ...per100(410, 8, 60, 15) } } })
  await page.goto('#/scan')
  await pick(page, await photo())
  await expect(page.getByLabel('Name')).toHaveValue('Müsliriegel')
  await page.getByRole('button', { name: 'Übernehmen' }).click()
  await expect(page.locator('.item-open')).toContainText('410 kcal')
})

test('Strichcode: bekanntes Produkt wird übernommen und gemerkt', async ({ page, server }) => {
  const image = 'https://images.openfoodfacts.org/images/products/400/front_de.3.200.jpg'
  const green = await sharp({ create: { width: 90, height: 160, channels: 3, background: '#292' } }).jpeg().toBuffer()
  await page.route('https://images.openfoodfacts.org/**', (route) => route.fulfill({ contentType: 'image/jpeg', body: green }))
  server.functions['kz-barcode'] = (b) => ({ body: { found: true, product: { barcode: b.barcode, name: 'Haferdrink', brand: 'Muster', base_unit: 'ml', serving: 200, size: 1000, image, prepared: false, ...per100(46, 1, 6.7, 1.5) } } })
  await page.goto('#/suche')
  const input = page.getByLabel('Lebensmittel suchen')
  await input.fill('4006381333932')
  await expect(page.getByRole('button', { name: 'Barcode suchen' })).toHaveCount(0)
  await input.fill('4006381333931')
  await page.getByRole('button', { name: 'Barcode suchen' }).click()
  await expect(page.getByRole('textbox', { name: 'Menge Haferdrink (Muster)' })).toHaveValue('200')
  await expect(page.locator('.item-open')).toContainText('92 kcal')
  expect(server.tables.kz_products).toHaveLength(0)
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.locator('.food-row')).toContainText('92 kcal')
  await expect(page.locator('.food-row img')).toHaveAttribute('src', image)
  expect(server.tables.kz_products[0]).toMatchObject({ barcode: '4006381333931', source: 'off', user_id: USER, image_url: image })
  expect(server.tables.kz_entries[0]).toMatchObject({ unit: 'ml', source: 'product', sugar_100: null })

  // Beim zweiten Mal kommt es aus dem eigenen Bestand
  await page.goto('#/suche')
  await input.fill('4006381333931')
  await page.getByRole('button', { name: 'Barcode suchen' }).click()
  await expect(page.locator('.item')).toContainText('Haferdrink')
  expect(server.calls).toHaveLength(1)
})

test('Strichcode im Galeriefoto: unbekanntes Produkt über die Nährwerttabelle anlegen', async ({ page, server }) => {
  server.functions['kz-barcode'] = () => ({ body: { found: false } })
  server.functions['kz-scan'] = () => ({ body: { is_label: true, name: 'Knusperkekse', brand: null, base_unit: 'g', ...per100(480, null, 62, 22) } })
  await page.goto('#/scan')
  await pick(page, { name: 'code.jpg', mimeType: 'image/jpeg', buffer: await sharp(barcodeSvg('4006381333931')).flatten().jpeg().toBuffer() })
  await expect(page.getByRole('heading', { name: 'Neues Produkt' })).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/unbekannt.png` })
  await page.getByRole('button', { name: 'Tabelle fotografieren' }).click()
  await pick(page, await photo())
  await expect(page.getByLabel('Name')).toHaveValue('Knusperkekse')
  expect(server.calls.map((c) => c.body.mode ?? c.body.barcode)).toEqual(['4006381333931', 'label'])
  await expect(page.getByRole('textbox', { name: 'Eiweiß' })).toHaveValue('')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/etikett.png`, fullPage: true })
  await page.getByRole('textbox', { name: 'Kalorien' }).fill('481,5')
  await page.getByRole('button', { name: 'Übernehmen' }).click()
  await expect(page.locator('.sum')).toContainText('k. A.Eiweiß')
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.locator('.food-row')).toContainText('482 kcal')
  expect(server.tables.kz_products[0]).toMatchObject({ barcode: '4006381333931', source: 'label', kcal: 481.5, protein: null })
  await expect(page.locator('.macros li').first()).toContainText('k. A.')
})

test('Marken erscheinen schon beim Tippen', async ({ page, server }) => {
  const bar = (n: number, name: string) => ({ barcode: `762220225712${n}`, name, brand: 'Milka', base_unit: 'g', serving: 15, size: 90, image: null, ...per100(539, 6.5, 57, 31) })
  server.brands = (q) => (/^milka/i.test(q) ? Array.from({ length: 10 }, (_, n) => bar(n, n ? `Sorte ${n}` : 'Alpenmilch')) : [])
  server.functions['kz-barcode'] = () => ({ body: { products: [{ ...bar(0, 'Alpenmilch'), prepared: false }] } })
  await page.goto('#/suche')
  await page.getByLabel('Lebensmittel suchen').fill('Milka')
  await expect(page.getByRole('heading', { name: 'Marken' })).toBeVisible()
  await expect(page.locator('.food-row')).toHaveCount(6)
  await page.getByRole('button', { name: '4 weitere' }).click()
  await expect(page.locator('.food-row')).toHaveCount(10)
  // Die Suche im Netz bringt hier nichts Neues
  await page.getByRole('button', { name: 'Weitere Marken suchen' }).click()
  await expect(page.getByRole('alert')).toHaveText('Mehr Marken gibt es dazu nicht.')
  await page.getByRole('button', { name: /Alpenmilch/ }).click()
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.locator('.food-row')).toContainText('Alpenmilch')
  expect(server.tables.kz_entries[0]).toMatchObject({ source: 'product', source_ref: '7622202257120', kcal_100: 539 })
  expect(server.tables.kz_products[0]).toMatchObject({ barcode: '7622202257120', brand: 'Milka', source: 'off' })
})

test('Eigenes Lebensmittel eintragen und Marken suchen', async ({ page, server }) => {
  server.functions['kz-barcode'] = (b) => ({ body: { products: b.search === 'Omas Kuchen' ? [] : [{ barcode: '4006381333931', name: 'Skyr Natur', brand: 'Muster', base_unit: 'g', serving: null, size: 450, image: null, prepared: false, ...per100(63, 11, 4, 0.2) }] } })
  await page.goto('#/suche')
  const input = page.getByLabel('Lebensmittel suchen')
  await input.fill('Omas Kuchen')
  await expect(page.getByText('Nichts gefunden.')).toBeVisible()
  await page.getByRole('button', { name: 'Marken suchen' }).click()
  await expect(page.getByRole('alert')).toHaveText('Keine Marke gefunden.')
  await input.fill('Skyr')
  await page.getByRole('button', { name: 'Marken suchen' }).click()
  await expect(page.getByRole('button', { name: /Skyr Natur/ })).toContainText('63 kcal')
  await input.fill('Omas Kuchen')
  await page.getByRole('button', { name: 'Selbst eintragen' }).click()
  await page.getByRole('button', { name: 'Übernehmen' }).click()
  await expect(page.getByRole('alert')).toHaveText('Bitte trage die Kalorien ein.')
  await page.getByRole('textbox', { name: 'Kalorien' }).fill('350')
  await page.getByRole('button', { name: 'Übernehmen' }).click()
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.locator('.food-row')).toContainText('Omas Kuchen')
  expect(server.tables.kz_entries[0]).toMatchObject({ source: 'manual', protein: null })
})

test.describe('Startfragen', () => {
  test.beforeEach(({ server }) => {
    server.tables.kz_settings = [{ user_id: USER, display_name: 'Mia', goal_kcal: null, goal_protein: null, goal_carbs: null, goal_fat: null,
      goal_type: null, sex: null, birth_year: null, height_cm: null, weight_kg: null, target_kg: null, activity: null, pace: null }]
  })

  test('Abnehmen: Fragen führen zu einem berechneten Ziel', async ({ page, server }) => {
    await page.goto('')
    await expect(page.getByRole('heading', { name: 'Was ist dein Ziel?' })).toBeVisible()
    await expect(page.locator('.dock')).toHaveCount(0)
    await page.getByRole('button', { name: 'Abnehmen' }).click()
    await page.getByRole('button', { name: 'Frau' }).click()
    // Zu jung: Es wird nicht heimlich mit einer anderen Zahl gerechnet
    await page.getByRole('textbox', { name: 'Alter' }).fill('15')
    await page.getByRole('button', { name: 'Weiter' }).click()
    await expect(page.getByRole('alert')).toHaveText('Bitte gib 16 bis 99 Jahre ein.')
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/alter.png` })
    await expect(page.getByRole('textbox', { name: 'Alter' })).toHaveValue('30')
    await page.getByRole('textbox', { name: 'Alter' }).fill('16')
    await expect(page.getByRole('alert')).toHaveCount(0)
    await page.getByRole('textbox', { name: 'Alter' }).fill('30')
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.getByRole('textbox', { name: 'Größe' }).fill('168')
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.getByRole('textbox', { name: 'Gewicht' }).fill('74')
    // Das Maßband steht auf der getippten Zahl und lässt sich verschieben
    const band = page.getByRole('slider', { name: 'Gewicht wischen' })
    await expect.poll(() => band.evaluate((el) => el.scrollLeft)).toBe(((74 - 35) / 0.5) * 11)
    await band.evaluate((el) => { el.scrollLeft += 22 })
    await expect(page.getByRole('textbox', { name: 'Gewicht' })).toHaveValue('75')
    await page.getByRole('textbox', { name: 'Gewicht' }).fill('74')
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.getByRole('button', { name: /^Etwas/ }).click()
    await expect(page.getByRole('textbox', { name: 'Wunschgewicht' })).toHaveValue('69')
    await page.getByRole('textbox', { name: 'Wunschgewicht' }).fill('68')
    await page.getByRole('button', { name: 'Weiter' }).click()
    // Grundumsatz 1479, Bedarf 2034, minus 550 am Tag
    await expect(page.locator('.outlook')).toContainText('1.480 kcal am Tag')
    await expect(page.locator('.path')).toContainText('68 kg, 16. März')
    await page.getByRole('button', { name: /^Gemütlich/ }).click()
    await expect(page.locator('.outlook')).toContainText('1.760 kcal am Tag')
    await expect(page.locator('.agree')).toHaveCount(0)
    // Zügig ist ein Kilo pro Woche. Ist das nicht gesund, muss man es bestätigen.
    await expect(page.getByRole('button', { name: /^Zügig/ })).toContainText('1 kg pro Woche')
    await page.getByRole('button', { name: /^Zügig/ }).click()
    await expect(page.locator('.outlook')).toContainText('930 kcal am Tag')
    await expect(page.locator('.path')).toContainText('68 kg, 2. Feb.')
    await expect(page.locator('.limit')).toHaveCount(0)
    const agree = page.getByRole('checkbox', { name: /Das ist nicht gesund/ })
    await page.getByRole('button', { name: 'Weiter' }).click()
    await expect(page.getByRole('alert')).toHaveText('Bitte bestätige das zuerst.')
    await agree.check()
    await expect(page.getByRole('alert')).toHaveCount(0)
    if (SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: `${SHOTS}/zuegig.png` }) }
    await page.getByRole('button', { name: 'Weiter' }).click()
    await expect(page.getByRole('textbox', { name: 'Kalorien' })).toHaveValue('930')
    await page.getByRole('button', { name: 'Zurück' }).click()
    await expect(agree).toBeChecked()
    await page.getByRole('button', { name: /^Ausgewogen/ }).click()
    await expect(agree).toHaveCount(0)
    // Die Bestätigung gilt nur für die Angaben, zu denen sie gegeben wurde
    await page.getByRole('button', { name: /^Zügig/ }).click()
    await expect(agree).not.toBeChecked()
    await page.getByRole('button', { name: /^Ausgewogen/ }).click()
    await page.getByRole('button', { name: 'Weiter' }).click()
    await expect(page.getByRole('textbox', { name: 'Kalorien' })).toHaveValue('1480')
    await page.getByText('So ist das gerechnet').click()
    await expect(page.locator('.how')).toContainText('2.034 kcal')
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/ergebnis.png`, fullPage: true })
    await page.getByRole('button', { name: 'Übernehmen' }).click()
    await expect(page.locator('.hero-number')).toHaveText('1.480kcal übrig')
    expect(server.tables.kz_settings[0]).toMatchObject({ display_name: 'Mia', goal_type: 'lose', sex: 'female', birth_year: 1996, height_cm: 168, weight_kg: 74, target_kg: 68,
      activity: 'light', pace: 0.5, goal_kcal: 1480, goal_protein: 130, goal_carbs: 130, goal_fat: 49 })
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Heute' })).toBeVisible()
  })

  test('Mit 17 Jahren macht jedes Tempo einen Unterschied', async ({ page, server }) => {
    Object.assign(server.tables.kz_settings[0], { goal_type: 'lose', sex: 'male', birth_year: 2009, height_cm: 180, weight_kg: 110, target_kg: 80, activity: 'light', pace: 0.5 })
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('')
    await page.goto('#/start')
    await page.getByRole('button', { name: /^Abnehmen/ }).click()
    await page.getByRole('button', { name: 'Mann', exact: true }).click()
    for (const q of ['Wie alt', 'Wie groß', 'Was wiegst']) { await expect(page.getByRole('heading', { name: q })).toBeVisible(); await page.getByRole('button', { name: 'Weiter' }).click() }
    await page.getByRole('button', { name: /^Etwas/ }).click()
    await page.getByRole('button', { name: 'Weiter' }).click()
    for (const [name, kcal, agree] of [['Gemütlich', '2.670', 0], ['Ausgewogen', '2.400', 1], ['Zügig', '1.850', 1]] as const) {
      await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
      await expect(page.locator('.outlook')).toContainText(`${kcal} kcal am Tag`)
      await expect(page.locator('.agree')).toHaveCount(agree)
      await expect(page.locator('.limit')).toHaveCount(0)
    }
    await expect(page.locator('.path')).toContainText('80 kg, 20. Juli')
    // Auf einem kleinen Handy verdeckt nichts den Haken
    await page.getByRole('checkbox').click()
    if (SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: `${SHOTS}/siebzehn.png` }) }
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.getByRole('button', { name: 'Übernehmen' }).click()
    await expect(page.locator('.hero-number')).toContainText('1.850')
    expect(server.tables.kz_settings[0]).toMatchObject({ pace: 1, goal_kcal: 1850 })
  })

  test('Bulking: eigenes Ziel mit 2 bis 3 Kilo im Monat', async ({ page, server }) => {
    await page.goto('')
    await expect(page.locator('.choice')).toHaveCount(4)
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/ziele-wahl.png` })
    await page.getByRole('button', { name: /^Bulking/ }).click()
    await page.getByRole('button', { name: 'Mann', exact: true }).click()
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.getByRole('textbox', { name: 'Größe' }).fill('180')
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.getByRole('textbox', { name: 'Gewicht' }).fill('75')
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.getByRole('button', { name: /^Viel/ }).click()
    await expect(page.getByRole('textbox', { name: 'Wunschgewicht' })).toHaveValue('81')
    await page.getByRole('button', { name: 'Weiter' }).click()
    // Grundumsatz 1730, Bedarf 2682
    await expect(page.locator('.paces')).toContainText('2 kg pro Monat')
    await expect(page.locator('.paces')).toContainText('2,5 kg pro Monat')
    await expect(page.locator('.outlook')).toContainText('3.310 kcal am Tag')
    await page.getByRole('button', { name: /^Zügig.*3 kg pro Monat/ }).click()
    await expect(page.locator('.outlook')).toContainText('3.440 kcal am Tag')
    if (SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: `${SHOTS}/bulking.png` }) }
    await page.getByRole('button', { name: 'Weiter' }).click()
    await page.getByRole('button', { name: 'Übernehmen' }).click()
    await expect(page.locator('.hero-number')).toHaveText('3.440kcal übrig')
    expect(server.tables.kz_settings[0]).toMatchObject({ goal_type: 'bulk', target_kg: 81, pace: 0.69, goal_kcal: 3440 })
    await page.goto('#/profil')
    await expect(page.getByRole('link', { name: /Bulking/ })).toBeVisible()
    // Wer später zum Zunehmen wechselt, bekommt dessen Tempo
    await page.goto('#/start')
    await page.getByRole('button', { name: /^Zunehmen/ }).click()
    await page.getByRole('button', { name: 'Mann', exact: true }).click()
    for (let i = 0; i < 3; i++) { await page.getByRole('button', { name: 'Weiter' }).click(); await page.waitForTimeout(50) }
    await page.getByRole('button', { name: /^Viel/ }).click()
    await page.getByRole('button', { name: 'Weiter' }).click()
    await expect(page.locator('.paces')).toContainText('400 g pro Woche')
    await expect(page.locator('.paces [aria-pressed=true]')).toContainText('250 g pro Woche')
  })

  test('Zunehmen, Halten, Untergewicht und Später', async ({ page, server }) => {
    await page.goto('')
    await page.getByRole('button', { name: 'Später' }).click()
    await expect(page.getByRole('link', { name: 'Ziel berechnen' })).toBeVisible()
    await page.reload()
    await page.getByRole('link', { name: 'Ziel berechnen' }).click()
    const answer = async (goal: string, kg: string) => {
      await page.getByRole('button', { name: goal }).click()
      await page.getByRole('button', { name: 'Mann', exact: true }).click()
      await page.getByRole('button', { name: 'Weiter' }).click()
      await page.getByRole('textbox', { name: 'Größe' }).fill('180')
      await page.getByRole('button', { name: 'Weiter' }).click()
      await page.getByRole('textbox', { name: 'Gewicht' }).fill(kg)
      await page.getByRole('button', { name: 'Weiter' }).click()
    }
    // Untergewicht: Abnehmen wird nicht berechnet
    await answer('Abnehmen', '55')
    await expect(page.getByRole('heading', { name: /nicht gut für dich/ })).toBeVisible()
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/untergewicht.png` })
    await page.getByRole('button', { name: 'Zunehmen' }).click()
    await page.getByRole('button', { name: /^Viel/ }).click()
    await expect(page.getByRole('textbox', { name: 'Wunschgewicht' })).toHaveValue('58')
    await page.getByRole('button', { name: 'Weiter' }).click()
    // Grundumsatz 1530, Bedarf 2372, plus 275 am Tag
    await expect(page.locator('.outlook')).toContainText('2.650 kcal am Tag')
    await page.getByRole('button', { name: 'Weiter' }).click()
    // Eigene Zahl: Die Nährstoffe ziehen mit
    await page.getByRole('textbox', { name: 'Kalorien' }).fill('3000')
    await expect(page.getByRole('textbox', { name: 'Fett' })).toHaveValue('100')
    await page.getByRole('button', { name: 'Übernehmen' }).click()
    await expect.poll(() => server.tables.kz_settings[0].goal_kcal).toBe(3000)
    expect(server.tables.kz_settings[0]).toMatchObject({ goal_type: 'gain', target_kg: 58, pace: 0.25 })
    // Erst nach dem Speichern wechselt die App selbst zur Startseite
    await expect(page.locator('.hero-number')).toHaveText('3.000kcal übrig')

    await page.goto('#/start')
    await answer('Gewicht halten', '78')
    await page.getByRole('button', { name: /^Kaum/ }).click()
    await expect(page.getByRole('heading', { name: 'Dein Tagesziel' })).toBeVisible()
    await page.getByRole('button', { name: 'Übernehmen' }).click()
    await expect.poll(() => server.tables.kz_settings[0].goal_type).toBe('maintain')
    expect(server.tables.kz_settings[0]).toMatchObject({ target_kg: null, pace: null, goal_kcal: 2110 })
  })
})

test('Ziele, Name, Verlauf und Tabelle', async ({ page, server }) => {
  server.tables.kz_entries = Array.from({ length: 22 }, (_, i) => entry({ day: `2026-12-${String(i + 1).padStart(2, '0')}`, name: 'Essen', time: '12:00', kcal: 1500 + ((i * 397) % 1300), protein: 60 + i, carbs: 180, fat: 60 })) as never
  await page.goto('#/profil')
  await page.getByRole('link', { name: /Gewicht halten/ }).click()
  await expect(page.getByRole('button', { name: 'Speichern' })).toHaveCount(0)
  await page.getByRole('textbox', { name: 'Kalorien' }).fill('2.200')
  await page.getByRole('textbox', { name: 'Fett' }).fill('')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByText('2.200 kcal am Tag')).toBeVisible()
  expect(server.tables.kz_settings[0]).toMatchObject({ display_name: 'Domenik', goal_kcal: 2200, goal_fat: null, goal_type: 'maintain' })

  await page.getByRole('link', { name: 'Verlauf' }).click()
  await page.getByRole('button', { name: /22\. Dezember/ }).click()
  const calories = page.getByRole('region', { name: 'Kalorien', exact: true })
  await expect(calories.locator('.chart-value')).toContainText('kcal am Dienstag, 22. Dezember')
  await expect(calories.locator('.legend')).toContainText('81 gEiweiß')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/verlauf-woche.png` })
  await page.getByRole('button', { name: 'Monat' }).click()
  await expect(page.locator('.chart button')).toHaveCount(31)
  await expect(calories.locator('.chart-value')).toContainText('kcal im Schnitt')
  await expect(calories.locator('.legend')).toContainText('71 gEiweiß')
  await expect(page.locator('.fact').first()).toHaveText('22Tage in Folge')
  await expect(page.locator('.fact').last()).toHaveText(/^\d+ von 2\dTagen im Ziel$/)
  if (SHOTS) { await page.waitForTimeout(600); await page.screenshot({ path: `${SHOTS}/verlauf-monat.png` }) }
  await page.getByRole('button', { name: /15\. Dezember/ }).click()
  await page.getByRole('link', { name: 'Tag öffnen' }).click()
  await expect(page.locator('.week [aria-pressed=true]')).toHaveText('D15')
  // Hinzufügen gilt für den gewählten Tag
  await page.getByRole('button', { name: 'Essen hinzufügen', exact: true }).click()
  await expect(page).toHaveURL(/#\/scan\?tag=2026-12-15$/)

  await page.goto('#/profil')
  await page.getByLabel('Dein Name').fill('Sam')
  await page.getByLabel('Dein Name').press('Enter')
  await expect(page.getByText('Name gespeichert')).toBeVisible()
  expect(server.tables.kz_settings[0]).toMatchObject({ display_name: 'Sam', goal_kcal: 2200 })
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Meine Daten/ }).click()])
  expect(download.suggestedFilename()).toBe('panda-pax-2026-12-22.csv')
  await page.getByRole('button', { name: 'Quellen' }).click()
  await expect(page.getByText('DOI: 10.25826/Data20251217-134202-0')).toBeVisible()
  await expect(page.getByText('Open Database License (ODbL)')).toBeVisible()
})

test('Wasser und Gewicht eintragen, Serie sehen, Gegessenes wiederholen', async ({ page, server }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  server.tables.kz_entries = [
    entry({ day: '2026-12-20', name: 'Suppe', time: '12:00', kcal: 300 }), entry({ day: '2026-12-21', name: 'Suppe', time: '12:00', kcal: 300 }),
    entry({ day: '2026-12-21', name: 'Brot', time: '18:00', kcal: 250, protein: 8, carbs: 40, fat: 3 }),
  ] as never
  server.tables.kz_daily = [{ user_id: USER, day: '2026-12-15', water_ml: 500, weight_kg: 79.2 }]
  await page.goto('')
  await expect(page.getByRole('link', { name: '2 Tage in Folge' })).toBeVisible()

  const water = page.getByRole('region', { name: 'Wasser' })
  const more = water.getByRole('button', { name: 'Ein Glas Wasser dazu' })
  await expect(water).toContainText('0,0 l')
  await expect(water.getByRole('button', { name: 'Ein Glas weniger' })).toHaveCount(0)
  for (let i = 0; i < 3; i++) await more.click()
  await expect(water).toContainText('0,75 l')
  await expect.poll(() => server.tables.kz_daily.find((d) => d.day === '2026-12-22')?.water_ml).toBe(750)
  await water.getByRole('button', { name: 'Ein Glas weniger' }).click()
  await expect.poll(() => server.tables.kz_daily.find((d) => d.day === '2026-12-22')?.water_ml).toBe(500)

  // Gewicht: das Maßband steht auf dem letzten Wert, das Kalorienziel bleibt
  const weight = page.getByRole('region', { name: 'Gewicht' })
  await expect(weight).toContainText('79,2 kg')
  await weight.getByRole('button', { name: 'Gewicht eintragen' }).click()
  await expect.poll(() => page.locator('.sheet .ruler-band').evaluate((el) => Math.round(el.scrollLeft))).toBeGreaterThan(900)
  await page.locator('.sheet').getByRole('textbox', { name: 'Gewicht' }).fill('20')
  await expect(page.locator('.sheet').getByRole('button', { name: 'Speichern' })).toBeDisabled()
  await page.locator('.sheet').getByRole('textbox', { name: 'Gewicht' }).fill('78,4')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/gewicht.png` })
  await page.locator('.sheet').getByRole('button', { name: 'Speichern' }).click()
  await expect(weight).toContainText('78,4 kg')
  expect(server.tables.kz_daily.find((d) => d.day === '2026-12-22')).toMatchObject({ water_ml: 500, weight_kg: 78.4 })
  expect(server.tables.kz_settings[0]).toMatchObject({ weight_kg: 78.4, goal_kcal: 2500 })

  await page.getByRole('link', { name: 'Verlauf' }).click()
  const card = page.getByRole('region', { name: 'Gewicht' })
  await expect(card).toContainText('−0,8 kg seit 15. Dez.')
  await card.getByRole('img').click({ position: { x: 5, y: 40 } })
  await expect(card).toContainText('79,2kg am 15. Dez.')

  // Gestern Gegessenes mit einem Tipp noch einmal
  await page.goto('#/suche')
  await expect(page.locator('.food-list .food-row')).toHaveCount(2)
  await page.getByRole('button', { name: /^Brot.*kcal/ }).click()
  await expect(page.locator('.item-open')).toContainText('250 kcal')
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect(page.locator('.food-row')).toContainText('Brot250 kcal')
  await expect(page.locator('.food-row .dots')).toHaveText('Eiweiß 8 gKohlenhydrate 40 gFett 3 g')
  await expect(page.getByRole('link', { name: '3 Tage in Folge' })).toBeVisible()
})

test('Bekanntes mit einem Tipp eintragen und zurücknehmen', async ({ page, server, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const group = { group: '11111111-1111-4111-8111-111111111111', groupName: 'Müsli', meal: 'fruehstueck' } as const
  server.tables.kz_entries = [
    entry({ day: '2026-12-20', name: 'Suppe', time: '12:00', kcal: 300 }),
    entry({ day: '2026-12-21', name: 'Hafer', time: '08:00', kcal: 200, ...group }), entry({ day: '2026-12-21', name: 'Milch', time: '08:00', kcal: 90, ...group }),
  ] as never
  await page.goto('#/heute?tag=2026-12-21')
  await page.getByRole('button', { name: 'Abendessen hinzufügen' }).click()
  await expect(page.locator('.page-header')).toContainText('Gestern')
  const rows = page.locator('.food-list .food-row strong')
  await expect(rows).toHaveText(['Müsli', 'Suppe'])
  await expect(page.getByRole('button', { name: 'Fertig' })).toHaveCount(0)

  // Ein Tipp trägt alle Zutaten mit ihren Mengen ein, die Liste bleibt stehen
  await page.getByRole('button', { name: 'Müsli eintragen' }).click()
  await expect(page.locator('.toast')).toHaveText('Eingetragen: Abendessen')
  await expect(rows).toHaveText(['Müsli', 'Suppe'])
  expect(server.tables.kz_entries).toHaveLength(5)
  expect(server.tables.kz_entries.slice(3)).toMatchObject([{ day: '2026-12-21', meal: 'abend', group_name: 'Müsli', name: 'Hafer' }, { day: '2026-12-21', meal: 'abend', group_name: 'Müsli', name: 'Milch' }])
  // Ein zweiter Tipp nimmt nur das gerade Eingetragene zurück
  await page.getByRole('button', { name: 'Müsli wieder entfernen' }).click()
  await expect(page.getByRole('button', { name: 'Müsli eintragen' })).toBeVisible()
  expect(server.tables.kz_entries).toHaveLength(3)

  // Andere Mahlzeit wählen, der Haken gilt je Mahlzeit
  await page.getByRole('button', { name: 'Suppe eintragen' }).click()
  await expect(page.getByRole('button', { name: 'Suppe wieder entfernen' })).toBeVisible()
  await page.getByRole('button', { name: 'Snack' }).click()
  await expect(page.locator('.meal-tabs [aria-pressed=true]')).toHaveText('Snack')
  await expect(page.getByRole('button', { name: 'Suppe eintragen' })).toBeVisible()
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Suppe eintragen' }).click()
  await expect(page.locator('.toast')).toContainText('Du bist offline')
  await context.setOffline(false)
  expect(server.tables.kz_entries).toHaveLength(4)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/eintragen.png` })
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(page.locator('.week [aria-pressed=true]')).toHaveText('M21')
  await expect(page.locator('.meal h2')).toHaveText(['Frühstück', 'Abendessen'])

  // Die Kamera behält den Tag
  await page.getByRole('button', { name: 'Essen hinzufügen', exact: true }).click()
  await expect(page).toHaveURL(/#\/scan\?tag=2026-12-21$/)
})

test('Getränke aus dem Tagebuch füllen den Wasserzähler, egal wie sie eingetragen wurden', async ({ page, server }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const cola = { source: 'product', source_ref: '5449000000996', unit: 'ml', amount: 500, kcal: 210, kcal_100: 42 }
  server.tables.kz_entries = [entry({ name: 'Suppe', time: '00:01', kcal: 300 })] as never
  server.tables.kz_favorites = [{ id: 'f1', user_id: USER, name: 'Große Cola', items: [{ name: 'Coca-Cola', ...cola, per100: per100(42, 0, 10.6, 0), icon: 'drink', meal: 'snack' }] }] as never
  await page.goto('')
  const water = page.getByRole('region', { name: 'Wasser' })
  await expect(water).toContainText('0,0 l')
  await page.getByRole('button', { name: 'Große Cola eintragen' }).click()
  await expect(water).toContainText('0,5 l')
  // Selbst dazugetippt wurde nichts, also gibt es auch nichts abzuziehen
  await expect(water.getByRole('button', { name: 'Ein Glas weniger' })).toHaveCount(0)
  expect(server.tables.kz_daily).toHaveLength(0)
  await water.getByRole('button', { name: 'Ein Glas Wasser dazu' }).click()
  await expect(water).toContainText('0,75 l')
  await water.getByRole('button', { name: 'Ein Glas weniger' }).click()
  await expect(water).toContainText('0,5 l')
  // Wieder entfernt, wieder weg
  await page.getByRole('button', { name: 'Große Cola wieder entfernen' }).click()
  await expect(water).toContainText('0,0 l')
})

test('Wasser ohne Internet springt zurück und erklärt den Grund', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('')
  const water = page.getByRole('region', { name: 'Wasser' })
  const more = water.getByRole('button', { name: 'Ein Glas Wasser dazu' })
  await expect(more).toBeEnabled()
  await context.setOffline(true)
  await more.click()
  await expect(page.locator('.toast')).toContainText('Du bist offline')
  await expect(water).toContainText('0,0 l')
})

test('Offline: Tagebuch bleibt sichtbar, Speichern erklärt den Grund', async ({ page, server, context }) => {
  server.tables.kz_entries = [entry({ day: '2026-12-22', name: 'Suppe', time: '12:00', kcal: 300 })] as never
  await page.goto('#/heute')
  await expect(page.locator('.food-row')).toContainText('Suppe')
  await page.locator('.food-row').click()
  await expect(page.getByRole('heading', { name: 'Mahlzeit' })).toBeVisible()
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('alert')).toContainText('Du bist offline')
  await page.goto('#/heute')
  await expect(page.locator('.food-row')).toContainText('Suppe')
})

test('Abmelden löscht zwischengespeicherte Daten vom Gerät', async ({ page, server }) => {
  server.tables.kz_entries = [entry({ day: '2026-12-22', name: 'Suppe', time: '12:00', kcal: 300 })] as never
  await page.goto('')
  await expect(page.locator('.food-row')).toContainText('Suppe')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toContain('Suppe')
  await page.getByRole('link', { name: 'Profil' }).click()
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await expect(page.getByRole('button', { name: 'Anmelden' })).toBeVisible()
  // Nur welche Neuigkeiten schon gezeigt wurden, bleibt stehen
  expect(await page.evaluate(() => Object.keys(localStorage).sort())).toEqual(['panda-behoben', 'panda-neu'])
})
