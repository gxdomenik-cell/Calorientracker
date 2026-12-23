import { Clock, PencilLine } from 'lucide-react'
import { useState } from 'react'
import { useData } from '../app.tsx'
import { Still, useDishes } from '../components/Dishes.tsx'
import { imageOf, Sum } from '../components/Items.tsx'
import { FoodPicture } from '../components/Picture.tsx'
import { Loading, Notice, NumberInput, PageHeader, Segments, Stepper } from '../components/ui.tsx'
import { loadProducts } from '../lib/api.ts'
import { type Dish, dishWeight, perPortion, pieceText, portionText, scaled, servingOf } from '../lib/dishes.ts'
import { newDraft, setDraft } from '../lib/draft.ts'
import { dec, int } from '../lib/format.ts'
import { iconFor, type Total } from '../lib/nutrition.ts'
import { go, type Target, targetQuery } from '../lib/router.ts'

const SIZES = [['0.5', '½'], ['1', '1'], ['1.5', '1½'], ['2', '2']] as const
type Size = (typeof SIZES)[number][0]
const MAX_PORTIONS = 20

function Details({ dish, target, start }: { dish: Dish; target: Target; start: string | null }) {
  // Gegessen: eine Portionsgröße oder genaue Gramm
  const [eaten, setEaten] = useState<{ size: Size } | { grams: number | null }>({ size: SIZES.find(([v]) => v === start)?.[0] ?? '1' })
  const [cook, setCook] = useState(dish.portions)
  const [weighed, setWeighed] = useState<number | null>()
  const products = useData('products', loadProducts)
  const one = perPortion(dish)
  const whole = weighed === undefined ? Math.round((dishWeight(dish) * cook) / dish.portions) : weighed
  const size = 'size' in eaten ? eaten.size : null
  const gramsEaten = 'grams' in eaten ? eaten.grams : whole && Math.round((whole * Number(size)) / cook)
  const portions = 'size' in eaten ? Number(size) : whole && eaten.grams ? (eaten.grams * cook) / whole : 0
  const ready = portions > 0 && portions <= MAX_PORTIONS
  const of = (t: Total): Total => ({ ...t, value: t.value * portions })
  const enter = () => {
    setDraft(newDraft(target, servingOf(dish, portions), dish.name, dish.icon))
    go('/mahlzeit')
  }
  return (
    <main className="page sub recipe has-bar">
      <PageHeader title="Rezept" fallback="/rezepte">
        <a className="round-button" href={`#/rezept/${dish.id}/aendern${targetQuery(target)}`} aria-label={dish.own ? 'Rezept ändern' : 'Als eigenes Rezept anpassen'}><PencilLine size={21} strokeWidth={2.3} /></a>
      </PageHeader>
      <div className="recipe-hero"><Still dish={dish} size={132} parts={4} /></div>
      <div className="recipe-name"><h2>{dish.name}</h2>{dish.minutes !== null && <span className="pill"><Clock size={18} strokeWidth={2.4} aria-hidden="true" />{dish.minutes} min</span>}</div>
      <section className="card serving">
        <Sum kcal={of(one.kcal)} protein={of(one.protein)} carbs={of(one.carbs)} fat={of(one.fat)} />
        <label className="weigh"><strong>Gegessen<small>Gramm oder Portionen</small></strong><NumberInput label="Gegessen in Gramm" unit="g" placeholder="0" value={gramsEaten} onChange={(grams) => setEaten({ grams })} /></label>
        <Segments label="Portionen" value={size} options={SIZES} onChange={(v) => setEaten({ size: v })} />
        <label className="weigh whole"><span>Ganzes Gericht<small>{weighed ? 'fertig gewogen' : dish.own && dish.cooked ? 'wie im Rezept' : 'geschätzt'}</small></span>
          <NumberInput label="Ganzes Gericht in Gramm" unit="g" placeholder="0" value={whole} onChange={setWeighed} /></label>
      </section>
      <section className="card ingredients" aria-label="Zutaten">
        <div className="list-head"><h2>Zutaten</h2><Stepper label="Zutaten für" text={portionText(cook)} value={cook} max={MAX_PORTIONS} onChange={setCook} /></div>
        <ul>{dish.items.map((i, n) => {
          const amount = scaled(i.amount, cook / dish.portions)
          const pieces = pieceText(amount, i.piece)
          return (
            <li key={n}>
              <i className="food-tile"><FoodPicture name={i.name} icon={i.unit === 'ml' ? 'drink' : iconFor([i])} src={imageOf({ ...i, key: '' }, products.data)} size={34} /></i>
              <span>{i.name}</span><b>{dec(amount)} {i.unit}{pieces && <small>{pieces}</small>}</b>
            </li>
          )
        })}</ul>
      </section>
      {dish.steps.length > 0 && <section className="card steps"><h2>Zubereitung</h2>
        <ol>{dish.steps.map((s, n) => <li key={n}>{s}</li>)}</ol></section>}
      <div className="action-bar"><button type="button" className="button" disabled={!ready} onClick={enter}>{size ? portionText(portions) : `${int(gramsEaten ?? 0)} g`} eintragen</button></div>
    </main>
  )
}

export function Recipe({ id, target, portion }: { id: string; target: Target; portion: string | null }) {
  const { dishes, ready, error, retry } = useDishes()
  const dish = dishes.find((d) => d.id === id)
  if (dish) return <Details dish={dish} target={target} start={portion} />
  return (
    <main className="page sub">
      <PageHeader title="Rezept" fallback="/rezepte" />
      {error ? <Notice onRetry={retry}>{error}</Notice> : ready ? <p className="empty">Dieses Rezept gibt es nicht mehr.</p> : <Loading text="Lädt …" />}
    </main>
  )
}
