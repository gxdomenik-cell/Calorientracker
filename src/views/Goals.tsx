import { Calculator } from 'lucide-react'
import { useState } from 'react'
import { useAction, useApp } from '../app.tsx'
import { Picture } from '../components/Picture.tsx'
import { NumberInput, PageHeader } from '../components/ui.tsx'
import { AppError, saveSettings } from '../lib/api.ts'
import { dec } from '../lib/format.ts'
import { back } from '../lib/router.ts'
import { GOAL_NAMES } from './Setup.tsx'

const FIELDS = [['goal_kcal', 'Kalorien', 'kcal', 20000, 'plate'], ['goal_protein', 'Eiweiß', 'g', 2000, 'friedegg'], ['goal_carbs', 'Kohlenhydrate', 'g', 2000, 'bread'], ['goal_fat', 'Fett', 'g', 2000, 'avocado']] as const

export function Goals() {
  const { user, settings, setSettings, toast } = useApp()
  const [goals, setGoals] = useState(settings)
  const { busy, error, run } = useAction()
  const type = settings.goal_type && GOAL_NAMES[settings.goal_type]
  return (
    <main className="page sub">
      <PageHeader title="Mein Ziel" />
      {type && <div className="goal-card"><Picture name={type.picture} size={76} /><p><strong>{type.name}</strong>
        <span>{dec(settings.weight_kg)}{settings.target_kg !== null && ` → ${dec(settings.target_kg)}`} kg</span></p></div>}
      <a className="button quiet" href="#/start"><Calculator size={20} />{type ? 'Neu berechnen' : 'Berechnen lassen'}</a>
      <form className="form" onSubmit={(e) => {
        e.preventDefault()
        run(async () => {
          const values = Object.fromEntries(FIELDS.map(([key]) => [key, goals[key] ? Math.round(goals[key]!) : null]))
          for (const [key, name, unit, max] of FIELDS)
            if ((values[key] ?? 1) > max || values[key] === 0) throw new AppError('goal', `Bitte prüfe das Ziel für ${name} (höchstens ${max.toLocaleString('de-DE')} ${unit}).`)
          await saveSettings(user, values)
          setSettings({ ...settings, ...values })
          toast('Gespeichert')
          back()
        })
      }}>
        <div className="goal-fields">
          {FIELDS.map(([key, name, unit, , pic]) => (
            <label key={key}><Picture name={pic} size={40} /><span>{name}</span><NumberInput value={goals[key]} unit={unit} placeholder="–" onChange={(v) => setGoals((g) => ({ ...g, [key]: v }))} /></label>
          ))}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {FIELDS.some(([key]) => goals[key] !== settings[key]) && <button type="submit" className="button" disabled={busy}>Speichern</button>}
      </form>
    </main>
  )
}
