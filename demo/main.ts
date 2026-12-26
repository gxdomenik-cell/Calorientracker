import csv from '../data/bls.csv?url'
import tsv from '../data/products.tsv?url'
import { NEWS } from '../src/data/news.ts'
import { fromBerlin } from '../src/lib/dates.ts'
import { closeNotes, FIXED, offer, SEEN, showNews } from '../src/lib/update.ts'
import { buildCatalog } from './catalog.ts'
import { example, pushState } from './push.ts'
import { SUPABASE_URL } from './config.ts'
import { daily, diary, dishes, favorites, friends, menu, parseFoods, places, PRODUCTS, read, recipes, scan, settings } from './data.ts'
import { Memory, type Row, session, USER } from './server.ts'

const ALIAS: Record<string, string> = { ei: 'hühnerei', eier: 'hühnerei', nudeln: 'teigwaren', pasta: 'teigwaren', spaghetti: 'teigwaren', brokkoli: 'broccoli', quark: 'speisequark' }
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

class Demo extends Memory {
  tables: Record<string, Row[]> = { kz_members: [{ user_id: USER }], kz_settings: [], kz_foods: [], kz_products: [], kz_entries: [], kz_favorites: [], kz_daily: [], kz_recipes: [], kz_push: [], kz_places: [] }
  friends = friends()
  scans = 0
  /** Echte Produkte zu einem Barcode, aus derselben Liste wie die Suche. */
  find: (code: string) => object | null = () => null
  match = (term: string) => {
    const parts = term.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => ALIAS[w] ?? w)
    const rank = (name: string) => (name.startsWith(parts[0]) ? 0 : 100) + (/ (mit|und) /.test(name) ? 60 : 0) + name.length
    return this.tables.kz_foods.filter((f) => f.kcal !== null && parts.every((p) => String(f.name).toLowerCase().includes(p)))
      .sort((a, b) => rank(String(a.name).toLowerCase()) - rank(String(b.name).toLowerCase())).slice(0, 25)
  }

  /** Erst ein Blick auf das Handy der anderen Person, dann feuert sie zurück an. */
  private cheer(friend: string) {
    const [me, name] = [String(this.tables.kz_settings[0]?.display_name ?? 'Jemand'), String(this.friends.find((f) => f.friend === friend)?.name)]
    setTimeout(() => example(`${me} hat dich angefeuert!`, 'Weiter so, du schaffst das!', `So sieht es ${name}`, '#/freunde'), 2200)
    if (!this.cheered.has(friend)) setTimeout(async () => {
      this.cheers = [{ friend, name, times: 1, last: new Date().toISOString() }, ...this.cheers]
      if ((await pushState()).cheers) example(`${name} hat dich angefeuert!`, 'Weiter so, du schaffst das!', 'Beispiel', '#/freunde')
      window.dispatchEvent(new Event('online'))
    }, 10_000)
    this.cheered.add(friend)
    return { pushed: true }
  }
  private cheered = new Set<string>()

  async call(name: string, body: Row): Promise<unknown> {
    if (name === 'kz-scan') {
      await pause(1800)
      if (body.mode === 'voice') return { text: 'Zwei Brötchen mit Käse und ein Glas Milch' }
      if (body.mode === 'move') return { is_health: true, steps: 11248, pulse: 62, active_kcal: 734, total_kcal: null }
      if (body.mode === 'menu') return menu(this.tables.kz_foods)
      if (body.mode === 'text') return read(String(body.text), this.tables.kz_foods, this.match, this.brands)
      return body.mode === 'label' ? { is_label: true, name: 'Beispielriegel', brand: null, base_unit: 'g', kcal: 410, protein: 8, carbs: 60, fat: 15, sugar: 22, fiber: null, sat_fat: 3, salt: 0.4 } : scan(this.scans++, this.tables.kz_foods)
    }
    await pause(500)
    if (name === 'kz-cheer') return this.cheer(String(body.friend))
    if (typeof body.search === 'string') return { products: [] }
    const product = PRODUCTS.find((p) => p.barcode === body.barcode) ?? this.find(String(body.barcode))
    return product ? { found: true, product } : { found: false }
  }
}

const demo = new Demo()
const real = window.fetch.bind(window)
window.fetch = async (input, init) => {
  const request = new Request(input, init)
  if (!request.url.startsWith(SUPABASE_URL)) return real(input, init)
  const url = new URL(request.url)
  const answer = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  const text = await request.text()
  const body = text ? JSON.parse(text) : {}
  if (url.pathname.startsWith('/auth/v1/logout')) {
    // Abmelden führt zurück zur Auswahl
    loaded = false
    sessionStorage.removeItem(KEPT)
    location.hash = ''
    location.reload()
    return answer(204)
  }
  if (url.pathname.startsWith('/auth/v1/token')) return answer(200, session())
  if (url.pathname.startsWith('/auth/')) return answer(200, session().user)
  if (url.pathname.startsWith('/functions/v1/')) return answer(200, await demo.call(url.pathname.slice(14), body))
  const { status, body: rows } = demo.rest(url.pathname.slice(9), request.method, url.searchParams, body, (request.headers.get('accept') ?? '').includes('pgrst.object'))
  return answer(status, rows)
}

interface Kept { tables: Record<string, Row[]> }
interface Hot { snapshot: (get: () => Kept | null) => void; ready?: (start: (kept?: Partial<Kept>) => void) => void; data?: Partial<Kept> }
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot
let running = false
let loaded = false
/** Erlaubt jemand die Kamera, lädt die Seite neu. Danach geht es an derselben Stelle weiter. */
const KEPT = 'panda-pax-testversion'
const keep = () => {
  if (loaded) try { sessionStorage.setItem(KEPT, JSON.stringify({ tables: { ...demo.tables, kz_foods: [] }, hash: location.hash })) } catch { /* dann eben von vorn */ }
}
for (const event of ['pagehide', 'hashchange', 'visibilitychange']) window.addEventListener(event, keep)

async function start(asked: boolean, kept?: Record<string, Row[]>, fresh = false) {
  if (running) return
  running = true
  const [foods, brands] = await Promise.all([csv, tsv].map(async (url) => (await real(url)).text())).then(([a, b]) => [parseFoods(a), buildCatalog(b)] as const)
  demo.brands = brands.search
  demo.find = brands.find
  Object.assign(demo.tables, kept, { kz_foods: foods })
  if (!kept) {
    demo.tables.kz_settings = [settings(asked)]
    if (asked) Object.assign(demo.tables, { kz_daily: daily(), kz_favorites: [...favorites(foods), ...dishes(foods)], kz_places: places(), kz_recipes: recipes(foods) })
    if (asked) demo.rest('kz_entries', 'POST', new URLSearchParams(), diary(foods).map(({ time, ...row }) => {
      const at = fromBerlin(String(row.day), String(time))
      return { ...row, eaten_at: at, created_at: at }
    }), false)
  }
  loaded = true
  localStorage.clear()
  localStorage.setItem('kz-auth', JSON.stringify(session()))
  document.getElementById('wahl')!.remove()
  localStorage.setItem(SEEN, NEWS.id)
  closeNotes()
  await import('../src/main.tsx')
  // Wie in echt: laden, Bericht, danach die kleine Nachricht
  if (fresh) offer(() => { localStorage.removeItem(FIXED); showNews() })
}

for (const button of document.querySelectorAll<HTMLButtonElement>('#wahl button')) {
  button.addEventListener('click', () => { button.disabled = true; start(button.value !== 'fragen', undefined, button.value === 'neu') })
}
// Eine neue Fassung der Testversion übernimmt, was schon ausprobiert wurde
hot?.snapshot(() => (running ? { tables: { ...demo.tables, kz_foods: [] } } : null))
const boot = (kept?: Partial<Kept> | null) => {
  if (kept?.tables) return start(true, kept.tables)
  try {
    const last = JSON.parse(sessionStorage.getItem(KEPT) ?? 'null') as (Kept & { hash: string }) | null
    if (last && !running) {
      if (last.hash) location.hash = last.hash
      start(true, last.tables)
    }
  } catch { /* dann eben von vorn */ }
}
if (hot?.ready) hot.ready(boot)
else boot(hot?.data)
