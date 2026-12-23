// Liest products.tsv: Tabulator als Trenner, Dezimalpunkt, leere Felder bleiben null.
export const PRODUCT_COLUMNS = ['barcode', 'name', 'brand', 'unit', 'size', 'serving', 'kcal', 'protein', 'carbs', 'fat', 'sugar', 'fiber', 'sat_fat', 'salt', 'rank', 'tags', 'image'] as const
export const EXPECTED_PRODUCTS = 40_000
const NUMBERS = new Set<string>(['size', 'serving', 'kcal', 'protein', 'carbs', 'fat', 'sugar', 'fiber', 'sat_fat', 'salt', 'rank'])

export interface CatalogRow {
  barcode: string; name: string; brand: string | null; base_unit: 'g' | 'ml'; size: number | null; serving: number | null
  kcal: number; protein: number | null; carbs: number | null; fat: number | null; sugar: number | null; fiber: number | null; sat_fat: number | null; salt: number | null
  rank: number; tags: string; image: string | null
}

/** Aus "front_de.3" wird die ganze Adresse des Packungsbilds. */
const imageUrl = (barcode: string, image: string) =>
  `https://images.openfoodfacts.org/images/products/${barcode.padStart(13, '0').replace(/^(...)(...)(...)(.*)$/, '$1/$2/$3/$4')}/${image}.200.jpg`

export function parseProducts(text: string, expected = EXPECTED_PRODUCTS): CatalogRow[] {
  const [head, ...lines] = text.trimEnd().split('\n')
  if (head !== PRODUCT_COLUMNS.join('\t')) throw new Error('Spalten stimmen nicht')
  if (lines.length !== expected) throw new Error(`${lines.length} statt ${expected} Zeilen`)
  return lines.map((line, n) => {
    const cells = line.split('\t')
    const row: Record<string, string | number | null> = {}
    PRODUCT_COLUMNS.forEach((key, i) => {
      const cell = cells[i]
      row[key] = cell === '' ? null : NUMBERS.has(key) ? Number(cell) : cell
      if (typeof row[key] === 'number' && !((row[key] as number) >= 0)) throw new Error(`Zeile ${n + 2} ist fehlerhaft`)
    })
    const { unit, image, tags, ...rest } = row
    if (cells.length !== PRODUCT_COLUMNS.length || !/^\d{8,14}$/.test(cells[0]) || !rest.name || rest.kcal === null || (unit !== 'g' && unit !== 'ml')) throw new Error(`Zeile ${n + 2} ist fehlerhaft`)
    return { ...rest, base_unit: unit, tags: tags ?? '', image: image ? imageUrl(cells[0], String(image)) : null } as unknown as CatalogRow
  })
}
