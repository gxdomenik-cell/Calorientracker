import { test as base, type Page, type Route } from '@playwright/test'
import { berlin, fromBerlin } from '../src/lib/dates.ts'
import type { Entry, Icon, Meal } from '../src/lib/types.ts'

// Nachgebauter Server im Arbeitsspeicher. Die Tests sprechen nie mit dem echten Projekt.
const HOST = 'https://pihvkoicldgcddmopcwj.supabase.co'
export const USER = '11111111-1111-4111-8111-111111111111'
type Row = Record<string, unknown>

const nutrients = (kcal: number | null, protein: number | null, carbs: number | null, fat: number | null) =>
  ({ kcal, protein, carbs, fat, sugar: null, fiber: null, sat_fat: null, salt: null })
export const FOODS = [
  { code: 'C133000', name: 'Hafer Flocken', ...nutrients(348, 13.22, 53.3, 6.65) },
  { code: 'C352111', name: 'Reis poliert, gekocht', ...nutrients(128, 2.7, 28, 0.2) },
  { code: 'T410111', name: 'Lachs, roh', ...nutrients(180, 20, 0, 11) },
  { code: 'Q180000', name: 'Rapsöl/Rüböl', ...nutrients(900, 0, 0, 100) },
]

export function entry(p: { name: string; time: string; kcal: number; day?: string; meal?: Meal; icon?: Icon; group?: string; groupName?: string
  protein?: number | null; carbs?: number | null; fat?: number | null }): Entry {
  const day = p.day ?? berlin().day
  const id = crypto.randomUUID()
  const at = fromBerlin(day, p.time)
  const { protein = 0, carbs = 0, fat = 0 } = p
  return {
    id, day, meal: p.meal ?? 'snack', name: p.name, amount: 100, unit: 'g', kcal_100: p.kcal, protein_100: protein, carbs_100: carbs, fat_100: fat,
    sugar_100: null, fiber_100: null, sat_fat_100: null, salt_100: null, kcal: p.kcal, protein, carbs, fat,
    source: 'bls', source_ref: null, created_at: at, eaten_at: at, group_id: p.group ?? id, group_name: p.groupName ?? null, icon: p.icon ?? 'other',
  }
}

export class Server {
  tables: Record<string, Row[]> = {
    kz_members: [{ user_id: USER }],
    kz_settings: [{ user_id: USER, display_name: 'Domenik', goal_kcal: 2500, goal_protein: 120, goal_carbs: 210, goal_fat: 65,
      goal_type: 'maintain', sex: 'male', birth_year: 1996, height_cm: 180, weight_kg: 78, target_kg: null, activity: 'light', pace: null }],
    kz_foods: FOODS, kz_products: [], kz_entries: [], kz_favorites: [],
  }
  functions: Record<string, (body: Row) => { status?: number; body: unknown }> = {}
  calls: { name: string; body: Row; headers: Record<string, string> }[] = []

  private filter(rows: Row[], params: URLSearchParams): Row[] {
    let out = rows
    for (const [key, raw] of params) {
      if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(key)) continue
      const [, op, value] = /^(\w+)\.(.*)$/s.exec(raw)!
      const list = value.replace(/^\(|\)$/g, '').split(',').map((v) => v.replace(/^"|"$/g, ''))
      out = out.filter((r) => {
        const v = String(r[key])
        return op === 'eq' ? v === value : op === 'gte' ? v >= value : op === 'lte' ? v <= value : op === 'in' ? list.includes(v) : false
      })
    }
    const order = params.get('order')?.split(',').map((o) => o.split('.')) ?? []
    out = [...out].sort((a, b) => {
      for (const [key, dir] of order) {
        const c = String(a[key]).localeCompare(String(b[key]))
        if (c) return dir === 'desc' ? -c : c
      }
      return 0
    })
    const offset = Number(params.get('offset') ?? 0)
    return out.slice(offset, offset + Number(params.get('limit') ?? 1000))
  }

  private rest(table: string, method: string, params: URLSearchParams, body: unknown, single: boolean): { status: number; body?: unknown } {
    if (table === 'rpc/kz_match_foods') {
      const term = String((body as { terms: string[] }).terms[0]).toLowerCase()
      return { status: 200, body: FOODS.filter((f) => f.name.toLowerCase().replaceAll(' ', '').includes(term.replaceAll(' ', ''))) }
    }
    const rows = this.tables[table]
    if (method === 'GET') {
      const found = this.filter(rows, params)
      return single ? (found[0] ? { status: 200, body: found[0] } : { status: 406, body: { code: 'PGRST116', details: 'The result contains 0 rows', message: '' } }) : { status: 200, body: found }
    }
    if (method === 'DELETE') {
      const gone = this.filter(rows, params)
      this.tables[table] = rows.filter((r) => !gone.includes(r))
      return { status: 204 }
    }
    const keys = params.get('on_conflict')?.split(',') ?? (table === 'kz_settings' ? ['user_id'] : ['id'])
    for (const row of [body].flat() as Row[]) {
      const complete: Row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), user_id: USER, ...row }
      if (table === 'kz_entries') for (const k of ['kcal', 'protein', 'carbs', 'fat']) {
        const per = complete[`${k}_100`] as number | null
        complete[k] = per === null ? null : (per * (complete.amount as number)) / 100
      }
      const old = rows.find((r) => keys.every((k) => r[k] !== null && r[k] === complete[k]))
      if (old) Object.assign(old, { ...complete, id: old.id ?? complete.id })
      else rows.push(complete)
    }
    return { status: 201 }
  }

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

/** Zeichnet einen EAN-13-Strichcode. */
export function barcodeSvg(code: string) {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
  const parity = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][Number(code[0])]
  const flip = (s: string) => [...s].map((c) => (c === '1' ? '0' : '1')).join('')
  const left = [...code.slice(1, 7)].map((d, i) => (parity[i] === 'L' ? L[Number(d)] : [...flip(L[Number(d)])].reverse().join(''))).join('')
  const bits = `101${left}01010${[...code.slice(7)].map((d) => flip(L[Number(d)])).join('')}101`
  const bars = [...bits].map((b, i) => (b === '1' ? `<rect x="${178 + i * 3}" y="130" width="3" height="190"/>` : '')).join('')
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#fff"/>${bars}</svg>`)
}

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
export function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600
  return {
    access_token: `${b64({ alg: 'ES256', typ: 'JWT' })}.${b64({ sub: USER, exp, role: 'authenticated' })}.${b64('test')}`,
    token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'test',
    user: { id: USER, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
  }
}

export const signedIn = (page: Page) => page.addInitScript((s) => {
  if (!sessionStorage.getItem('vorbereitet')) {
    localStorage.setItem('kz-auth', s)
    sessionStorage.setItem('vorbereitet', '1')
  }
}, JSON.stringify(session()))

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
