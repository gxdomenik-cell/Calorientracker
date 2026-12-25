import { useMemo } from 'react'
import { useData } from '../app.tsx'
import { Counter } from '../components/Counter.tsx'
import { loadBakery } from '../lib/api.ts'
import { allPieces, SHOP_NAMES } from '../lib/bakery.ts'
import type { Target } from '../lib/router.ts'

export function Bakery({ target }: { target: Target }) {
  const foods = useData('bakery', loadBakery)
  const tabs = useMemo(() => {
    const pieces = allPieces(foods.data ?? [])
    return [undefined, ...SHOP_NAMES].map((shop) => ({ id: shop ?? 'Bäcker', label: shop ?? 'Bäcker', pieces: pieces.filter((p) => p.shop === shop) }))
  }, [foods.data])
  return <Counter title="Bäcker" target={target} tabs={tabs} data={{ ready: foods.data !== undefined, error: foods.error, retry: foods.retry }} />
}
