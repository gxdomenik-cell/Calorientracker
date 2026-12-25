import { ChevronRight } from 'lucide-react'
import { useMemo } from 'react'
import { useData } from '../app.tsx'
import { Counter } from '../components/Counter.tsx'
import { Picture } from '../components/Picture.tsx'
import { loadSnacks } from '../lib/api.ts'
import { type Target, targetQuery } from '../lib/router.ts'
import { allSnacks, CHAIN_NAMES } from '../lib/snacks.ts'

export function Snacks({ target }: { target: Target }) {
  const foods = useData('snacks', loadSnacks)
  const tabs = useMemo(() => { const all = allSnacks(foods.data ?? []); return [{
    id: 'Imbiss', label: 'Imbiss', pieces: all.filter((p) => !p.shop),
    note: <a className="card kit-link" href={`#/baukasten${targetQuery(target)}`}><Picture name="doner" size={46} /><Picture name="doppelburger" size={46} /><Picture name="pizza" size={46} /><strong>Selbst zusammenbauen</strong><ChevronRight size={22} /></a>,
  }, ...CHAIN_NAMES.map((shop) => ({ id: shop, label: shop, pieces: all.filter((p) => p.shop === shop) }))] }, [foods.data, target.day, target.meal])
  return <Counter title="Imbiss" target={target} tabs={tabs} data={{ ready: foods.data !== undefined, error: foods.error, retry: foods.retry }} />
}
