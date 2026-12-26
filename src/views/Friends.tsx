import { Lock, Megaphone, Utensils } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { CheerButton } from '../components/Cheer.tsx'
import { CardFace } from '../components/MonsterCard.tsx'
import { FoodPicture, Picture } from '../components/Picture.tsx'
import { usePush } from '../components/push.tsx'
import { Loading, Notice, PageHeader, Panda, Switch } from '../components/ui.tsx'
import { type Friend, loadFriends, loadSips, saveSettings } from '../lib/api.ts'
import { int } from '../lib/format.ts'
import { type Card, collect } from '../lib/monsters.ts'
import { CardView } from './Fridge.tsx'

const nameOf = (f: Friend) => f.name ?? 'Panda'
const days = (n: number) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`

/** Jeder sitzt auf seinem Bambus. Er wächst mit jedem Tag in Folge. */
export function Friends() {
  const { user, settings, setSettings } = useApp()
  const { data, error, retry } = useData('friends', loadFriends)
  // Karten kommen nur ins Spiel, wenn der eigene Kühlschrank schon da ist
  const sips = useData('sips', loadSips).data
  const insider = useMemo(() => collect(sips ?? []).length > 0, [sips])
  const friends = useMemo(() => [...(data ?? [])].sort((a, b) => b.current_days - a.current_days || b.best_days - a.best_days || Number(b.me) - Number(a.me)), [data])
  const [picked, setPicked] = useState<number | null>(null)
  const [card, setCard] = useState<Card | null>(null)
  const { busy, error: failed, run } = useAction()
  const push = usePush()
  /** Wer gerade angefeuert wurde, hüpft. */
  const [hop, setHop] = useState<string | null>(null)
  if (!data) return <main className="page sub"><PageHeader title="Freunde" fallback="/profil" />{error ? <Notice onRetry={retry}>{error}</Notice> : <Loading text="Lädt …" />}</main>

  const top = Math.max(1, ...friends.map((f) => f.current_days))
  const index = picked ?? friends.findIndex((f) => f.me)
  const f = friends[index]
  const cards = insider && f?.cards ? collect(f.cards) : []
  const share = (on: boolean) => run(async () => {
    await saveSettings(user, { share_food: on })
    setSettings({ ...settings, share_food: on })
  })
  return (
    <main className="page sub friends">
      <PageHeader title="Freunde" fallback="/profil" />
      {error && <Notice onRetry={retry}>{error}</Notice>}
      <section className="card grove" aria-label="Tage in Folge">
        <Picture name="cloud" size={52} className="cloud one" /><Picture name="cloud" size={40} className="cloud two" />
        {friends.map((x, i) => (
          <button key={i} type="button" className="perch" aria-pressed={i === index} aria-label={`${nameOf(x)}, ${days(x.current_days)} in Folge`} onClick={() => setPicked(i)}>
            <span className="days" aria-hidden="true"><Picture name="fire" size={20} />{x.current_days}</span>
            <Panda className={x.friend && x.friend === hop ? 'hop' : ''} />
            <i className="cane" style={{ '--share': x.current_days / top, '--turn': `${i * 90}ms` } as React.CSSProperties} aria-hidden="true" />
            <strong>{x.me ? 'Du' : nameOf(x)}</strong>
          </button>
        ))}
      </section>
      {f && <section className="card friend" aria-label={nameOf(f)}>
        <h2>{nameOf(f)}</h2>
        <ul className="facts">
          {([['fire', f.current_days, 'in Folge'], ['trophy', f.best_days, 'Rekord'], ...(insider ? [['soda', cards.reduce((n, c) => n + c.count, 0), 'Karten']] : [])] as [string, number, string][]).map(([pic, n, text]) =>
            <li key={pic}><Picture name={pic} size={36} /><strong>{int(n)}</strong><span>{text}</span></li>)}
        </ul>
        {f.friend && <CheerButton key={f.friend} friend={f.friend} name={nameOf(f)} onSent={() => { setHop(f.friend!); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />}
        {cards.length > 0 && <div className="rail friend-cards">{cards.map((c) => <button key={c.sort.id} type="button" aria-label={`${c.sort.name}, ${c.count} ${c.count === 1 ? 'Karte' : 'Karten'}`} onClick={() => setCard(c)}><CardFace sort={c.sort} count={c.count} /></button>)}</div>}
        {f.me ? <><Switch icon={<Utensils size={21} />} label="Mein Essen von heute zeigen" checked={settings.share_food} disabled={busy} onChange={share} />
          <Switch icon={<Megaphone size={21} />} label="Anfeuern aufs Handy" checked={push.push.cheers} disabled={push.busy} onChange={(on) => push.set({ cheers: on }, on ? 'Kommt jetzt aufs Handy' : 'Kommt nicht mehr aufs Handy')} />
          {(failed ?? push.error) && <p className="error" role="alert">{failed ?? push.error}</p>}{push.help}</>
          : f.food === null ? <p className="private"><Lock size={17} strokeWidth={2.4} aria-hidden="true" />Essen nicht freigegeben</p>
          : <ul className="friend-food">{f.food.length === 0 ? <li className="none">Heute noch nichts eingetragen</li> : f.food.map((m, i) => <li key={i}><i className="food-tile"><FoodPicture name={m.name} icon={m.icon} size={38} /></i><strong>{m.name}</strong><span><b>{int(m.kcal)}</b> kcal</span></li>)}</ul>}
      </section>}
      {card && <CardView card={card} onClose={() => setCard(null)} />}
    </main>
  )
}
