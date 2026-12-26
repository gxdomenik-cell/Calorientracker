import { Bell } from 'lucide-react'
import { HOURS } from '../lib/push.ts'
import { usePush } from './push.tsx'
import { Switch } from './ui.tsx'

/** Eine Nachricht am Abend, wenn noch nichts eingetragen ist. */
export function Reminder() {
  const { push: { hour }, busy, error, set, help } = usePush()
  const at = (h: number) => set({ hour: h }, `Erinnerung um ${h} Uhr`)
  return (
    <section className="card reminder">
      <Switch icon={<Bell size={22} />} label="Abends erinnern" checked={hour !== null} disabled={busy} onChange={(on) => (on ? at(20) : set({ hour: null }, 'Erinnerung ist aus'))} />
      {hour !== null && <div className="hours" role="group" aria-label="Uhrzeit">{HOURS.map((h) => <button key={h} type="button" aria-pressed={h === hour} disabled={busy} onClick={() => { if (h !== hour) at(h) }}>{h} Uhr</button>)}</div>}
      {error && <p className="error" role="alert">{error}</p>}
      {help}
    </section>
  )
}
