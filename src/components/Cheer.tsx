import { Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { AppError, cache, type Cheer, cheersSeen, loadCheers, sendCheer } from '../lib/api.ts'
import { pushSupport } from '../lib/push.ts'
import { Picture } from './Picture.tsx'
import { usePush } from './push.tsx'
import { Panda, Sheet, Switch } from './ui.tsx'

const FLY = ['fire', 'heart', 'muscle', 'fire', 'heart', 'fire', 'muscle', 'heart', 'fire']
/** Feuer, Herzen und Muskeln steigen auf. */
const Burst = () => <span className="burst" aria-hidden="true">{FLY.map((name, i) =>
  <i key={i} style={{ '--x': `${8 + i * 10.5}%`, '--wait': `${(i * 7 % 9) * 55}ms`, '--turn': `${(i % 2 ? 1 : -1) * (12 + i * 3)}deg` } as React.CSSProperties}><Picture name={name} size={i % 3 ? 34 : 46} /></i>)}</span>

/** Bis wann jemand schon angefeuert ist. Gilt, solange die App offen ist, darüber hinaus wacht der Server. */
const until = new Map<string, number>()
const PAUSE = 10 * 60_000

/** Füllt die Taste, bis man wieder anfeuern kann. */
function Refill({ left }: { left: number }) {
  const [delay] = useState(left - PAUSE)
  return <i className="refill" style={{ animationDuration: `${PAUSE}ms`, animationDelay: `${delay}ms` }} />
}
/** Dicke Taste mit Flamme, sie lässt sich richtig hineindrücken. */
const CheerKey = ({ label, done, left, busy, onClick }: { label: string; done: boolean; left?: number; busy: boolean; onClick: () => void }) => (
  <button type="button" className={`cheer-key${done ? ' done' : ''}${busy ? ' busy' : ''}`} disabled={busy || done} onClick={onClick}>
    {done && left && <Refill left={left} />}
    <Picture name="fire" size={66} className="flame" /><span>{done ? 'Angefeuert!' : label}</span>{done && <Check size={26} strokeWidth={3} aria-hidden="true" />}
  </button>
)

/** Großer Knopf bei einem Freund. */
export function CheerButton({ friend, name, onSent }: { friend: string; name: string; onSent: () => void }) {
  const [, redraw] = useState(0)
  const [sent, setSent] = useState<{ pushed: boolean } | null>(null)
  const { busy, error, run } = useAction()
  const left = (until.get(friend) ?? 0) - Date.now()
  const done = left > 0
  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => { setSent(null); redraw((n) => n + 1) }, left)
    return () => clearTimeout(timer)
  }, [done])
  const cheer = () => run(async () => {
    try {
      const answer = await sendCheer(friend)
      until.set(friend, Date.now() + PAUSE)
      setSent(answer)
      navigator.vibrate?.([14, 40, 14, 40, 30])
      onSent()
    } catch (e) {
      if (e instanceof AppError && e.code === 'wait') until.set(friend, Date.now() + e.retryAfter * 1000)
      throw e
    }
  })
  return (
    <div className="cheer">
      {sent && <Burst />}
      <Panda className={`peek${done ? ' up' : ''}`} />
      <CheerKey label="Anfeuern" done={done} left={left} busy={busy} onClick={cheer} />
      {sent && <p role="status">{sent.pushed ? `${name} bekommt es aufs Handy.` : `${name} sieht es beim nächsten Öffnen der App.`}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}

const list = new Intl.ListFormat('de')
/** Pop-up für alle, die angefeuert wurden, auch ohne Nachricht aufs Handy. */
export function Cheered() {
  const { user } = useApp()
  const { data } = useData('angefeuert', loadCheers)
  const [closed, setClosed] = useState<string[]>([])
  const cheers = (data ?? []).filter((c) => !closed.includes(c.last))
  if (!cheers.length) return null
  const close = () => {
    setClosed([...closed, ...cheers.map((c) => c.last)])
    cache.set(`${user}:angefeuert`, [])
    // Klappt es ohne Internet nicht, kommt das Pop-up eben noch einmal
    cheersSeen(cheers[0].last).catch(() => {})
  }
  return <CheeredSheet key={cheers[0].last} cheers={cheers} onClose={close} />
}

function CheeredSheet({ cheers, onClose }: { cheers: Cheer[]; onClose: () => void }) {
  const names = cheers.map((c) => c.name ?? 'Ein Panda')
  const times = cheers.length === 1 && cheers[0].times > 1 ? ` ${cheers[0].times}-mal` : ''
  const { push, busy, error, set, help } = usePush()
  // Wer es schon aufs Handy bekommt, braucht den Schalter nicht. Nach dem Einschalten bleibt er stehen.
  const [offer] = useState(() => pushSupport() !== 'missing')
  const [had] = useState(push.cheers)
  const back = useAction()
  const [sent, setSent] = useState(false)
  useEffect(() => { navigator.vibrate?.([14, 40, 30]) }, [])
  const cheerBack = () => back.run(async () => {
    for (const { friend } of cheers) {
      await sendCheer(friend).catch((e) => { if (!(e instanceof AppError && e.code === 'wait')) throw e })
      until.set(friend, Date.now() + PAUSE)
    }
    setSent(true)
    setTimeout(onClose, 1300)
  })
  return (
    <Sheet title={`${list.format(names)} ${cheers.length > 1 ? 'haben' : 'hat'} dich${times} angefeuert!`} onClose={onClose}>
      <div className="cheered"><Burst key={String(sent)} /><Panda /></div>
      <CheerKey label="Zurück anfeuern" done={sent} busy={back.busy} onClick={cheerBack} />
      {offer && !had && <Switch label="Nächstes Mal aufs Handy" checked={push.cheers} disabled={busy} onChange={(on) => set({ cheers: on }, on ? 'Kommt jetzt aufs Handy' : 'Kommt nicht mehr aufs Handy')} />}
      {(back.error ?? error) && <p className="error" role="alert">{back.error ?? error}</p>}
      {help}
    </Sheet>
  )
}
