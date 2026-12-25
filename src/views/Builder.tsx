import { Minus, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useData } from '../app.tsx'
import { KitStage } from '../components/KitStage.tsx'
import { Picture } from '../components/Picture.tsx'
import { Loading, Notice, PageHeader, useCount } from '../components/ui.tsx'
import { KITS } from '../data/kit.ts'
import { loadKit } from '../lib/api.ts'
import { newDraft, setDraft } from '../lib/draft.ts'
import { int } from '../lib/format.ts'
import { itemsKcal, kitItems, kitName, kitOf, partGrams } from '../lib/kit.ts'
import { portion } from '../lib/nutrition.ts'
import { go, type Target } from '../lib/router.ts'

/** Mehr als vier Portionen einer Zutat liegen auf keinem Döner. */
const MOST = 4
interface Built { base: number; chosen: string[] }
/** Bleibt im Arbeitsspeicher, damit Zurück aus der Prüfansicht nichts wegwirft. */
let built: Record<string, Built> = {}
let last: string | null = null
export const clearBuilt = () => { built = {}; last = null }

export function Builder({ target, start }: { target: Target; start: string | null }) {
  const [id, setId] = useState(kitOf(start ?? last).id)
  const kit = kitOf(id)
  last = id
  const [all, setAll] = useState(built)
  const { base: index, chosen } = all[id] ?? { base: 0, chosen: [...kit.start] }
  const change = (next: Partial<Built>) => setAll((a) => (built = { ...a, [id]: { base: index, chosen, ...next } }))
  const base = kit.bases[index]
  const foods = useData('kit', loadKit)
  const items = kitItems(kit, base, chosen, foods.data ?? [])
  const sum = itemsKcal(items)
  const shown = useCount(sum.value)
  const less = (name: string) => { const last = chosen.lastIndexOf(name); change({ chosen: chosen.filter((_, i) => i !== last) }); navigator.vibrate?.(4) }

  return (
    <main className="page sub builder has-bar">
      <PageHeader title="Baukasten" fallback="/heute">
        <button type="button" className="round-button" aria-label="Von vorn" onClick={() => change({ chosen: [] })} disabled={chosen.length === 0}><RotateCcw size={21} strokeWidth={2.4} /></button>
      </PageHeader>
      <div className="card meal-tabs" role="group" aria-label="Was möchtest du bauen?">
        {KITS.map((k) => <button key={k.id} type="button" aria-pressed={k === kit} onClick={() => setId(k.id)}><Picture name={k.picture} size={40} /><span>{k.name}</span></button>)}
      </div>
      <div className="built-place">
        <section className="card built" aria-label={kitName(kit, base)}>
          <KitStage key={id} kit={kit} base={base} chosen={chosen} />
          <p className="built-kcal" aria-live="polite"><strong>{int(shown)}</strong> kcal</p>
        </section>
      </div>
      {foods.error && <Notice onRetry={foods.retry}>{foods.error}</Notice>}
      {!foods.data && !foods.error && <Loading text="Lädt …" />}
      {foods.data && <>
        <div className="shops bases" role="group" aria-label="Unterlage">
          {kit.bases.map((b, i) => <button key={b.name} type="button" aria-pressed={i === index} onClick={() => change({ base: i })}>{b.name}</button>)}
        </div>
        {kit.groups.map(([title, parts]) => (
          <section key={id + title} aria-label={title}>
            <div className="list-head"><h2>{title}</h2></div>
            <div className="bakes">
              {parts.map((part) => {
                const [name, code, , , picture] = part, n = chosen.filter((c) => c === name).length, grams = partGrams(part, base)
                const one = kitItems(kit, base, [name], foods.data!).find((i) => i.source_ref === code && i.name === name)
                return (
                  <div key={name} className={`bake${n ? ' in' : ''}`}>
                    <button type="button" aria-label={`${name}${n ? `, ${n} mal` : ''} dazu`} onClick={() => { if (n < MOST) { change({ chosen: [...chosen, name] }); navigator.vibrate?.(8) } }}>
                      <Picture name={picture} size={62} /><strong>{name}</strong><small>{one ? `${int(portion(one.per100.kcal, grams) ?? 0)} kcal` : 'k. A.'}</small>
                    </button>
                    {n > 0 && <><b key={n} aria-hidden="true">{n}</b><button type="button" className="less" aria-label={`${name}: einmal weniger`} onClick={() => less(name)}><Minus size={18} strokeWidth={2.8} /></button></>}
                  </div>
                )
              })}
            </div>
          </section>
        ))}
      </>}
      <div className="action-bar">
        <button type="button" className="button" disabled={items.length === 0} onClick={() => { setDraft(newDraft(target, items, kitName(kit, base), 'fastfood')); go('/mahlzeit') }}>Eintragen</button>
      </div>
    </main>
  )
}
