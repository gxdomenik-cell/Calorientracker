import { ArrowRight, Calculator, Check } from 'lucide-react'
import { useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { loadWeights, saveSettings } from '../lib/api.ts'
import { addDays, dateShort, today } from '../lib/dates.ts'
import { dec, int } from '../lib/format.ts'
import { type Body, isFull, PACES, plan, targetRange, tooThin } from '../lib/plan.ts'
import { go } from '../lib/router.ts'
import type { Settings } from '../lib/types.ts'
import { Picture } from './Picture.tsx'
import { Agree, NumberInput, Sheet, useCount } from './ui.tsx'

const MACROS = [['Eiweiß', 'protein', 'friedegg'], ['Kohlenhydrate', 'carbs', 'bread'], ['Fett', 'fat', 'avocado']] as const

/** Einmalige Frage nach dem Wunschgewicht, sobald ask_target in kz_settings gesetzt ist. Es gelten dieselben Grenzen wie bei den Startfragen. */
export function AskTarget({ onClose }: { onClose: () => void }) {
  const { user, settings, setSettings, toast } = useApp()
  const weight = useData('weights', loadWeights).data?.at(-1)?.weight_kg ?? settings.weight_kg
  const [target, setTarget] = useState(settings.target_kg)
  const [agreed, setAgreed] = useState(false)
  const { busy, error, setError, run } = useAction()

  const goal = settings.goal_type
  const paces = goal ? PACES[goal] : []
  const body: Body = { ...settings, weight_kg: weight, target_kg: target, pace: paces.includes(settings.pace ?? -1) ? settings.pace : paces[1] ?? null }
  const [low, high] = targetRange(body)
  const fits = target !== null && target >= low && target <= high
  // Ohne Wunschgewicht oder bei Untergewicht führen die Startfragen weiter
  const ready = isFull(body) && goal !== 'maintain' && !tooThin(body) ? plan(body, Number(today().slice(0, 4))) : null
  const shown = useCount(ready?.kcal ?? 0)

  const answer = (values: Partial<Settings>, then: () => void) => run(async () => {
    const row = { ...values, ask_target: false }
    await saveSettings(user, row)
    setSettings({ ...settings, ...row })
    onClose()
    then()
  })
  const save = () => {
    if (!fits) return setError(`Bitte gib ${dec(low)} bis ${dec(high)} kg ein.`)
    if (ready!.unhealthy && !agreed) return setError('Bitte bestätige das zuerst.')
    const { kcal, protein, carbs, fat } = ready!
    answer({ weight_kg: weight, target_kg: target, pace: body.pace, goal_kcal: kcal, goal_protein: protein, goal_carbs: carbs, goal_fat: fat }, () => toast('Ziel gespeichert'))
  }

  return (
    <Sheet title="Passt dein Ziel noch?" onClose={onClose}>
      {ready ? <form className="ask-target" onSubmit={(e) => { e.preventDefault(); save() }}>
        <div className="from-to">
          <p><small>Jetzt</small><strong>{dec(weight)} kg</strong></p>
          <ArrowRight size={26} strokeWidth={2.6} aria-hidden="true" />
          <label><small>Wunschgewicht</small><NumberInput value={target} unit="kg" onChange={(n) => { setError(null); setAgreed(false); setTarget(n && Math.round(n * 10) / 10) }} /></label>
        </div>
        <section className={`new-goal${fits ? '' : ' open'}`} aria-label="Neues Tagesziel" aria-hidden={!fits}>
          <p><strong>{int(shown)}</strong> kcal am Tag{settings.goal_kcal !== null && settings.goal_kcal !== ready.kcal && <small>bisher {int(settings.goal_kcal)}</small>}</p>
          <ul>{MACROS.map(([name, key, picture]) => <li key={key}><Picture name={picture} size={38} /><b>{int(ready[key])} g</b><small>{name}</small></li>)}</ul>
          {ready.weeks && <p className="until">{dec(target)} kg bis <b>{dateShort(addDays(today(), ready.weeks * 7))}</b></p>}
        </section>
        {fits && ready.unhealthy && <Agree checked={agreed} onChange={(on) => { setAgreed(on); setError(null) }} />}
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="button" disabled={busy}><Check size={21} strokeWidth={2.6} />Speichern</button>
      </form> : <>
        <Picture name="balance" size={112} />
        {error && <p className="error" role="alert">{error}</p>}
        <button type="button" className="button" disabled={busy} onClick={() => answer({}, () => go('/start'))}><Calculator size={20} />Neu berechnen</button>
      </>}
      <button type="button" className="button quiet" disabled={busy} onClick={() => answer({}, () => {})}>Passt so</button>
    </Sheet>
  )
}
