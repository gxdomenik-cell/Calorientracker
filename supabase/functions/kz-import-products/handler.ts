import { fail, json, notMember } from '../_shared/http.ts'
import { type CatalogRow, EXPECTED_PRODUCTS, parseProducts } from './parse.ts'

export interface ImportDeps {
  isMember: () => Promise<boolean>
  count: () => Promise<number>
  loadTsv: () => Promise<string>
  upsert: (rows: CatalogRow[]) => Promise<void>
}
const BLOCK = 1000

export async function handleImport(deps: ImportDeps): Promise<Response> {
  if (!(await deps.isMember())) return notMember()
  const before = await deps.count()
  if (before >= EXPECTED_PRODUCTS) return json({ status: 'bereits geladen', rows: before })
  const rows = parseProducts(await deps.loadTsv())
  // Die Blöcke kommen der Reihe nach, ein abgebrochener Lauf macht deshalb dort weiter, wo er war
  for (let i = Math.floor(before / BLOCK) * BLOCK; i < rows.length; i += BLOCK) await deps.upsert(rows.slice(i, i + BLOCK))
  const count = await deps.count()
  if (count < EXPECTED_PRODUCTS) return fail(500, 'import', 'Die Markenprodukte sind noch nicht vollständig geladen.')
  return json({ status: 'geladen', rows: count })
}
