// Fotografierte Speisekarte: welche Gerichte passen heute noch?
import type { MenuScan } from './api.ts'
import { itemsFromScan } from './draft.ts'
import { iconFor, portion, total, type Total, whole } from './nutrition.ts'
import type { Icon, Item } from './types.ts'

export interface MenuDish { id: string; name: string; icon: Icon; items: Item[]; kcal: number; protein: Total; carbs: Total; fat: Total; estimated: boolean }

/** Die zuletzt gelesene Karte. Lebt nur im Arbeitsspeicher, das Foto selbst wird gar nicht aufgehoben. */
let current: MenuDish[] | null = null
export const getMenu = () => current
export const setMenu = (m: MenuDish[] | null) => { current = m }

/** Die KI liest Namen und schätzt Mengen, gerechnet wird hier. Ohne Kalorien lässt sich nichts vergleichen, solche Gerichte fallen weg. */
export const dishesOf = (scan: MenuScan): MenuDish[] => scan.dishes.flatMap((d, i) => {
  const items = itemsFromScan(d)
  const sum = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => total(items.map((item) => portion(item.per100[k], whole(item))))
  const kcal = sum('kcal')
  if (!kcal.known || kcal.missing) return []
  return [{ id: `${i}`, name: d.name, icon: iconFor(items), items, kcal: kcal.value, protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat'), estimated: items.some((item) => item.source === 'ai_estimate') }]
})

/** Ein paar Kalorien mehr oder weniger sagt eine Schätzung ohnehin nicht. */
const SLACK = 25
/** rest: was heute noch offen ist, null ohne Tagesziel. */
export function sortMenu(dishes: MenuDish[], rest: number | null) {
  const all = [...dishes].sort((a, b) => a.kcal - b.kcal)
  if (rest === null) return { fits: all, over: [] as MenuDish[] }
  const fits = all.filter((d) => d.kcal <= rest + SLACK)
  return { fits, over: all.filter((d) => d.kcal > rest + SLACK) }
}
/** Schätzungen auf Zehner gerundet, alles andere täuscht Genauigkeit vor. */
export const about = (kcal: number) => Math.round(kcal / 10) * 10
