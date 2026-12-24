import { ArrowLeftRight, Minus, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { switchProduct } from '../lib/draft.ts'
import { grams, int, NA } from '../lib/format.ts'
import { iconFor, looksWrong, portion, type Total, total, whole } from '../lib/nutrition.ts'
import type { Item, Product, Source } from '../lib/types.ts'
import { FoodPicture, Picture } from './Picture.tsx'
import { Donut } from './Rings.tsx'
import { NumberInput, Segments, Sheet, useCount } from './ui.tsx'

const SOURCE_NAMES: Record<Source, string> = {
  bls: 'Datenbank (BLS)', product: 'Packungsangabe', ai_estimate: 'KI-Schätzung', manual: 'Eigene Angabe',
}
const MAX_AMOUNT = 5000
const MAX_PIECES = 99

/** Ein Tipp ist ein Schritt, gedrückt halten zählt weiter. */
function useHold(step: () => void) {
  const latest = useRef(step)
  latest.current = step
  const timer = useRef(0)
  const held = useRef(false)
  const stop = () => clearTimeout(timer.current)
  useEffect(() => stop, [])
  const again = () => { held.current = true; latest.current(); timer.current = window.setTimeout(again, 90) }
  return {
    onPointerDown: () => { stop(); held.current = false; timer.current = window.setTimeout(again, 420) },
    onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    // detail 0: ausgelöst mit der Tastatur
    onClick: (e: React.MouseEvent) => { if (!held.current || e.detail === 0) latest.current(); held.current = false },
  }
}

function Dial({ label, less, more, value, unit, onStep, onType }: { label: string; less: string; more: string; value: number; unit: string; onStep: (dir: 1 | -1) => void; onType: (n: number) => void }) {
  const move = (dir: 1 | -1) => { onStep(dir); navigator.vibrate?.(5) }
  const [down, up] = [useHold(() => move(-1)), useHold(() => move(1))]
  return (
    <div className="amount">
      <button type="button" {...down} aria-label={less}><Minus size={18} strokeWidth={2.6} /></button>
      <NumberInput label={label} value={value || null} unit={unit} onChange={(n) => onType(n ?? 0)} />
      <button type="button" {...up} aria-label={more}><Plus size={18} strokeWidth={2.6} /></button>
    </div>
  )
}

function Amount({ item, onChange }: { item: Item; onChange: (amount: number) => void }) {
  const { amount, unit, name } = item
  const step = unit === 'ml' ? 50 : amount <= 30 ? 5 : 10
  const move = (dir: 1 | -1) => {
    onChange(Math.min(MAX_AMOUNT, Math.max(1, (dir > 0 ? Math.floor(amount / step) + 1 : Math.ceil(amount / step) - 1) * step)))
  }
  return <Dial label={`Menge ${name}`} less={`${name}: weniger`} more={`${name}: mehr`} value={amount} unit={unit} onStep={move} onType={(n) => onChange(Math.min(MAX_AMOUNT, n))} />
}

/** Wie oft: 20 mal 500 ml. */
function Pieces({ item: { name, pieces = 1 }, onChange }: { item: Item; onChange: (pieces: number) => void }) {
  return <Dial label={`Anzahl ${name}`} less={`${name}: einmal weniger`} more={`${name}: einmal mehr`} value={pieces} unit="mal"
    onStep={(dir) => onChange(Math.min(MAX_PIECES, Math.max(1, pieces + dir)))} onType={(n) => onChange(Math.min(MAX_PIECES, n > 0 ? Math.max(1, Math.round(n)) : 0))} />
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

export function ItemRow({ item, image, check, alone, onChange, onPieces, onOpen, onSwitch, onReplace }: {
  item: Item; image?: string | null; check: boolean; alone: boolean; onChange: (amount: number) => void; onPieces?: (pieces: number) => void; onOpen: () => void; onSwitch: (i: Item) => void; onReplace: () => void
}) {
  const { per100: p, amount, pieces = 1 } = item
  const kcal = portion(p.kcal, whole(item))
  const flags = [item.source === 'ai_estimate' && 'KI-Schätzung', check && 'Menge prüfen', looksWrong(p) && 'Werte prüfen'].filter(Boolean)
  return (
    <li className={`item${alone ? ' alone' : ''}`} aria-label={item.name}>
      <button type="button" className="item-open" onClick={onOpen} aria-label={`${item.name}, Einzelheiten`}>
        <i className="food-tile"><FoodPicture name={item.name} icon={item.unit === 'ml' ? 'drink' : iconFor([item])} src={image} size={46} /></i>
        <strong>{!alone && pieces > 1 && `${pieces} × `}{item.name}<small>{kcal === null ? NA : `${int(kcal)} kcal`}</small>{flags.length > 0 && <small className="flag">{flags.join(', ')}</small>}</strong>
      </button>
      {item.choices && item.choices.length > 1 && !item.sure && <><h3>Welche Sorte ist es?</h3><Kinds item={item} onPick={onSwitch} onOther={onReplace} /></>}
      {p.kcal === null ? <button type="button" className="button compact" onClick={onReplace}><ArrowLeftRight size={18} />Austauschen</button>
        : alone ? <><Amount item={item} onChange={onChange} />{onPieces && <Pieces item={item} onChange={onPieces} />}</>
        : <NumberInput label={`Menge ${item.name}`} value={amount || null} unit={item.unit} onChange={(n) => onChange(n === null ? 0 : Math.min(MAX_AMOUNT, n))} />}
    </li>
  )
}

export function ItemSheet({ item, image, onChange, onPieces, onSwitch, onReplace, onRemove, onClose }: {
  item: Item; image?: string | null; onChange: (amount: number) => void; onPieces?: (pieces: number) => void; onSwitch: (i: Item) => void; onReplace: () => void; onRemove: () => void; onClose: () => void
}) {
  const [start] = useState(item.amount)
  const { per100: p, amount, unit, range } = item
  const values = [['Kalorien', p.kcal, 'kcal'], ['Eiweiß', p.protein, 'g'], ['Kohlenhydrate', p.carbs, 'g'], ['Fett', p.fat, 'g'], ['Zucker', p.sugar, 'g'], ['Salz', p.salt, 'g']] as const
  const size = [['half', start / 2], ['whole', start], ['double', start * 2]] as const
  return (
    <Sheet title={item.name} onClose={onClose}>
      <div className="unknown"><FoodPicture name={item.name} src={image} size={112} />
        <ul className="value-list">{values.map(([n, v, u]) => {
          const part = portion(v, whole(item))
          return <li key={n}><span>{n}</span><b>{part === null ? NA : u === 'kcal' ? `${int(part)} kcal` : grams(total([part]), 1)}</b></li>
        })}</ul>
      </div>
      <Amount item={item} onChange={onChange} />
      {onPieces && <Pieces item={item} onChange={onPieces} />}
      {start > 1 && start * 2 <= MAX_AMOUNT && <Segments label="Portion" value={size.find(([, n]) => Math.round(n) === amount)?.[0] ?? ('' as 'half')} options={[['half', 'Halb'], ['whole', 'Ganz'], ['double', 'Doppelt']]}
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
