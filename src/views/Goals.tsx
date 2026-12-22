import { useState } from 'react'
import { useAction, useApp } from '../app.tsx'
import { NumberInput, PageHeader } from '../components/ui.tsx'
import { AppError, saveSettings } from '../lib/api.ts'
import { back } from '../lib/router.ts'

const FIELDS = [['goal_kcal', 'Kalorien', 'kcal', 20000], ['goal_protein', 'Eiweiß', 'g', 2000], ['goal_carbs', 'Kohlenhydrate', 'g', 2000], ['goal_fat', 'Fett', 'g', 2000]] as const

export function Goals() {
  const { user, settings, setSettings, toast } = useApp()
  const [goals, setGoals] = useState(settings)
  const { busy, error, run } = useAction()
  return (
    <main className="page sub-page">
      <PageHeader title="Ziele" />
      <p className="muted">Trag deine eigenen Tagesziele ein. Leere Felder heißen: kein Ziel.</p>
      <form className="card form" onSubmit={(e) => {
        e.preventDefault()
        run(async () => {
          const values = Object.fromEntries(FIELDS.map(([key]) => [key, goals[key] ? Math.round(goals[key]!) : null]))
          for (const [key, name, unit, max] of FIELDS)
            if ((values[key] ?? 1) > max || values[key] === 0) throw new AppError('goal', `Bitte prüfe das Ziel für ${name} (höchstens ${max.toLocaleString('de-DE')} ${unit}).`)
          await saveSettings(user, values)
          setSettings({ ...settings, ...values })
          toast('Ziele gespeichert')
          back()
        })
      }}>
        <div className="number-grid">
          {FIELDS.map(([key, name, unit]) => (
            <label key={key}><span>{name}</span><NumberInput value={goals[key]} unit={unit} placeholder="kein Ziel" onChange={(v) => setGoals((g) => ({ ...g, [key]: v }))} /></label>
          ))}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="button" disabled={busy}>Speichern</button>
      </form>
    </main>
  )
}
