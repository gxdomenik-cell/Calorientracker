import csv from '../data/bls.csv?url'
import tsv from '../data/products.tsv?url'
import { fromBerlin } from '../src/lib/dates.ts'
import { buildCatalog } from './catalog.ts'
import { SUPABASE_URL } from './config.ts'
import { daily, diary, favorites, parseFoods, PRODUCTS, read, recipes, scan, settings } from './data.ts'
import { Memory, type Row, session, USER } from './server.ts'

const ALIAS: Record<string, string> = { ei: 'hühnerei', eier: 'hühnerei', nudeln: 'teigwaren', pasta: 'teigwaren', spaghetti: 'teigwaren', brokkoli: 'broccoli', quark: 'speisequark' }
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

class Demo extends Memory {
  tables: Record<string, Row[]> = { kz_members: [{ user_id: USER }], kz_settings: [], kz_foods: [], kz_products: [], kz_entries: [], kz_favorites: [], kz_daily: [], kz_recipes: [] }
  scans = 0
  match = (term: string) => {
    const parts = term.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => ALIAS[w] ?? w)
    const rank = (name: string) => (name.startsWith(parts[0]) ? 0 : 100) + (/ (mit|und) /.test(name) ? 60 : 0) + name.length
    return this.tables.kz_foods.filter((f) => f.kcal !== null && parts.every((p) => String(f.name).toLowerCase().includes(p)))
      .sort((a, b) => rank(String(a.name).toLowerCase()) - rank(String(b.name).toLowerCase())).slice(0, 25)
  }

  async call(name: string, body: Row): Promise<unknown> {
    if (name === 'kz-scan') {
      await pause(1800)
      if (body.mode === 'text') return read(String(body.text), this.tables.kz_foods, this.match, this.brands)
      return body.mode === 'label' ? { is_label: true, name: 'Beispielriegel', brand: null, base_unit: 'g', kcal: 410, protein: 8, carbs: 60, fat: 15, sugar: 22, fiber: null, sat_fat: 3, salt: 0.4 } : scan(this.scans++, this.tables.kz_foods)
    }
    await pause(500)
    if (typeof body.search === 'string') return { products: [] }
    const product = PRODUCTS.find((p) => p.barcode === body.barcode)
    return { found: true, product: product ?? { ...PRODUCTS[0], barcode: body.barcode, name: 'Beispielprodukt', brand: null } }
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

async function start(asked: boolean, kept?: Record<string, Row[]>) {
  if (running) return
  running = true
  const [foods, brands] = await Promise.all([csv, tsv].map(async (url) => (await real(url)).text())).then(([a, b]) => [parseFoods(a), buildCatalog(b)] as const)
  demo.brands = brands
  Object.assign(demo.tables, kept, { kz_foods: foods })
  if (!kept) {
    demo.tables.kz_settings = [settings(asked)]
    if (asked) Object.assign(demo.tables, { kz_daily: daily(), kz_favorites: favorites(foods), kz_recipes: recipes(foods) })
    if (asked) demo.rest('kz_entries', 'POST', new URLSearchParams(), diary(foods).map(({ time, ...row }) => {
      const at = fromBerlin(String(row.day), String(time))
      return { ...row, eaten_at: at, created_at: at }
    }), false)
  }
  localStorage.clear()
  localStorage.setItem('kz-auth', JSON.stringify(session()))
  document.getElementById('wahl')!.remove()
  await import('../src/main.tsx')
}

for (const button of document.querySelectorAll<HTMLButtonElement>('#wahl button')) {
  button.addEventListener('click', () => { button.disabled = true; start(button.value === 'app') })
}
// Eine neue Fassung der Testversion übernimmt, was schon ausprobiert wurde
hot?.snapshot(() => (running ? { tables: { ...demo.tables, kz_foods: [] } } : null))
const boot = (kept?: Partial<Kept> | null) => { if (kept?.tables) start(true, kept.tables) }
if (hot?.ready) hot.ready(boot)
else boot(hot?.data)
