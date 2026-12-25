import { useMemo } from 'react'
import { useData } from '../app.tsx'
import { CaffeineTile } from '../components/Caffeine.tsx'
import { Counter } from '../components/Counter.tsx'
import { Water } from '../components/Daily.tsx'
import { loadDaily, loadDrinks, loadEntries } from '../lib/api.ts'
import { caffeine, caffeineOf } from '../lib/caffeine.ts'
import { addDays, today, weekStart } from '../lib/dates.ts'
import { DRINK_GROUPS, allDrinks } from '../lib/drinks.ts'
import { fluidOf } from '../lib/fluid.ts'
import { total } from '../lib/nutrition.ts'
import type { Target } from '../lib/router.ts'

/** Getränke zum Antippen. Oben zählen Wasser und Koffein mit, auch was noch nicht eingetragen ist. */
export function Drinks({ target }: { target: Target }) {
  const day = target.day ?? today(), start = weekStart(day)
  const foods = useData('drinks', loadDrinks)
  const daily = useData(`daily:${start}`, () => loadDaily(start, addDays(start, 6)))
  const week = useData(`week:${start}`, () => loadEntries(start, addDays(start, 6)))
  const entries = (week.data ?? []).filter((e) => e.day === day)
  const had = caffeineOf(entries)
  const tabs = useMemo(() => {
    const pieces = allDrinks(foods.data ?? [])
    return DRINK_GROUPS.map((group) => ({ id: group, label: group, pieces: pieces.filter((p) => p.group === group) }))
  }, [foods.data])
  return (
    <Counter title="Getränke" target={target} tabs={tabs} data={{ ready: foods.data !== undefined, error: foods.error, retry: foods.retry }}
      top={(chosen) => {
        const more = total(chosen.map(({ piece: p, count, amount }) => caffeine({ name: p.name, unit: p.unit, source: p.source, source_ref: p.ref }, amount, count)))
        return (
          <div className="tiles">
            <Water key={day} day={day} saved={daily.data && (daily.data.find((d) => d.day === day)?.water_ml ?? 0)} drunk={fluidOf(entries) + chosen.reduce((sum, c) => sum + c.count * c.amount, 0)} />
            <CaffeineTile sum={{ value: had.value + more.value, missing: had.missing || more.missing, known: true }} />
          </div>
        )
      }} />
  )
}
