// Markensuche der Testversion: dieselbe Liste und dieselben Regeln wie kz_search_catalog in der Datenbank.
import { type CatalogRow, parseProducts } from '../supabase/functions/kz-import-products/parse.ts'

const words = (s: string) => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replaceAll('ß', 'ss').replace(/[^a-z0-9]+/g, ' ').trim()
const SKIP = new Set(['mit', 'und', 'von', 'der', 'die', 'das', 'ein', 'eine', 'ohne', 'in', 'im'])
/** Milca klingt wie Milka. */
const sound = (s: string) => s.replaceAll('c', 'k').replaceAll('y', 'i').replaceAll('z', 's')
const pairs = (s: string) => new Set([...` ${s} `].map((_, i, all) => all.slice(i, i + 3).join('')).filter((t) => t.length === 3))

export function buildCatalog(tsv: string) {
  const rows = parseProducts(tsv).map((row) => {
    const brand = words(row.brand ?? '')
    return { row, brand: ` ${brand} ${brand.replaceAll(' ', '')} `, name: ` ${words(row.name)} `, tags: ` ${words(row.tags)} ` }
  })
  type Entry = (typeof rows)[number]
  // Die Testversion darf keine fremden Bilder laden und zeigt stattdessen die gezeichneten
  const plain = ({ rank: _r, tags: _t, ...p }: CatalogRow) => ({ ...p, image: null })

  const weigh = ({ brand, name, tags }: Entry, w: string) => {
    if (w.length < 3) return [brand, name, tags].some((s) => s.includes(` ${w} `)) ? (brand.includes(` ${w} `) ? 1.6 : 1.2) : 0
    return brand.includes(` ${w} `) ? 1.6 : name.includes(` ${w} `) ? 1.2 : brand.includes(` ${w}`) ? 1.1 : name.includes(` ${w}`) ? 1 : tags.includes(` ${w}`) ? 0.8
      : brand.includes(w) || name.includes(w) || tags.includes(w) ? 0.5 : 0
  }
  const byCode = new Map(rows.map((e) => [e.row.barcode, e.row]))
  const search = (query: string, max = 25) => {
    const raw = words(query.slice(0, 80)).replace(/^([a-z0-9]) (([a-z0-9]) )?/, '$1$3')
    const asked = [...new Set(raw.split(' '))].filter((w) => w.length >= 2 && !SKIP.has(w))
    if (asked.length === 0) return []
    let hits = rows.flatMap((e) => {
      const scores = asked.map((w) => weigh(e, w))
      const m = scores.filter(Boolean).length
      const complete = m === asked.length
      if (!complete && !(m * 2 >= asked.length && asked.some((w) => e.brand.includes(` ${w} `)))) return []
      const exact = e.name.trim() !== raw ? 0 : e.brand.includes(` ${raw} `) ? 0.4 : 1
      return [{ row: e.row, complete, score: scores.reduce<number>((a, b) => a + b, 0) / asked.length + e.row.rank / 50 + exact }]
    })
    // Nichts gefunden: Tippfehler ausgleichen
    if (hits.length === 0 && raw.length >= 4) {
      const wanted = pairs(sound(raw))
      hits = rows.flatMap((e) => {
        const near = Math.max(0, ...[...e.brand.trim().split(' '), ...e.name.trim().split(' ')].filter((w) => w.length >= 3).map((w) => {
          const own = pairs(sound(w))
          return [...wanted].filter((t) => own.has(t)).length / wanted.size
        }))
        return near >= 0.5 ? [{ row: e.row, complete: false, score: 4 * near + e.row.rank / 100 }] : []
      })
    }
    return hits.sort((a, b) => Number(b.complete) - Number(a.complete) || b.score - a.score || a.row.name.localeCompare(b.row.name)).slice(0, max).map((h) => plain(h.row))
  }
  return { search, find: (code: string) => { const row = byCode.get(code); return row ? plain(row) : null } }
}
