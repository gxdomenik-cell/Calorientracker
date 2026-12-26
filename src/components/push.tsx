import { Share, SquarePlus } from 'lucide-react'
import { useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { cache, type Push } from '../lib/api.ts'
import { OFF, pushSet, pushState, pushSupport } from '../lib/push.ts'
import { Sheet } from './ui.tsx'

const HELP = {
  blocked: 'Mitteilungen sind für Panda Pax ausgeschaltet. Erlaube sie in den Einstellungen deines Handys.',
  missing: 'Dieser Browser kann keine Mitteilungen anzeigen.',
}

/** Nachrichten aufs Handy ein- und ausschalten. help gehört mit auf die Seite: Es erklärt, was vorher zu tun ist. */
export function usePush() {
  const { user, toast, changed } = useApp()
  const loaded = useData<Push>('mitteilungen', pushState).data ?? OFF
  const [chosen, setChosen] = useState<Push | null>(null)
  const [help, setHelp] = useState<'install' | 'blocked' | 'missing' | null>(null)
  const { busy, error, run } = useAction()
  const push = chosen ?? loaded
  const set = (change: Partial<Push>, done: string) => {
    const support = pushSupport()
    if ((change.cheers || typeof change.hour === 'number') && support !== 'ok') return setHelp(support)
    const next = { ...push, ...change }
    run(async () => {
      await pushSet(next)
      setChosen(next)
      cache.set(`${user}:mitteilungen`, next)
      toast(done)
      changed()
    })
  }
  return {
    push, busy, error, set,
    help: help && <Sheet title={help === 'install' ? 'Erst auf den Home-Bildschirm' : 'Geht gerade nicht'} onClose={() => setHelp(null)}>
      {help === 'install' ? <ol className="install">
        <li><i><Share size={24} /></i><span>Unten auf <strong>Teilen</strong> tippen</span></li>
        <li><i><SquarePlus size={24} /></i><span><strong>Zum Home-Bildschirm</strong> wählen</span></li>
        <li><i><img src={`${import.meta.env.BASE_URL}apple-touch-icon.png`} alt="" width={44} height={44} /></i><span>Panda Pax von dort öffnen und hier einschalten</span></li>
      </ol> : <p>{HELP[help]}</p>}
      <button type="button" className="button" onClick={() => setHelp(null)}>Okay</button>
    </Sheet>,
  }
}
