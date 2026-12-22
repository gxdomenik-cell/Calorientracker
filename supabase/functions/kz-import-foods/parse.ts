// Liest bls.csv: Komma als Trenner, Dezimalpunkt, Felder mit Komma in Anführungszeichen.
export const COLUMNS = ['code', 'name', 'kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sat_fat', 'salt'] as const
export const EXPECTED_ROWS = 7140

export type FoodRow = { code: string; name: string } & Record<Exclude<(typeof COLUMNS)[number], 'code' | 'name'>, number | null>

function splitLine(line: string): string[] {
  const out: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ',') { out.push(cell); cell = '' }
    else cell += c
  }
  out.push(cell)
  return out
}

export function parseFoods(text: string, expected = EXPECTED_ROWS): FoodRow[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l !== '')
  if (lines[0] !== COLUMNS.join(',')) throw new Error('Spalten stimmen nicht')
  const rows = lines.slice(1).map((line, n) => {
    const cells = splitLine(line)
    if (cells.length !== COLUMNS.length || !cells[0] || !cells[1]) throw new Error(`Zeile ${n + 2} ist fehlerhaft`)
    const row: Record<string, string | number | null> = { code: cells[0], name: cells[1] }
    for (let i = 2; i < COLUMNS.length; i++) {
      const value = cells[i] === '' ? null : Number(cells[i]) // leer bleibt null, nie 0
      if (value !== null && (!Number.isFinite(value) || value < 0)) throw new Error(`Zeile ${n + 2} ist fehlerhaft`)
      row[COLUMNS[i]] = value
    }
    return row as FoodRow
  })
  if (rows.length !== expected) throw new Error(`${rows.length} statt ${expected} Zeilen`)
  if (new Set(rows.map((r) => r.code)).size !== rows.length) throw new Error('Doppelte Codes')
  return rows
}
