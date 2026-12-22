import { useState } from 'react'
import { looksWrong } from '../lib/nutrition.ts'
import { type Nutrient, NUTRIENTS, type ProductInput } from '../lib/types.ts'
import { Field, NumberInput } from './ui.tsx'

const LABELS: Record<Nutrient, string> = {
  kcal: 'Kalorien', protein: 'Eiweiß', carbs: 'Kohlenhydrate', fat: 'Fett', sugar: 'davon Zucker', fiber: 'Ballaststoffe',
  sat_fat: 'davon gesättigtes Fett', salt: 'Salz',
}
const ORDER: Nutrient[] = ['kcal', 'fat', 'sat_fat', 'carbs', 'sugar', 'fiber', 'protein', 'salt']

export function ProductForm({ initial, action, onSubmit }: { initial: ProductInput; action: string; onSubmit: (p: ProductInput) => void }) {
  const [p, setP] = useState(initial)
  const [tried, setTried] = useState(false)
  const set = (patch: Partial<ProductInput>) => setP((old) => ({ ...old, ...patch }))
  const tooBig = NUTRIENTS.some((k) => (p[k] ?? 0) > (k === 'kcal' ? 900 : 100))
  const problem = !p.name.trim() ? 'Bitte gib einen Namen ein.'
    : p.kcal === null ? 'Bitte trage die Kalorien ein.'
    : tooBig ? 'Ein Wert ist zu hoch. Bitte trage die Werte je 100 ein.' : null

  return (
    <form className="card form" onSubmit={(e) => {
      e.preventDefault()
      setTried(true)
      if (!problem) onSubmit({ ...p, name: p.name.trim().slice(0, 120), brand: p.brand?.trim() || null, serving: p.serving || null })
    }}>
      <Field label="Name"><input value={p.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></Field>
      <Field label="Marke (freiwillig)"><input value={p.brand ?? ''} maxLength={80} onChange={(e) => set({ brand: e.target.value })} /></Field>
      <fieldset className="chips">
        <legend>Werte gelten je</legend>
        {(['g', 'ml'] as const).map((u) => (
          <button key={u} type="button" aria-pressed={p.base_unit === u} onClick={() => set({ base_unit: u })}>100 {u}</button>
        ))}
      </fieldset>
      <div className="number-grid">
        {ORDER.map((k) => (
          <label key={k} className={k === 'sat_fat' || k === 'sugar' ? 'sub' : ''}>
            <span>{LABELS[k]}</span>
            <NumberInput value={p[k]} onChange={(v) => set({ [k]: v })} unit={k === 'kcal' ? 'kcal' : 'g'} placeholder="k. A." />
          </label>
        ))}
        <label><span>Portion (freiwillig)</span><NumberInput value={p.serving} onChange={(serving) => set({ serving })} unit={p.base_unit} /></label>
      </div>
      <p className="muted">Was nicht auf der Packung steht, bleibt leer.</p>
      {looksWrong(p) && <p className="hint" role="status">Werte bitte prüfen: Kalorien und Nährstoffe passen nicht gut zusammen.</p>}
      {tried && problem && <p className="error" role="alert">{problem}</p>}
      <button type="submit" className="button">{action}</button>
    </form>
  )
}
