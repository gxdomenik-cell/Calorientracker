import { ArrowLeftRight, Minus, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { switchProduct } from '../lib/draft.ts'
import { grams, int, NA } from '../lib/format.ts'
import { iconFor, looksWrong, portion, type Total, total } from '../lib/nutrition.ts'
import type { Item, Product, Source } from '../lib/types.ts'
import { FoodPicture, Picture } from './Picture.tsx'
import { Donut } from './Rings.tsx'
import { NumberInput, Segments, Sheet, useCount } from './ui.tsx'

const SOURCE_NAMES: Record<Source, string> = {
  bls: 'Datenbank (BLS)', product: 'Packungsangabe', ai_estimate: 'KI-Schätzung', manual: 'Eigene Angabe',
}
const MAX_AMOUNT = 5000

function Amount({ item, onChange }: { item: Item; onChange: (amount: number) => void }) {
  const { amount, unit, name } = item
  const step = unit === 'ml' ? 50 : amount <= 30 ? 5 : 10
  const move = (dir: 1 | -1) => {
    onChange(Math.min(MAX_AMOUNT, Math.max(1, (dir > 0 ? Math.floor(amount / step) + 1 : Math.ceil(amount / step) - 1) * step)))
    navigator.vibrate?.(5)
  }
  return (
    <div className="amount">
      <button type="button" onClick={() => move(-1)} aria-label={`${name}: weniger`}><Minus size={18} strokeWidth={2.6} /></button>
      <NumberInput label={`Menge ${name}`} value={amount || null} unit={unit} onChange={(n) => onChange(n === null ? 0 : Math.min(MAX_AMOUNT, n))} />
      <button type="button" onClick={() => move(1)} aria-label={`${name}: mehr`}><Plus size={18} strokeWidth={2.6} /></button>
    </div>
  )
}

/** Kacheln mit den möglichen Sorten eines Produkts. */
function Kinds({ item, onPick, onOther }: { item: Item; onPick: (i: Item) => void; onOther: () => void }) {
  return (
    <div className="kinds" role="group" aria-label="Sorte">
      {item.choices!.map((p) => (
        <button key={p.barcode} type="button" aria-pressed={p.barcode === item.source_ref} onClick={() => onPick(switchProduct(item, p))}>
          <FoodPicture name={p.name} icon="drink" src={p.image} size={72} />
          <strong>{p.name}</strong><small>{int(p.kcal ?? 0)} kcal je 100 {p.base_unit}</small>
        </button>
      ))}
      <button type="button" className="other" onClick={onOther}><Picture name="plate" size={72} /><strong>Etwas anderes</strong></button>
    </div>
  )
}

export function ItemRow({ item, image, check, alone, onChange, onOpen, onSwitch, onReplace }: {
  item: Item; image?: string | null; check: boolean; alone: boolean; onChange: (amount: number) => void; onOpen: () => void; onSwitch: (i: Item) => void; onReplace: () => void
}) {
  const { per100: p, amount } = item
  const kcal = portion(p.kcal, amount)
  const flags = [item.source === 'ai_estimate' && 'KI-Schätzung', check && 'Menge prüfen', looksWrong(p) && 'Werte prüfen'].filter(Boolean)
  return (
    <li className={`item${alone ? ' alone' : ''}`} aria-label={item.name}>
      <button type="button" className="item-open" onClick={onOpen} aria-label={`${item.name}, Einzelheiten`}>
        <i className="food-tile"><FoodPicture name={item.name} icon={item.unit === 'ml' ? 'drink' : iconFor([item])} src={image} size={46} /></i>
        <strong>{item.name}<small>{kcal === null ? NA : `${int(kcal)} kcal`}</small>{flags.length > 0 && <small className="flag">{flags.join(', ')}</small>}</strong>
      </button>
      {item.choices && item.choices.length > 1 && !item.sure && <><h3>Welche Sorte ist es?</h3><Kinds item={item} onPick={onSwitch} onOther={onReplace} /></>}
      {p.kcal === null ? <button type="button" className="button compact" onClick={onReplace}><ArrowLeftRight size={18} />Austauschen</button>
        : alone ? <Amount item={item} onChange={onChange} />
        : <NumberInput label={`Menge ${item.name}`} value={amount || null} unit={item.unit} onChange={(n) => onChange(n === null ? 0 : Math.min(MAX_AMOUNT, n))} />}
    </li>
  )
}

export function ItemSheet({ item, image, onChange, onSwitch, onReplace, onRemove, onClose }: {
  item: Item; image?: string | null; onChange: (amount: number) => void; onSwitch: (i: Item) => void; onReplace: () => void; onRemove: () => void; onClose: () => void
}) {
  const [whole] = useState(item.amount)
  const { per100: p, amount, unit, range } = item
  const values = [['Kalorien', p.kcal, 'kcal'], ['Eiweiß', p.protein, 'g'], ['Kohlenhydrate', p.carbs, 'g'], ['Fett', p.fat, 'g'], ['Zucker', p.sugar, 'g'], ['Salz', p.salt, 'g']] as const
  const size = [['half', whole / 2], ['whole', whole], ['double', whole * 2]] as const
  return (
    <Sheet title={item.name} onClose={onClose}>
      <div className="unknown"><FoodPicture name={item.name} src={image} size={112} />
        <ul className="value-list">{values.map(([n, v, u]) => {
          const part = portion(v, amount)
          return <li key={n}><span>{n}</span><b>{part === null ? NA : u === 'kcal' ? `${int(part)} kcal` : grams(total([part]), 1)}</b></li>
        })}</ul>
      </div>
      <Amount item={item} onChange={onChange} />
      {whole > 1 && whole * 2 <= MAX_AMOUNT && <Segments label="Portion" value={size.find(([, n]) => Math.round(n) === amount)?.[0] ?? ('' as 'half')} options={[['half', 'Halb'], ['whole', 'Ganz'], ['double', 'Doppelt']]}
        onChange={(v) => onChange(Math.max(1, Math.round(size.find(([k]) => k === v)![1])))} />}
      <p className="source">{SOURCE_NAMES[item.source]}{range && range[0] < range[1] && `, geschätzt ${int(range[0])} bis ${int(range[1])} ${unit}`}</p>
      {item.choices && item.choices.length > 1 && <Kinds item={item} onPick={onSwitch} onOther={onReplace} />}
      <div className="pair">
        <button type="button" className="button quiet" onClick={onReplace}><ArrowLeftRight size={19} />Austauschen</button>
        <button type="button" className="button quiet" onClick={onRemove}><Trash2 size={19} />Löschen</button>
      </div>
    </Sheet>
  )
}

/** Packungsbild einer Zutat, falls es eins gibt. */
export const imageOf = (i: Item, products?: Product[]) =>
  i.image ?? (i.source === 'product' && i.source_ref ? products?.find((p) => p.barcode === i.source_ref)?.image_url : null)

/** Ring mit Kalorien und daneben die drei Nährstoffe. */
export function Sum({ kcal, protein, carbs, fat }: Record<'kcal' | 'protein' | 'carbs' | 'fat', Total>) {
  const shown = useCount(kcal.value)
  return (
    <div className="sum">
      <Donut protein={protein.value} carbs={carbs.value} fat={fat.value}><strong>{int(shown)}</strong><span>kcal</span></Donut>
      <ul className="legend" aria-label="Summe">
        {([['protein', 'Eiweiß', protein], ['carbs', 'Kohlenhydrate', carbs], ['fat', 'Fett', fat]] as const).map(([key, name, value]) => <li key={key} className={key}><strong>{grams(value)}</strong><span>{name}</span></li>)}
      </ul>
    </div>
  )
}
