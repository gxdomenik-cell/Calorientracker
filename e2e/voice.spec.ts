import { entry, expect, test } from './mock.ts'

test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }, permissions: ['microphone', 'camera'] })
const per100 = (kcal: number, protein = 10) => ({ kcal, protein, carbs: 20, fat: 5, sugar: null, fiber: null, sat_fat: null, salt: null })
const item = (name: string, grams: number, kcal: number, source = 'bls') => ({ name, food_name: name, grams, grams_min: grams * 0.8, grams_max: grams * 1.2, confidence: 'low', unit: 'g', source, source_ref: source === 'bls' ? 'C133000' : null, per100: per100(kcal) })

test('Einsprechen: Der Satz wird aufgeschrieben, ausgewertet und geprüft', async ({ page, server }) => {
  server.functions['kz-scan'] = (body) => ({ body: body.mode === 'voice' ? { text: 'Zwei Brötchen mit Käse' }
    : { kind: 'meal', is_food: true, meal_name: 'Brötchen mit Käse', icon: 'bread', hidden_fat_question: null, items: [item('Weizenbrötchen', 110, 270), item('Gouda', 40, 360)] } })
  await page.goto('./#/suche?mahlzeit=fruehstueck')
  await page.getByRole('link', { name: 'Einsprechen' }).click()
  await expect(page.getByText('Ich höre zu …')).toBeVisible()
  await page.waitForTimeout(700)
  await page.getByRole('button', { name: 'Fertig gesprochen' }).click()
  await expect(page.locator('.page-header')).toContainText('Prüfen')
  await expect(page.locator('.items')).toContainText('Gouda')
  const [voice, text] = server.calls.map((c) => c.body as { mode: string; audio?: { type: string; data: string }; text?: string })
  expect(voice.mode).toBe('voice')
  expect(voice.audio!.type).toMatch(/^audio\/(mp4|webm|ogg)$/)
  expect(voice.audio!.data.length).toBeGreaterThan(500)
  expect(text).toMatchObject({ mode: 'text', text: 'Zwei Brötchen mit Käse' })
  expect(server.tables.kz_entries).toEqual([])
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect.poll(() => server.tables.kz_entries.map((e) => [e.group_name, e.meal])).toEqual(Array(2).fill(['Brötchen mit Käse', 'fruehstueck']))
})

test('Einsprechen: abbrechen, nichts verstanden, Mikrofon gesperrt', async ({ page, server }) => {
  server.functions['kz-scan'] = () => ({ body: { text: '' } })
  await page.goto('./#/text?art=sprechen')
  await page.getByRole('button', { name: 'Aufnahme abbrechen' }).click()
  await expect(page.getByRole('textbox', { name: 'Was gab es?' })).toBeVisible()
  expect(server.calls).toEqual([])
  await page.getByRole('button', { name: 'Einsprechen' }).click()
  await page.getByRole('button', { name: 'Fertig gesprochen' }).click()
  await expect(page.getByRole('alert')).toContainText('Das habe ich nicht verstanden.')
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('gesperrt', 'NotAllowedError') } })
  await page.getByRole('button', { name: 'Einsprechen' }).click()
  await expect(page.getByRole('alert')).toContainText('Das Mikrofon ist hier gesperrt.')
  await expect(page.getByRole('textbox', { name: 'Was gab es?' })).toBeVisible()
})

const MENU = { is_menu: true, dishes: [
  { name: 'Lasagne', items: [item('Lasagne', 400, 160)] }, { name: 'Salat', items: [item('Salat', 300, 40), item('Dressing', 40, 300, 'ai_estimate')] },
  { name: 'Riesenburger', items: [item('Burger', 500, 280)] }, { name: 'Ohne Werte', items: [{ ...item('Rätsel', 200, 0), per100: { ...per100(0), kcal: null } }] },
] }
test('Speisekarte: Was noch reinpasst, steht oben, ein Tipp führt zur Prüfansicht', async ({ page, server }) => {
  server.functions['kz-scan'] = () => ({ body: MENU })
  server.tables.kz_entries = [entry({ name: 'Frühstück', time: '00:01', kcal: 1700 })] as never
  await page.goto('./#/suche?mahlzeit=abend')
  await page.getByRole('link', { name: 'Speisekarte' }).click()
  await expect(page.getByText('Eine Seite der Speisekarte')).toBeVisible()
  await page.getByRole('button', { name: 'Fotografieren', exact: true }).click()
  await expect(page.locator('.menu-rest')).toContainText('800 kcal')
  await expect(page.locator('.menu-rest')).toContainText('KI-Schätzung')
  expect(server.calls.map((c) => c.body.mode)).toEqual(['menu'])
  await expect(page.getByRole('region', { name: 'Passt noch rein' }).locator('.menu-text > strong')).toHaveText(['Salat', 'Lasagne'])
  await expect(page.getByRole('region', { name: 'Mehr als übrig ist' }).locator('.menu-text > strong')).toHaveText(['Riesenburger'])
  await page.getByRole('button', { name: /Salat/ }).click()
  await expect(page.locator('.page-header')).toContainText('Prüfen')
  await expect(page.locator('.items')).toContainText('KI-Schätzung')
  expect(server.tables.kz_entries).toHaveLength(1)
  // Zurück bleibt die Karte da, ohne sie noch einmal zu fotografieren
  await page.getByRole('button', { name: 'Zurück' }).click()
  await page.getByRole('button', { name: /Lasagne/ }).click()
  await page.getByRole('button', { name: 'Ins Tagebuch' }).click()
  await expect.poll(() => server.tables.kz_entries.map((e) => [e.name, e.meal])).toContainEqual(['Lasagne', 'abend'])
  expect(server.calls).toHaveLength(1)
})

test('Speisekarte: ohne Ziel eine schlichte Liste, ohne Karte ein klarer Hinweis', async ({ page, server }) => {
  server.functions['kz-scan'] = () => ({ body: { is_menu: false, dishes: [] } })
  server.tables.kz_settings = [{ ...server.tables.kz_settings[0], goal_kcal: null }]
  await page.goto('./#/scan?art=karte')
  await page.getByRole('button', { name: 'Fotografieren', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('Hier habe ich keine Gerichte gefunden.')
  server.functions['kz-scan'] = () => ({ body: MENU })
  await page.getByRole('button', { name: 'Noch einmal' }).click()
  await page.getByRole('button', { name: 'Fotografieren', exact: true }).click()
  await expect(page.locator('.menu-rest')).toContainText('3 Gerichte')
  await expect(page.locator('.menu-text > strong')).toHaveText(['Salat', 'Lasagne', 'Riesenburger'])
  // Direkt aufgerufen gibt es keine Karte, dann geht die Kamera auf
  await page.reload()
  await expect(page).toHaveURL(/#\/scan\?art=karte$/)
})
