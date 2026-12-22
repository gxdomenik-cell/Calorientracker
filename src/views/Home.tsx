import { ArrowRight, BicepsFlexed, Wheat } from 'lucide-react'
import { type ReactNode, useLayoutEffect, useRef } from 'react'
import { useApp, useData } from '../app.tsx'
import { Tile } from '../components/FoodIcon.tsx'
import { Bar, BrandHeader, Notice, Panda, Ring } from '../components/ui.tsx'
import { loadEntries, loadRecent } from '../lib/api.ts'
import { berlin, dayTitle, today } from '../lib/dates.ts'
import { grams, int } from '../lib/format.ts'
import { type Group, groupEntries, total } from '../lib/nutrition.ts'
import type { Entry } from '../lib/types.ts'

function Macro({ name, entries, field, goal, children }: {
  name: string; entries: Entry[]; field: 'protein' | 'carbs' | 'fat'; goal: number | null; children: ReactNode
}) {
  const sum = total(entries.map((e) => e[field]))
  return (
    <div className="macro">
      <Ring share={goal ? sum.value / goal : null}>{children}</Ring>
      <strong className={sum.missing ? 'long' : ''}>{grams(sum)}</strong>
      <span>{name}</span>
      {goal !== null && <span className="visually-hidden">von {goal} g</span>}
    </div>
  )
}

/** Verkleinert lange Namen, bis sie neben den Panda passen. Sehr lange brechen um. */
function Greeting({ text }: { text: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    const fit = () => {
      const el = ref.current
      if (!el) return
      el.style.fontSize = ''
      el.classList.remove('wrap')
      const size = parseFloat(getComputedStyle(el).fontSize) * Math.min(1, el.clientWidth / el.scrollWidth)
      if (size < 17) el.classList.add('wrap')
      else el.style.fontSize = `${Math.floor(size * 10) / 10}px`
    }
    fit()
    document.fonts.ready.then(fit)
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [text])
  return <h1 ref={ref} className="greeting">{text}</h1>
}

/** Schmaler Tropfen wie im Entwurf. */
const Drop = () => (
  <svg width={34} height={34} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 2c2.6 4 6.9 8 6.9 12.7a6.9 6.9 0 0 1-13.8 0C5.1 10 9.4 6 12 2Z" /><path d="M15.6 16.2a3.9 3.9 0 0 1-1.7 1.9" strokeWidth={1} />
  </svg>
)

export function MealRow({ group }: { group: Group }) {
  const { day, time } = berlin(group.eatenAt)
  return (
    <a className="recent-row" href={`#/eintrag/${group.id}`}>
      <Tile icon={group.icon} />
      <span className="recent-text"><strong>{group.name}</strong><small>{day === today() ? time : `${dayTitle(day)}, ${time}`}</small></span>
      <strong className="recent-kcal">{int(group.kcal)} kcal</strong>
    </a>
  )
}

export function Home() {
  const { settings } = useApp()
  const day = today()
  const entries = useData(`day:${day}`, () => loadEntries(day, day))
  const recent = useData('recent', loadRecent)
  const list = entries.data ?? []
  const kcal = total(list.map((e) => e.kcal)).value
  const goal = settings.goal_kcal
  const left = goal === null ? 0 : Math.round(goal) - Math.round(kcal)
  const last = groupEntries(recent.data ?? []).reverse().slice(0, 2)
  const name = settings.display_name
  const greeting = name ? `Hallo, ${name}!` : 'Hallo!'

  return (
    <main className="page home-page">
      <BrandHeader />
      <Greeting text={greeting} />
      <section className="hero" aria-label="Kalorien heute">
        <Panda />
        <p className={`hero-number${kcal >= 9999.5 ? ' long' : ''}`}><strong>{int(kcal)}</strong> <span>kcal</span></p>
        <p className="hero-label">Heute gegessen</p>
        {goal === null ? <a className="hero-goal" href="#/ziele">Ziel festlegen <ArrowRight size={18} /></a> : <>
          <Bar value={kcal} max={goal} label="Anteil am Tagesziel" />
          <p className="hero-foot"><span>{left >= 0 ? `${int(left)} kcal übrig` : `${int(-left)} kcal über dem Ziel`}</span><span>Ziel {int(goal)}</span></p>
        </>}
      </section>
      {(entries.error || recent.error) && <Notice onRetry={() => { entries.retry(); recent.retry() }}>{entries.error ?? recent.error}</Notice>}
      <section className="card macros" aria-label="Nährstoffe heute">
        <Macro name="Eiweiß" entries={list} field="protein" goal={settings.goal_protein}><BicepsFlexed size={34} strokeWidth={1.5} /></Macro>
        <Macro name="Kohlenhydrate" entries={list} field="carbs" goal={settings.goal_carbs}><Wheat size={30} strokeWidth={1.7} className="upright" /></Macro>
        <Macro name="Fett" entries={list} field="fat" goal={settings.goal_fat}><Drop /></Macro>
      </section>
      <a className="section-link" href="#/tagebuch"><h2>Zuletzt gegessen</h2><ArrowRight size={25} strokeWidth={2} aria-label="Zum Tagebuch" /></a>
      <section className="card recent">
        {last.map((g) => <MealRow key={g.id} group={g} />)}
        {last.length === 0 && <p className="empty">{recent.data ? 'Noch nichts eingetragen. Tippe unten auf die Kamera.' : 'Wird geladen …'}</p>}
      </section>
    </main>
  )
}
