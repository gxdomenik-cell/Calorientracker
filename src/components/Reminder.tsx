import { Bell, Share, SquarePlus } from 'lucide-react'
import { useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { cache } from '../lib/api.ts'
import { HOURS, pushHour, pushOff, pushOn, pushSupport } from '../lib/push.ts'
import { Sheet, Switch } from './ui.tsx'

const HELP = {
  blocked: 'Mitteilungen sind für Panda Pax ausgeschaltet. Erlaube sie in den Einstellungen deines Handys.',
  missing: 'Dieser Browser kann keine Mitteilungen anzeigen.',
}

/** Eine Nachricht am Abend, wenn noch nichts eingetragen ist. */
export function Reminder() {
  const { user, toast } = useApp()
  const loaded = useData<number | null>('push', pushHour).data ?? null
  const [chosen, setChosen] = useState<number | null>()
  const [help, setHelp] = useState<'install' | 'blocked' | 'missing' | null>(null)
  const { busy, error, run } = useAction()
  const hour = chosen === undefined ? loaded : chosen
  const set = (next: number | null) => {
    const support = pushSupport()
    if (next !== null && support !== 'ok') return setHelp(support)
    run(async () => {
      if (next === null) await pushOff()
      else await pushOn(next)
      setChosen(next)
      cache.set(`${user}:push`, next)
      toast(next === null ? 'Erinnerung ist aus' : `Erinnerung um ${next} Uhr`)
    })
  }
  return (
    <section className="card reminder">
      <Switch icon={<Bell size={22} />} label="Abends erinnern" checked={hour !== null} disabled={busy} onChange={(on) => set(on ? 20 : null)} />
      {hour !== null && <div className="hours" role="group" aria-label="Uhrzeit">{HOURS.map((h) => <button key={h} type="button" aria-pressed={h === hour} disabled={busy} onClick={() => { if (h !== hour) set(h) }}>{h} Uhr</button>)}</div>}
      {error && <p className="error" role="alert">{error}</p>}
      {help && <Sheet title={help === 'install' ? 'Erst auf den Home-Bildschirm' : 'Geht gerade nicht'} onClose={() => setHelp(null)}>
        {help === 'install' ? <ol className="install">
          <li><i><Share size={24} /></i><span>Unten auf <strong>Teilen</strong> tippen</span></li>
          <li><i><SquarePlus size={24} /></i><span><strong>Zum Home-Bildschirm</strong> wählen</span></li>
          <li><i><img src={`${import.meta.env.BASE_URL}apple-touch-icon.png`} alt="" width={44} height={44} /></i><span>Panda Pax von dort öffnen und hier einschalten</span></li>
        </ol> : <p>{HELP[help]}</p>}
        <button type="button" className="button" onClick={() => setHelp(null)}>Okay</button>
      </Sheet>}
    </section>
  )
}
