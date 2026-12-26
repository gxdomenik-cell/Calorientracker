import { ChevronLeft, ChevronRight, Images, PencilLine, Smartphone, Watch } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAction, useApp } from '../app.tsx'
import { hasMoved, useWeek } from '../components/Moves.tsx'
import { Picture } from '../components/Picture.tsx'
import { NumberInput, Panda, Sheet, useCount } from '../components/ui.tsx'
import { AppError, cache, type MoveScan, saveDaily, scanMove } from '../lib/api.ts'
import { addDays, dateLong, dayTitle, range, today, weekdayShort, weekStart } from '../lib/dates.ts'
import { int } from '../lib/format.ts'
import { activeOf, basis } from '../lib/moves.ts'
import { onPhonePhoto, openGallery } from '../lib/phone.ts'
import { go, type Target } from '../lib/router.ts'
import { useScan } from '../lib/scan.ts'

type Values = { steps: number | null; burned_kcal: number | null; pulse: number | null }
const FIELDS = [
  ['steps', 'Schritte', undefined, 'shoe', 0, 200_000], ['burned_kcal', 'Aktiv verbrannt', 'kcal', 'fire', 0, 20_000], ['pulse', 'Puls', undefined, 'heart', 20, 250],
] as const
const HOW = [[Watch, 'Uhr oder Health öffnen'], [Smartphone, 'Bildschirmfoto machen'], [Images, 'Hier auswählen']] as const

function MoveSheet({ day, start, read, total, onClose }: { day: string; start: Values; read: boolean; total: number | null; onClose: () => void }) {
  const { user, changed, toast } = useApp()
  const [values, setValues] = useState(start)
  const { busy, error, setError, run } = useAction()
  return (
    <Sheet title={read ? 'Stimmt das?' : 'Bewegung'} onClose={onClose}>
      <form className="move-form" onSubmit={(e) => {
        e.preventDefault()
        run(async () => {
          for (const [key, name, , , min, max] of FIELDS) {
            const n = values[key]
            if (n !== null && (Math.round(n) < min || Math.round(n) > max)) throw new AppError('move', `Bitte prüfe ${name}: ${int(min)} bis ${int(max)}.`)
          }
          await saveDaily(user, day, Object.fromEntries(FIELDS.map(([key]) => [key, values[key] === null ? null : Math.round(values[key]!)])) as unknown as Values)
          changed()
          toast('Bewegung gespeichert')
          onClose()
        })
      }}>
        <div className="result-macros">
          {FIELDS.map(([key, name, unit, picture]) => (
            <label key={key}><Picture name={picture} size={44} /><span>{name}</span><NumberInput value={values[key]} unit={unit} placeholder="–" onChange={(n) => { setError(null); setValues((v) => ({ ...v, [key]: n })) }} /></label>
          ))}
        </div>
        {total !== null && <p className="move-note">{values.burned_kcal === null ? `${int(total)} kcal sind mit Ruheverbrauch. Umrechnen geht erst, wenn dein Ziel berechnet ist.` : `Auf dem Bild stehen ${int(total)} kcal mit Ruheverbrauch, der ist hier schon abgezogen.`}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="button" disabled={busy}>Speichern</button>
      </form>
    </Sheet>
  )
}

/** Was die Bewegung fürs Essen heißt: Der helle Teil steckt schon im Ziel, der dunkle kommt dazu. */
function Credit({ burned, day, extra }: { burned: number; day: string; extra: number }) {
  const { settings } = useApp()
  const base = basis(settings, day)
  const shown = useCount(extra)
  if (!base) return <a className="card caffeine-row" href="#/start"><Picture name="target" size={40} /><strong>Ziel berechnen, dann zählt das mit</strong><ChevronRight size={20} aria-hidden="true" /></a>
  const full = Math.max(burned, base.included)
  return (
    <section className="card credit" aria-label="Zum Essen dazu">
      <p><strong>+{int(shown)}</strong> kcal zum Essen dazu</p>
      <div className="credit-bar" aria-hidden="true">
        <i style={{ width: `${(Math.min(burned, base.included) / full) * 100}%` }} />
        {extra > 0 && <i className="more" style={{ width: `${((burned - base.included) / full) * 100}%` }} />}
      </div>
      <p className="chart-foot"><span>{int(base.included)} kcal stecken schon im Ziel</span></p>
    </section>
  )
}

export function Moves({ target }: { target: Target }) {
  const { user } = useApp()
  const now = today()
  const day = target.day && target.day <= now ? target.day : now
  const week = useWeek(day)
  const has = week.of(day)
  const [form, setForm] = useState<{ start: Values; read: boolean; total: number | null } | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [told, setTold] = useState(() => cache.get(`${user}:told-move`) === true)
  const { settings } = useApp()
  const current: Values = { steps: has?.steps ?? null, burned_kcal: has?.burned_kcal ?? null, pulse: has?.pulse ?? null }
  const { state, start, reset } = useScan<MoveScan>(scanMove, (r) => {
    if (!r.is_health) return setProblem('Hier habe ich keine Schritte, Kalorien oder Pulswerte gefunden.')
    cache.set(`${user}:told-move`, true)
    setTold(true)
    const total = r.active_kcal === null ? r.total_kcal : null
    // Ein zweites Bild ergänzt, was auf dem ersten nicht stand
    const burned = r.active_kcal ?? (total === null ? null : activeOf(total, settings, day))
    setForm({ start: { steps: r.steps ?? current.steps, burned_kcal: burned ?? current.burned_kcal, pulse: r.pulse ?? current.pulse }, read: true, total })
  })
  const arrived = useRef(start)
  arrived.current = start
  useEffect(() => onPhonePhoto((file) => { if (file) { setProblem(null); arrived.current(file) } }), [])

  const days = range(weekStart(day), 7)
  const max = Math.max(8000, ...days.map((d) => week.of(d)?.steps ?? 0))
  const shown = useCount(current.steps ?? 0)
  const select = (d: string) => { reset(); setProblem(null); go(d === now ? '/bewegung' : `/bewegung?tag=${d}`, true) }
  const busy = state.step === 'working' || state.step === 'waiting'
  const error = state.step === 'error' ? state.message : problem

  return (
    <main className="page plain-page moves">
      <div className="title-row"><h1>Bewegung</h1></div>
      <section className="card" aria-label="Schritte">
        <div className="period">
          <button type="button" onClick={() => select(addDays(day, -1))} aria-label="Früher"><ChevronLeft size={22} strokeWidth={2.4} /></button>
          <h2>{dayTitle(day)}</h2>
          <button type="button" onClick={() => select(addDays(day, 1))} disabled={day === now} aria-label="Später"><ChevronRight size={22} strokeWidth={2.4} /></button>
        </div>
        <div className="chart-head">
          <p className="chart-value" aria-live="polite"><strong>{current.steps === null ? '–' : int(shown)}</strong><span>Schritte</span></p>
          <Picture name="shoe" size={76} />
        </div>
        <div className="chart steps" role="group" aria-label="Schritte pro Tag">
          {days.map((d) => {
            const steps = week.of(d)?.steps
            return (
              <button key={d} type="button" aria-pressed={d === day} disabled={d > now} onClick={() => select(d)} aria-label={`${dateLong(d)}: ${typeof steps === 'number' ? `${int(steps)} Schritte` : 'kein Eintrag'}`}>
                <span style={{ height: `${((steps ?? 0) / max) * 100}%` }}><i /></span>
              </button>
            )
          })}
        </div>
        <div className="chart-labels" aria-hidden="true">{days.map((d) => <span key={d} className={d === day ? 'now' : ''}>{weekdayShort(d)}</span>)}</div>
      </section>

      {hasMoved(has) && <div className="tiles">
        <section className="card fact"><Picture name="fire" size={44} /><p><strong>{current.burned_kcal === null ? '–' : int(current.burned_kcal)}</strong><span>kcal verbrannt</span></p></section>
        <section className="card fact"><Picture name="heart" size={44} /><p><strong>{current.pulse ?? '–'}</strong><span>Puls</span></p></section>
      </div>}
      {current.burned_kcal !== null && <Credit key={day} burned={current.burned_kcal} day={day} extra={week.extra(day)} />}
      {week.ready && !hasMoved(has) && <ol className="card move-how">{HOW.map(([Icon, text]) => <li key={text}><i><Icon size={26} strokeWidth={2.1} /></i>{text}</li>)}</ol>}

      <div className="move-keys">
        {error && <p className="error" role="alert">{error}</p>}
        {busy ? <div className="card move-busy" role="status"><Panda className="breathe" /><span>{state.step === 'waiting' ? `Viel los, weiter in ${state.seconds} s` : 'Ich lese die Werte ab …'}</span><button type="button" onClick={reset}>Abbrechen</button></div> : <>
          <button type="button" className="button" onClick={openGallery}><Images size={21} />Bildschirmfoto wählen</button>
          <button type="button" className="button quiet" onClick={() => setForm({ start: current, read: false, total: null })}><PencilLine size={20} />{hasMoved(has) ? 'Ändern' : 'Eintippen'}</button>
          {!told && <p className="move-note">Groq liest das Bild aus, gespeichert wird es nicht.</p>}
        </>}
      </div>
      {form && <MoveSheet day={day} {...form} onClose={() => setForm(null)} />}
    </main>
  )
}
