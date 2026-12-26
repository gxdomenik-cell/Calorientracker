// Nachgebauter Server im Arbeitsspeicher, für die Testversion und die Browser-Prüfungen.
import { berlin, fromBerlin } from '../src/lib/dates.ts'
import { sortOf } from '../src/lib/monsters.ts'
import { streak } from '../src/lib/streak.ts'
import type { Entry, Icon, Meal } from '../src/lib/types.ts'

export type Row = Record<string, unknown>
export const USER = '11111111-1111-4111-8111-111111111111'
export const nutrients = (kcal: number | null, protein: number | null, carbs: number | null, fat: number | null) =>
  ({ kcal, protein, carbs, fat, sugar: null, fiber: null, sat_fat: null, salt: null })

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

export abstract class Memory {
  abstract tables: Record<string, Row[]>
  /** Suche nach Lebensmitteln. */
  abstract match: (term: string) => Row[]
  /** Suche nach Markenprodukten. */
  brands: (query: string) => Row[] = () => []

  /** Wer außer einem selbst noch mitmacht, mit Karten und dem Essen von heute. */
  friends: Row[] = []
  /** Wer einen selbst angefeuert hat, noch nicht angesehen. */
  cheers: Row[] = []
  /** Wie kz_friends: Karten sieht nur, wer selbst ein Monster eingetragen hat. */
  private circle(): Row[] {
    const entries = this.tables.kz_entries as unknown as Entry[]
    const { day } = berlin()
    const { current, best } = streak(entries.map((e) => e.day).filter((d) => d <= day), day)
    const sips = entries.filter((e) => sortOf(e)).sort((a, b) => a.eaten_at.localeCompare(b.eaten_at))
    const mine = this.tables.kz_settings[0]
    const meals = [...new Map(entries.filter((e) => e.day === day).map((e) => [e.group_id, e])).values()].map((e) => (
      { name: e.group_name ?? e.name, meal: e.meal, icon: e.icon, kcal: entries.filter((x) => x.group_id === e.group_id).reduce((n, x) => n + (x.kcal ?? 0), 0) }))
    const me = { name: mine?.display_name ?? null, me: true, current_days: current, best_days: best, cards: sips, food: mine?.share_food ? meals : null }
    return [me, ...this.friends].map((f) => (sips.length ? f : { ...f, cards: null }))
  }

  private filter(rows: Row[], params: URLSearchParams): Row[] {
    let out = rows
    for (const [key, raw] of params) {
      if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(key)) continue
      if (key === 'or') {
        const rules = raw.slice(1, -1).split(',').map((r) => /^(\w+)\.ilike\.%(.*)%$/.exec(r)!)
        out = out.filter((r) => rules.some(([, field, part]) => String(r[field] ?? '').toLowerCase().includes(part.toLowerCase())))
        continue
      }
      const [, op, value] = /^(\w+)\.(.*)$/s.exec(raw)!
      const list = value.replace(/^\(|\)$/g, '').split(',').map((v) => v.replace(/^"|"$/g, ''))
      out = out.filter((r) => {
        const v = String(r[key])
        return op === 'eq' ? v === value : op === 'gte' ? v >= value : op === 'lte' ? v <= value : op === 'in' ? list.includes(v) : op === 'not' ? r[key] !== null && r[key] !== undefined : false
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

  rest(table: string, method: string, params: URLSearchParams, body: unknown, single: boolean): { status: number; body?: unknown } {
    if (table === 'rpc/kz_match_foods') {
      return { status: 200, body: this.match(String((body as { terms: string[] }).terms[0]).toLowerCase()) }
    }
    if (table === 'rpc/kz_push_key') return { status: 200, body: 'BTestkey' }
    if (table === 'rpc/kz_friends') return { status: 200, body: this.circle() }
    if (table === 'rpc/kz_cheers_new') return { status: 200, body: this.cheers }
    if (table === 'rpc/kz_cheers_seen') { this.cheers = this.cheers.filter((c) => String(c.last) > String((body as Row).p_until)); return { status: 204 } }
    if (table === 'rpc/kz_search_catalog') return { status: 200, body: this.brands(String((body as { q: string }).q)) }
    const rows: Row[] = table === 'kz_diary_days' ? [...new Set(this.tables.kz_entries.map((r) => r.day))].map((day) => ({ day })) : this.tables[table]
    if (method === 'GET') {
      const found = this.filter(rows, params)
      return single ? (found[0] ? { status: 200, body: found[0] } : { status: 406, body: { code: 'PGRST116', details: 'The result contains 0 rows', message: '' } }) : { status: 200, body: found }
    }
    if (method === 'DELETE') {
      const gone = this.filter(rows, params)
      this.tables[table] = rows.filter((r) => !gone.includes(r))
      // Ein Stammlokal nimmt seine Gerichte mit
      if (table === 'kz_places') this.tables.kz_favorites = this.tables.kz_favorites.filter((f) => !gone.some((p) => p.id === f.place_id))
      return { status: 204 }
    }
    const keys = params.get('on_conflict')?.split(',') ?? (table === 'kz_settings' ? ['user_id'] : table === 'kz_push' ? ['endpoint'] : ['id'])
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
}

const b64 = (o: unknown) => btoa(JSON.stringify(o)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
export function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600
  return {
    access_token: `${b64({ alg: 'ES256', typ: 'JWT' })}.${b64({ sub: USER, exp, role: 'authenticated' })}.${b64('test')}`,
    token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'test',
    user: { id: USER, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
  }
}
