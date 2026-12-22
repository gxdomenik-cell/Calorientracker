import { fail, json, notMember } from '../_shared/http.ts'
import { EXPECTED_ROWS, type FoodRow, parseFoods } from './parse.ts'

export interface ImportDeps {
  isMember: () => Promise<boolean>
  count: () => Promise<number>
  loadCsv: () => Promise<string>
  upsert: (rows: FoodRow[]) => Promise<void>
}

export async function handleImport(deps: ImportDeps): Promise<Response> {
  if (!(await deps.isMember())) return notMember()
  if ((await deps.count()) >= EXPECTED_ROWS) return json({ status: 'bereits geladen', rows: EXPECTED_ROWS })
  const rows = parseFoods(await deps.loadCsv())
  for (let i = 0; i < rows.length; i += 500) await deps.upsert(rows.slice(i, i + 500))
  const count = await deps.count()
  if (count !== EXPECTED_ROWS) return fail(500, 'import', 'Die Nährwerte sind noch nicht vollständig geladen.')
  return json({ status: 'geladen', rows: count })
}
