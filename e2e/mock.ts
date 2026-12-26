import { test as base, type Page, type Route } from '@playwright/test'
import { NEWS, NOTES } from '../src/data/news.ts'
import { Memory, nutrients, type Row, session, USER } from '../demo/server.ts'

export { entry, session, USER } from '../demo/server.ts'

// Nachgebauter Server im Arbeitsspeicher. Die Tests sprechen nie mit dem echten Projekt.
const HOST = 'https://pihvkoicldgcddmopcwj.supabase.co'

export const FOODS: Row[] = [
  { code: 'C133000', name: 'Hafer Flocken', ...nutrients(348, 13.22, 53.3, 6.65) },
  { code: 'C352111', name: 'Reis poliert, gekocht', ...nutrients(128, 2.7, 28, 0.2) },
  { code: 'T410111', name: 'Lachs, roh', ...nutrients(180, 20, 0, 11) },
  { code: 'Q180000', name: 'Rapsöl/Rüböl', ...nutrients(900, 0, 0, 100) },
]

export class Server extends Memory {
  tables: Record<string, Row[]> = {
    kz_members: [{ user_id: USER }],
    kz_settings: [{ user_id: USER, display_name: 'Domenik', goal_kcal: 2500, goal_protein: 120, goal_carbs: 210, goal_fat: 65,
      goal_type: 'maintain', sex: 'male', birth_year: 1996, height_cm: 180, weight_kg: 78, target_kg: null, activity: 'light', pace: null }],
    kz_foods: FOODS, kz_products: [], kz_entries: [], kz_favorites: [], kz_daily: [], kz_recipes: [], kz_push: [], kz_places: [],
  }
  functions: Record<string, (body: Row) => { status?: number; body: unknown }> = {}
  calls: { name: string; body: Row; headers: Record<string, string> }[] = []
  match = (term: string) => FOODS.filter((f) => String(f.name).toLowerCase().replaceAll(' ', '').includes(term.replaceAll(' ', '')))

  async handle(route: Route) {
    const request = route.request()
    const url = new URL(request.url())
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const text = request.postData()
    const body = text ? JSON.parse(text) : {}
    const send = (status: number, data?: unknown) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: data === undefined ? '' : JSON.stringify(data) })

    if (url.pathname.startsWith('/auth/v1/token')) {
      return body.password === 'falsches-passwort' ? send(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' }) : send(200, session())
    }
    if (url.pathname === '/auth/v1/user') return send(200, session().user)
    if (url.pathname.startsWith('/auth/')) return send(204)
    if (url.pathname.startsWith('/functions/v1/')) {
      const name = url.pathname.slice(14)
      this.calls.push({ name, body, headers: await request.allHeaders() })
      const result = this.functions[name]?.(body) ?? { status: 500, body: { error: 'test', message: `Nicht vorgesehen: ${name}` } }
      return send(result.status ?? 200, result.body)
    }
    if (url.pathname.startsWith('/rest/v1/')) {
      const single = (request.headers().accept ?? '').includes('pgrst.object')
      const result = this.rest(url.pathname.slice(9), request.method(), url.searchParams, body, single)
      return send(result.status, result.body)
    }
    return send(404)
  }
}

/** Zeichnet einen EAN-13-Strichcode auf eine weiße Fläche. */
export function barcodeSvg(code: string, { width, height, x, y, bar, tall } = { width: 640, height: 480, x: 178, y: 130, bar: 3, tall: 190 }) {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
  const parity = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][Number(code[0])]
  const flip = (s: string) => [...s].map((c) => (c === '1' ? '0' : '1')).join('')
  const left = [...code.slice(1, 7)].map((d, i) => (parity[i] === 'L' ? L[Number(d)] : [...flip(L[Number(d)])].reverse().join(''))).join('')
  const bits = `101${left}01010${[...code.slice(7)].map((d) => flip(L[Number(d)])).join('')}101`
  const bars = [...bits].map((b, i) => (b === '1' ? `<rect x="${x + i * bar}" y="${y}" width="${bar}" height="${tall}"/>` : '')).join('')
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="#fff"/>${bars}</svg>`)
}

export const signedIn = (page: Page) => page.addInitScript(([s, news, fix]) => {
  if (!sessionStorage.getItem('vorbereitet')) {
    localStorage.setItem('kz-auth', s)
    localStorage.setItem('panda-neu', news)
    localStorage.setItem('panda-behoben', fix)
    sessionStorage.setItem('vorbereitet', '1')
  }
}, [JSON.stringify(session()), NEWS.id, NOTES.at(-1)!.id])

export const test = base.extend<{ server: Server; login: boolean }>({
  login: [true, { option: true }],
  server: [async ({ page, login }, use) => {
    const server = new Server()
    await page.route(`${HOST}/**`, (route) => server.handle(route))
    if (login) await signedIn(page)
    const problems: string[] = []
    page.on('pageerror', (e) => problems.push(e.message))
    page.on('console', (m) => { if (/Content Security Policy|Maximum update|unique "key"/.test(m.text())) problems.push(m.text()) })
    await use(server)
    if (problems.length) throw new Error(`Fehler auf der Seite:\n${problems.join('\n')}`)
  }, { auto: true }],
})
export { expect } from '@playwright/test'
