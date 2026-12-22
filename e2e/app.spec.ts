import sharp from 'sharp'
import { entry, expect, test, USER } from './mock.ts'

const SHOTS = process.env.SHOTS
const NOW = new Date('2026-12-22T12:00:00Z') // 13 Uhr in Berlin
const per100 = (kcal: number, protein: number | null, carbs: number | null, fat: number | null) => ({ kcal, protein, carbs, fat, sugar: null, fiber: null, sat_fat: null, salt: null })
const jpeg = () => sharp({ create: { width: 2400, height: 1800, channels: 3, background: '#c96' } })
  .withExif({ IFD0: { Make: 'GeheimesHandy' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '52/1 31/1 0/1' } }).jpeg().toBuffer()
const photo = async () => ({ name: 'essen.jpg', mimeType: 'image/jpeg', buffer: await jpeg() })

const bowl = {
  is_food: true, meal_name: 'Lachs-Bowl', icon: 'fish', hidden_fat_question: 'Wurde beim Braten Öl verwendet?',
  items: [
    { name: 'Reis', food_name: 'Reis poliert, gekocht', grams: 200, grams_min: 150, grams_max: 250, confidence: 'hoch', source: 'bls', source_ref: 'C352111', per100: per100(128, 2.7, 28, 0.2) },
    { name: 'Lachs', food_name: 'Lachs, roh', grams: 150, grams_min: 120, grams_max: 180, confidence: 'mittel', source: 'bls', source_ref: 'T410111', per100: per100(180, 20, 0, 11) },
    { name: 'Spezialsoße', food_name: null, grams: 30, grams_min: 20, grams_max: 40, confidence: 'niedrig', source: 'ai_estimate', source_ref: null, per100: per100(200, 1, 20, 12) },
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
    await expect(page.getByRole('heading', { name: 'Hallo, Domenik!' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Hallo, Domenik!' })).toBeVisible()
  })

  test('neues Konto mit Einladungscode', async ({ page, server }) => {
    let tries = 0
    server.functions['kz-register'] = () => (++tries === 1 ? { status: 403, body: { error: 'wrong_code', message: 'Der Einladungscode stimmt nicht.' } } : { body: { ok: true } })
    await page.goto('')
    await page.getByRole('button', { name: 'Zum ersten Mal hier?' }).click()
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
    await expect(page.getByRole('heading', { name: /Hallo/ })).toBeVisible()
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
  await expect(page.getByRole('heading', { name: 'Hallo, Domenik!' })).toBeVisible()
  expect(server.calls).toHaveLength(1)
})

test('Suchen, Menge ändern, speichern, bearbeiten und löschen', async ({ page, server }) => {
  await page.goto('#/tagebuch')
  await page.getByRole('button', { name: 'Frühstück hinzufügen' }).click()
  if (SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/auswahl.png` }) }
  await page.getByRole('button', { name: 'Suchen' }).click()
  await page.getByLabel('Lebensmittel suchen').fill('Haferflocken')
  await page.getByRole('button', { name: /Hafer Flocken/ }).click()
  await expect(page.getByRole('button', { name: 'Frühstück' })).toHaveAttribute('aria-pressed', 'true')
  const amount = page.getByRole('textbox', { name: 'Menge Hafer Flocken' })
  await amount.fill('60')
  await expect(page.locator('.item-kcal')).toHaveText('209 kcal')
  await expect(page.locator('.item-macros')).toContainText('Eiweiß 7,9 g')
  await page.getByRole('button', { name: '10 mehr' }).click()
  await expect(amount).toHaveValue('70')
  await page.getByRole('button', { name: '10 weniger' }).click()
  await amount.fill('')
  await expect(page.getByRole('button', { name: 'Speichern' })).toBeDisabled()
  await amount.fill('60')
  expect(server.tables.kz_entries).toHaveLength(0)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/editor.png` })
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.meal h2')).toHaveText('Frühstück')
  await expect(page.locator('.day-sum')).toContainText('209 kcal')
  expect(server.tables.kz_entries[0]).toMatchObject({ user_id: USER, day: '2026-12-22', meal: 'fruehstueck', amount: 60, kcal_100: 348, source: 'bls', source_ref: 'C133000', eaten_at: '2026-12-22T12:00:00.000Z', icon: 'bowl' })

  // Bearbeiten: Uhrzeit und zweite Zutat
  await page.locator('.meal-row').click()
  await page.getByLabel('Uhrzeit').fill('08:10')
  await page.getByLabel('Name').fill('Porridge')
  await page.getByRole('button', { name: 'Zutat hinzufügen' }).click()
  await page.getByLabel('Lebensmittel suchen').fill('Raps')
  await page.getByRole('button', { name: /Rapsöl/ }).click()
  await page.getByRole('textbox', { name: 'Menge Rapsöl/Rüböl' }).fill('5')
  await page.getByRole('button', { name: 'Als Favorit merken' }).click()
  await expect(page.getByText('Als Favorit gemerkt')).toBeVisible()
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.meal-row')).toHaveCount(1)
  await expect(page.locator('.meal-row')).toContainText('Porridge08:10254 kcal')
  expect(new Set(server.tables.kz_entries.map((e) => e.group_id)).size).toBe(1)

  // Favorit eintragen
  await page.getByRole('button', { name: 'Essen hinzufügen', exact: true }).click()
  await page.getByRole('button', { name: 'Favoriten' }).click()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/favorit.png` })
  await page.getByRole('button', { name: /^Porridge/ }).first().click()
  await expect(page.getByRole('button', { name: 'Mittagessen' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.meal-row')).toHaveCount(2)

  // Löschen
  await page.locator('.meal-row').first().click()
  await page.getByRole('button', { name: 'Mahlzeit löschen' }).click()
  await page.getByRole('button', { name: 'Löschen', exact: true }).last().click()
  await expect(page.locator('.meal-row')).toHaveCount(1)
  expect(server.tables.kz_entries).toHaveLength(2)
})

test('Foto: drei Zutaten werden geprüft und als ein Eintrag gespeichert', async ({ page, server }) => {
  server.functions['kz-scan'] = () => ({ body: bowl })
  await page.goto('')
  await page.getByRole('button', { name: 'Essen hinzufügen', exact: true }).click()
  await page.getByTestId('kamera').setInputFiles(await photo())
  await page.getByLabel('Hinweis (freiwillig)').fill('200 g Reis')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/foto.png` })
  await page.getByRole('button', { name: 'Auswerten' }).click()
  await expect(page.getByRole('heading', { name: 'Bitte prüfen' })).toBeVisible()

  // Das gesendete Bild ist verkleinert und enthält keine Aufnahmedaten mehr
  const sent = server.calls[0].body as { mode: string; image: string; hint: string }
  expect(sent).toMatchObject({ mode: 'meal', hint: '200 g Reis' })
  const bytes = Buffer.from(sent.image, 'base64')
  const meta = await sharp(bytes).metadata()
  expect([meta.format, meta.width, meta.height, meta.exif]).toEqual(['jpeg', 1280, 960, undefined])
  expect(bytes.includes('GeheimesHandy')).toBe(false)

  // Reis 256, Lachs 270, Soße 60: Lachs hat die meisten Kalorien
  await expect(page.locator('.item.highlight')).toHaveCount(1)
  await expect(page.locator('.item.highlight')).toContainText('Lachs, roh')
  await expect(page.locator('.item').last()).toContainText('KI-Schätzung')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/pruefen.png`, fullPage: true })
  await page.getByRole('button', { name: '1 TL (5 g)' }).click()
  await expect(page.locator('.item')).toHaveCount(4)
  await page.getByRole('button', { name: '1 EL (10 g)' }).click()
  await expect(page.locator('.item')).toHaveCount(4)
  await page.getByRole('button', { name: 'Nein', exact: true }).click()
  await expect(page.locator('.item')).toHaveCount(3)
  expect(server.tables.kz_entries).toHaveLength(0)
  await expect(page.locator('.action-sum')).toContainText('586 kcal')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.meal-row')).toHaveCount(1)
  await expect(page.locator('.meal-row')).toContainText('Lachs-Bowl13:00586 kcal')
  expect(server.tables.kz_entries).toHaveLength(3)
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain('/9j/')
})

test('Foto: bei vollem Minutenlimit wartet die App und versucht es selbst', async ({ page, server }) => {
  let n = 0
  server.functions['kz-scan'] = () => (++n < 3 ? { status: 429, body: { error: 'busy', message: 'Gerade viel los', retry_after: 2 } } : { body: { ...bowl, hidden_fat_question: null } })
  await page.goto('#/foto')
  await page.getByTestId('foto-galerie').setInputFiles(await photo())
  await page.getByRole('button', { name: 'Auswerten' }).click()
  await expect(page.getByText('Gerade viel los, neuer Versuch in 2 s')).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/warten.png` })
  await expect(page.getByRole('heading', { name: 'Bitte prüfen' })).toBeVisible({ timeout: 10_000 })
  expect(n).toBe(3)
})

test('Foto: Fehler und Fotos ohne Essen werden erklärt', async ({ page, server }) => {
  server.functions['kz-scan'] = () => ({ status: 503, body: { error: 'missing_secret', message: 'In Supabase fehlt noch der Eintrag GROQ_API_KEY.', secret: 'GROQ_API_KEY' } })
  await page.goto('#/foto')
  await page.getByTestId('foto-galerie').setInputFiles(await photo())
  await page.getByRole('button', { name: 'Auswerten' }).click()
  await expect(page.getByRole('alert')).toContainText('GROQ_API_KEY')
  server.functions['kz-scan'] = () => ({ body: { is_food: false, meal_name: '', icon: 'other', items: [], hidden_fat_question: null } })
  await page.getByRole('button', { name: 'Noch einmal auswerten' }).click()
  await expect(page.getByRole('alert')).toContainText('kein Essen erkannt')
  await expect(page.getByRole('link', { name: 'Lieber suchen' })).toBeVisible()
})

test('Barcode: bekanntes Produkt wird übernommen und gemerkt', async ({ page, server }) => {
  server.functions['kz-barcode'] = (b) => ({ body: { found: true, product: { barcode: b.barcode, name: 'Haferdrink', brand: 'Muster', base_unit: 'ml', serving: 200, prepared: false, ...per100(46, 1, 6.7, 1.5) } } })
  await page.goto('#/barcode')
  const input = page.getByLabel('Nummer von Hand eingeben')
  await input.fill('4006381333932')
  await page.getByRole('button', { name: 'Suchen' }).click()
  await expect(page.getByText('Diese Nummer stimmt nicht.')).toBeVisible()
  await input.fill('4006381333931')
  await page.getByRole('button', { name: 'Suchen' }).click()
  await expect(page.getByRole('textbox', { name: 'Menge Haferdrink (Muster)' })).toHaveValue('200')
  await expect(page.locator('.item-kcal')).toHaveText('92 kcal')
  expect(server.tables.kz_products).toHaveLength(0)
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.meal-row')).toContainText('92 kcal')
  expect(server.tables.kz_products[0]).toMatchObject({ barcode: '4006381333931', source: 'off', user_id: USER })
  expect(server.tables.kz_entries[0]).toMatchObject({ unit: 'ml', source: 'product', sugar_100: null })

  // Beim zweiten Mal kommt es aus dem eigenen Bestand
  await page.goto('#/barcode')
  await input.fill('4006381333931')
  await page.getByRole('button', { name: 'Suchen' }).click()
  await expect(page.locator('.item')).toContainText('Haferdrink')
  expect(server.calls).toHaveLength(1)
})

test('Barcode: unbekanntes Produkt über das Etikettfoto anlegen', async ({ page, server }) => {
  server.functions['kz-barcode'] = () => ({ body: { found: false } })
  server.functions['kz-scan'] = () => ({ body: { is_label: true, name: 'Knusperkekse', brand: null, base_unit: 'g', ...per100(480, null, 62, 22) } })
  await page.goto('#/barcode')
  await page.getByLabel('Nummer von Hand eingeben').fill('4006381333931')
  await page.getByRole('button', { name: 'Suchen' }).click()
  await expect(page.getByRole('heading', { name: 'Produkt nicht bekannt' })).toBeVisible()
  await page.getByRole('button', { name: 'Nährwerttabelle fotografieren' }).click()
  await page.getByTestId('foto-kamera').setInputFiles(await photo())
  await expect(page.getByLabel('Name')).toHaveValue('Knusperkekse')
  await expect(page.getByRole('textbox', { name: 'Eiweiß' })).toHaveValue('')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/etikett.png`, fullPage: true })
  await page.getByRole('textbox', { name: 'Kalorien' }).fill('481,5')
  await page.getByRole('button', { name: 'Stimmt so' }).click()
  await expect(page.locator('.item-macros')).toContainText('Eiweiß k. A.')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.meal-row')).toContainText('482 kcal')
  expect(server.tables.kz_products[0]).toMatchObject({ barcode: '4006381333931', source: 'label', kcal: 481.5, protein: null })
  await page.getByRole('link', { name: 'Start' }).click()
  await expect(page.locator('.macro').first()).toContainText('k. A.')
})

test('Eigenes Lebensmittel eintragen', async ({ page, server }) => {
  await page.goto('#/suche')
  await page.getByLabel('Lebensmittel suchen').fill('Omas Kuchen')
  await expect(page.getByText('Nichts gefunden.')).toBeVisible()
  await page.getByRole('button', { name: 'Selbst eintragen' }).click()
  await page.getByRole('button', { name: 'Übernehmen' }).click()
  await expect(page.getByRole('alert')).toHaveText('Bitte trage die Kalorien ein.')
  await page.getByRole('textbox', { name: 'Kalorien' }).fill('350')
  await page.getByRole('button', { name: 'Übernehmen' }).click()
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.meal-row')).toContainText('Omas Kuchen')
  expect(server.tables.kz_entries[0]).toMatchObject({ source: 'manual', protein: null })
})

test('Ziele, Name, Verlauf und Tabelle', async ({ page, server }) => {
  server.tables.kz_entries = Array.from({ length: 22 }, (_, i) => entry({ day: `2026-12-${String(i + 1).padStart(2, '0')}`, name: 'Essen', time: '12:00', kcal: 1500 + ((i * 397) % 1300), protein: 60 + i, carbs: 180, fat: 60 })) as never
  await page.goto('')
  await page.getByRole('link', { name: 'Ziele einstellen' }).click()
  await page.getByRole('textbox', { name: 'Kalorien' }).fill('2.200')
  await page.getByRole('textbox', { name: 'Fett' }).fill('')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByText('Ziel 2.200')).toBeVisible()
  expect(server.tables.kz_settings[0]).toMatchObject({ display_name: 'Domenik', goal_kcal: 2200, goal_fat: null })

  await page.getByRole('link', { name: 'Verlauf' }).click()
  await page.getByRole('button', { name: /22\. Dezember/ }).click()
  await expect(page.locator('.chart-value')).toContainText('Dienstag, 22. Dezember')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/verlauf-woche.png` })
  await page.getByRole('button', { name: 'Monat' }).click()
  await expect(page.locator('.chart button')).toHaveCount(31)
  await expect(page.getByText('Gezählt werden 22 Tage mit Einträgen.')).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/verlauf-monat.png` })

  await page.getByRole('link', { name: 'Profil' }).click()
  await page.getByLabel('Dein Name').fill('Sam')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.getByText('Name gespeichert')).toBeVisible()
  expect(server.tables.kz_settings[0]).toMatchObject({ display_name: 'Sam', goal_kcal: 2200 })
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Meine Daten/ }).click()])
  expect(download.suggestedFilename()).toBe('panda-pax-2026-12-22.csv')
  await page.getByText('Datenquellen').click()
  await expect(page.getByText('DOI: 10.25826/Data20251217-134202-0')).toBeVisible()
  await expect(page.getByText('Open Database License (ODbL)')).toBeVisible()
})

test('Offline: Tagebuch bleibt sichtbar, Speichern erklärt den Grund', async ({ page, server, context }) => {
  server.tables.kz_entries = [entry({ day: '2026-12-22', name: 'Suppe', time: '12:00', kcal: 300 })] as never
  await page.goto('#/tagebuch')
  await expect(page.locator('.meal-row')).toContainText('Suppe')
  await page.locator('.meal-row').click()
  await expect(page.getByRole('heading', { name: 'Mahlzeit' })).toBeVisible()
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('alert')).toContainText('Du bist offline')
  await page.goto('#/tagebuch')
  await expect(page.locator('.meal-row')).toContainText('Suppe')
})

test('Abmelden löscht zwischengespeicherte Daten vom Gerät', async ({ page, server }) => {
  server.tables.kz_entries = [entry({ day: '2026-12-22', name: 'Suppe', time: '12:00', kcal: 300 })] as never
  await page.goto('')
  await expect(page.locator('.recent-row')).toContainText('Suppe')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toContain('Suppe')
  await page.getByRole('link', { name: 'Profil' }).click()
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await expect(page.getByRole('button', { name: 'Anmelden' })).toBeVisible()
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([])
})
