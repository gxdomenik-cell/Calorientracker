import { Check, ChevronLeft, Mars, NonBinary, Venus } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { useAction, useApp } from '../app.tsx'
import { Picture } from '../components/Picture.tsx'
import { Ruler } from '../components/Ruler.tsx'
import { NumberInput, Panda, useCount } from '../components/ui.tsx'
import { AppError, cache, saveDaily, saveSettings } from '../lib/api.ts'
import { addDays, dateShort, today } from '../lib/dates.ts'
import { dec, int } from '../lib/format.ts'
import { type Activity, type Body, type GoalType, isFull, macros, PACES, perMonth, plan, type Sex, targetRange, tooThin } from '../lib/plan.ts'
import { back, go } from '../lib/router.ts'

type Step = 'goal' | 'sex' | 'age' | 'height' | 'weight' | 'thin' | 'activity' | 'target' | 'pace' | 'result'

const GOALS: [GoalType, string, string][] = [['lose', 'Abnehmen', 'feather'], ['maintain', 'Gewicht halten', 'balance'], ['gain', 'Zunehmen', 'pancakes'], ['bulk', 'Bulking', 'muscle']]
const GOAL_HINTS: Partial<Record<GoalType, string>> = { gain: 'Langsam und gleichmäßig', bulk: 'Viel Masse, mit Krafttraining' }
export const GOAL_NAMES = Object.fromEntries(GOALS.map(([key, name, picture]) => [key, { name, picture }])) as Record<GoalType, { name: string; picture: string }>
const SEXES: [Sex, string, ReactNode][] = [['female', 'Frau', <Venus size={34} />], ['male', 'Mann', <Mars size={34} />], ['neutral', 'Divers', <NonBinary size={34} />]]
const ACTIVITIES: [Activity, string, string, string][] = [
  ['low', 'Kaum', 'Büro, wenig zu Fuß', 'couch'], ['light', 'Etwas', '1 bis 3 Mal Sport pro Woche', 'shoe'],
  ['medium', 'Viel', '3 bis 5 Mal Sport pro Woche', 'bike'], ['high', 'Sehr viel', 'Fast täglich Sport oder körperliche Arbeit', 'weights'],
]
const PACE_NAMES = [['Gemütlich', 'turtle'], ['Ausgewogen', 'rabbit'], ['Zügig', 'leopard']]
const QUESTIONS: Record<Step, string> = {
  goal: 'Was ist dein Ziel?', sex: 'Womit sollen wir rechnen?', age: 'Wie alt bist du?', height: 'Wie groß bist du?', weight: 'Was wiegst du?',
  thin: 'Abnehmen wäre gerade nicht gut für dich', activity: 'Wie viel bewegst du dich?', target: 'Was ist dein Wunschgewicht?', pace: 'Wie schnell?', result: 'Dein Tagesziel',
}

function stepsFor(b: Body): Step[] {
  return ['goal', 'sex', 'age', 'height', 'weight', ...(tooThin(b) ? ['thin' as const] : []), 'activity', ...(b.goal_type === 'maintain' ? [] : ['target' as const, 'pace' as const]), 'result']
}

function Choice({ active, picture, icon, title, text, onClick }: { active: boolean; picture?: string; icon?: ReactNode; title: string; text?: string; onClick: () => void }) {
  return (
    <button type="button" className="choice" aria-pressed={active} onClick={onClick}>
      {picture ? <Picture name={picture} size={88} /> : <i className="choice-icon">{icon}</i>}
      <span><strong>{title}</strong>{text && <small>{text}</small>}</span>
    </button>
  )
}

/** Der Weg zum Wunschgewicht. Je schneller, desto früher ist der Punkt erreicht. */
function Path({ from, to, share, until }: { from: number; to: number; share: number; until: string }) {
  const [y0, y1] = from > to ? [34, 122] : [122, 34]
  const x = 40 + share * 268
  const curve = `M12 ${y0} C${12 + (x - 12) * 0.45} ${y0} ${12 + (x - 12) * 0.5} ${y1} ${x} ${y1}`
  return (
    <svg className="path" viewBox="0 0 350 170" aria-hidden="true">
      <path d={`${curve} L${x} 142 L12 142 Z`} fill="var(--still-green)" />
      <path d={curve} fill="none" stroke="var(--cane)" strokeWidth="9" strokeLinecap="round" />
      <circle cx="12" cy={y0} r="9" fill="var(--ink)" />
      <text x="4" y={y0 + (from > to ? -18 : 32)}>{dec(from)} kg</text>
      <g className="end" style={{ transform: `translate(${x}px, ${y1}px)` }}>
        <circle r="13" fill="var(--ink)" /><circle r="5" fill="var(--field)" />
        <text textAnchor={share > 0.75 ? 'end' : 'middle'} x={share > 0.75 ? 14 : 0} y={from > to ? 42 : -24}>{dec(to)} kg, {until}</text>
      </g>
    </svg>
  )
}

/** Fragen zum Ziel, danach die Berechnung. first: direkt nach der Anmeldung, dann mit "Später". */
export function Setup({ first = false, onLater }: { first?: boolean; onLater?: () => void }) {
  const { user, settings, setSettings, toast } = useApp()
  const year = Number(today().slice(0, 4))
  const [body, setBody] = useState<Body>(() => ({
    goal_type: settings.goal_type, sex: settings.sex, birth_year: settings.birth_year ?? year - 30, height_cm: settings.height_cm ?? 170, weight_kg: settings.weight_kg ?? 70,
    target_kg: settings.target_kg, activity: settings.activity, pace: settings.pace,
  }))
  const [step, setStep] = useState<Step>('goal')
  const [own, setOwn] = useState<{ kcal: number | null; protein: number | null; carbs: number | null; fat: number | null } | null>(null)
  const { busy, error, setError, run } = useAction()
  const steps = stepsFor(body)
  const index = steps.indexOf(step)
  // Grenzen der Zahl, die gerade im Feld steht und nicht passt
  const [wrong, setWrong] = useState<string | null>(null)
  // Bestätigt, dass das Ziel nicht gesund ist. Gilt nur für genau diese Angaben
  const [agreed, setAgreed] = useState(false)
  const answer = (patch: Partial<Body>) => { setOwn(null); setError(null); setAgreed(false); setBody((b) => ({ ...b, ...patch })) }

  const [low, high] = targetRange(body)
  const goal = body.goal_type
  const paces = goal ? PACES[goal] : []
  const leave = (next: Step) => {
    if (next === 'target' && (body.target_kg === null || body.target_kg < low || body.target_kg > high)) {
      const kg = body.weight_kg!
      answer({ target_kg: goal === 'gain' ? Math.min(high, Math.round(kg) + 3) : goal === 'bulk' ? Math.min(high, Math.round(kg) + 6) : Math.max(low, Math.round(kg) - 5) })
    }
    if (next === 'pace' && !paces.includes(body.pace ?? -1)) answer({ pace: paces[1] })
    setWrong(null)
    setError(null)
    setStep(next)
    window.scrollTo(0, 0)
  }
  const next = () => {
    if (step === 'pace' && ready?.unhealthy && !agreed) return setError('Bitte bestätige das zuerst.')
    if (!wrong) return leave(steps[index + 1])
    // Das Feld springt sichtbar auf die letzte gültige Zahl zurück
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    setError(wrong)
    setWrong(null)
  }
  const limits = (text: string) => (w: boolean) => { setError(null); setWrong(w ? text : null) }
  // Nach einer Auswahl kurz zeigen, was getippt wurde, dann von allein weiter
  const [auto, setAuto] = useState(0)
  useEffect(() => {
    if (!auto) return
    const timer = setTimeout(next, 260)
    return () => clearTimeout(timer)
  }, [auto])
  const pick = (patch: Partial<Body>) => { answer(patch); setAuto((n) => n + 1); navigator.vibrate?.(8) }

  const ready = isFull(body) && (step === 'result' || step === 'pace') ? plan({ ...body, target_kg: goal === 'maintain' ? null : body.target_kg }, year) : null
  const values = ready && (own ?? { kcal: ready.kcal, protein: ready.protein, carbs: ready.carbs, fat: ready.fat })
  const shown = useCount(ready?.kcal ?? 0)
  const slowest = ready?.weeks && isFull(body) ? Math.max(ready.weeks, plan({ ...body, pace: paces[0] }, year).weeks ?? 1) : 1
  const until = ready?.weeks ? dateShort(addDays(today(), ready.weeks * 7)) : null

  const save = () => run(async () => {
    const { kcal, protein, carbs, fat } = values!
    if (!kcal || kcal < 500 || kcal > 20000) throw new AppError('goal', 'Bitte prüfe die Kalorien.')
    if ([protein, carbs, fat].some((n) => (n ?? 0) > 2000)) throw new AppError('goal', 'Bitte prüfe die Nährstoffe.')
    const hold = goal === 'maintain'
    const row = {
      ...body, target_kg: hold ? null : body.target_kg, pace: hold ? null : body.pace,
      goal_kcal: Math.round(kcal), goal_protein: protein ? Math.round(protein) : null, goal_carbs: carbs ? Math.round(carbs) : null, goal_fat: fat ? Math.round(fat) : null,
    }
    await saveSettings(user, row)
    await saveDaily(user, today(), { weight_kg: body.weight_kg! })
    setSettings({ ...settings, ...row })
    cache.set(`${user}:later`, true)
    toast('Ziel gespeichert')
    go('/heute', true)
    onLater?.()
  })

  return (
    <main className={`page setup step-${step}`}>
      <header>
        {index > 0 ? <button type="button" className="round-button" aria-label="Zurück" onClick={() => leave(steps[index - 1])}><ChevronLeft size={26} strokeWidth={2.4} /></button>
          : first ? <button type="button" className="link" onClick={onLater}>Später</button>
          : <button type="button" className="round-button" aria-label="Zurück" onClick={() => back('/profil')}><ChevronLeft size={26} strokeWidth={2.4} /></button>}
        <div className="growth" role="progressbar" aria-label="Fortschritt" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={index + 1}>
          {steps.map((s, i) => <i key={s} className={i <= index ? 'grown' : ''} />)}
        </div>
      </header>
      <h1>{QUESTIONS[step]}</h1>

      {step === 'goal' && <div className="choices-list">{GOALS.map(([v, name, pic]) => <Choice key={v} active={goal === v} picture={pic} title={name} text={GOAL_HINTS[v]} onClick={() => pick({ goal_type: v })} />)}</div>}
      {step === 'sex' && <div className="choices-list">{SEXES.map(([v, name, icon]) => <Choice key={v} active={body.sex === v} icon={icon} title={name} onClick={() => pick({ sex: v })} />)}</div>}
      {step === 'age' && <Ruler key="age" label="Alter" unit="Jahre" min={16} max={99} step={1} value={year - body.birth_year!} onChange={(n) => answer({ birth_year: year - Math.round(n) })} onWrong={limits('Bitte gib 16 bis 99 Jahre ein.')} />}
      {step === 'height' && <Ruler key="height" label="Größe" unit="cm" min={120} max={230} step={1} value={body.height_cm!} onChange={(n) => answer({ height_cm: n })} onWrong={limits('Bitte gib 120 bis 230 cm ein.')} />}
      {step === 'weight' && <Ruler key="weight" label="Gewicht" unit="kg" min={35} max={250} step={0.5} value={body.weight_kg!} onChange={(n) => answer({ weight_kg: n })} onWrong={limits('Bitte gib 35 bis 250 kg ein.')} />}
      {step === 'thin' && <>
        <p className="lead">Bei deiner Größe ist das Gewicht schon niedrig. Such dir ein anderes Ziel aus, oder sprich mit deiner Ärztin oder deinem Arzt.</p>
        <div className="choices-list">{GOALS.slice(1).map(([v, name, pic]) => <Choice key={v} active={false} picture={pic} title={name} text={GOAL_HINTS[v]} onClick={() => { answer({ goal_type: v }); leave('activity') }} />)}</div>
      </>}
      {step === 'activity' && <div className="choices-list">{ACTIVITIES.map(([v, name, text, pic]) => <Choice key={v} active={body.activity === v} picture={pic} title={name} text={text} onClick={() => pick({ activity: v })} />)}</div>}
      {step === 'target' && <Ruler key="target" label="Wunschgewicht" unit="kg" min={low} max={high} step={0.5} value={body.target_kg!} onChange={(n) => answer({ target_kg: n })} onWrong={limits(`Bitte gib ${dec(low)} bis ${dec(high)} kg ein.`)} />}
      {step === 'pace' && ready && <>
        <div className="paces" role="group" aria-label="Tempo">
          {paces.map((n, i) => (
            <button key={n} type="button" aria-pressed={body.pace === n} onClick={() => { answer({ pace: n }); navigator.vibrate?.(8) }}>
              <Picture name={PACE_NAMES[i][1]} size={64} /><strong>{PACE_NAMES[i][0]}</strong><small>{goal === 'bulk' ? `${dec(perMonth(n))} kg pro Monat` : `${n < 1 ? `${dec(n * 1000)} g` : `${dec(n)} kg`} pro Woche`}</small>
            </button>
          ))}
        </div>
        <section className="card outlook-card">
        {until && <Path from={body.weight_kg!} to={body.target_kg!} until={until} share={ready.weeks! / slowest} />}
        <p className="outlook" aria-live="polite"><strong>{int(shown)} kcal</strong> am Tag{until && <span className="visually-hidden">, {dec(body.target_kg)} kg bis {until}</span>}</p>
        </section>
        {ready.limited && <p className="limit" role="status">Tiefer rechnet die App nicht.{ready.pace >= 0.01 && ` Das sind etwa ${dec(Math.round(ready.pace * 100) * 10)} g pro Woche.`}</p>}
        {ready.unhealthy && <label className="agree">
          <input type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); setError(null) }} />
          <span><strong>Das ist nicht gesund.</strong><small>Ich weiß das und möchte es trotzdem.</small></span>
        </label>}
      </>}
      {step === 'result' && ready && values && <>
        <div className="result-hero"><Panda /><NumberInput label="Kalorien" unit="kcal" value={values.kcal}
          onChange={(kcal) => setOwn(kcal && isFull(body) ? { kcal, ...macros(kcal, body) } : { ...values, kcal })} /></div>
        <div className="card result-macros">
          {([['Eiweiß', 'protein', 'friedegg'], ['Kohlenhydrate', 'carbs', 'bread'], ['Fett', 'fat', 'avocado']] as const).map(([name, key, pic]) => (
            <label key={key}><Picture name={pic} size={44} /><span>{name}</span><NumberInput value={values[key]} unit="g" onChange={(n) => setOwn({ ...values, [key]: n })} /></label>
          ))}
        </div>
        {until && <p className="outlook">{dec(body.target_kg)} kg bis <strong>{until}</strong></p>}
        <details className="how"><summary>So ist das gerechnet</summary>
          <ul className="value-list">
            <li><span>Dein Körper braucht in Ruhe</span><b>{int(ready.basal)} kcal</b></li>
            <li><span>mit deiner Bewegung</span><b>{int(ready.need)} kcal</b></li>
            <li><span>{goal === 'lose' ? 'zum Abnehmen weniger' : goal === 'gain' ? 'zum Zunehmen mehr' : goal === 'bulk' ? 'zum Bulken mehr' : 'zum Halten gleich viel'}</span><b>{ready.kcal >= ready.need ? '+' : '−'}{int(Math.abs(ready.kcal - ready.need))} kcal</b></li>
          </ul>
          {ready.limited && <p>Tiefer rechnet die App nicht, darum dauert es länger.</p>}
          <p>Formel nach Mifflin-St Jeor, eine Schätzung. Nicht geeignet in der Schwangerschaft, in der Stillzeit oder bei Krankheit.</p>
        </details>
      </>}

      <footer>
        {error && <p className="error" role="alert">{error}</p>}
        {step === 'result' ? <button type="button" className="button" disabled={busy || !values?.kcal} onClick={save}><Check size={21} strokeWidth={2.6} />Übernehmen</button>
          : !['goal', 'sex', 'activity', 'thin'].includes(step) && <button type="button" className="button" onClick={next}>Weiter</button>}
      </footer>
    </main>
  )
}
