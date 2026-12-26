import { ArrowDown, ArrowRight, ArrowUp, Bell, BookOpenText, Camera, Check, ChevronLeft, Footprints, House, Images, Lock, type LucideIcon, Mic, Plus, Store, UserRound, Watch } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { type Chapter, NEWS, type Step } from '../data/news.ts'
import { readTime } from '../lib/update.ts'
import { Picture } from './Picture.tsx'

export const SIGNS: Record<string, LucideIcon> = { watch: Watch, move: Footprints, images: Images, check: Check, store: Store, plus: Plus, camera: Camera, up: ArrowUp, mic: Mic, book: BookOpenText, house: House, user: UserRound, lock: Lock, bell: Bell }

/** Der Knopf aus dem Menü in klein, damit man ihn wiedererkennt. */
export function Show({ name }: { name: string }) {
  const Sign = SIGNS[name]
  if (name === 'snap') return <i className="show"><span className="mini-snap"><Camera size={20} strokeWidth={2.3} /></span></i>
  return Sign ? <i className="show sign"><Sign size={26} strokeWidth={2.2} /></i> : <i className="show"><Picture name={name} size={44} /></i>
}
const rich = (text: string): ReactNode[] => text.split('*').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))

const onVisible = (fn: () => void) => { document.addEventListener('visibilitychange', fn); return () => document.removeEventListener('visibilitychange', fn) }

/** Hakt einen Schritt nach dem anderen ab. Die Zeit läuft nur, solange der Schritt wirklich zu sehen ist. */
function useReading(steps: Step[], known: boolean) {
  const list = useRef<HTMLOListElement>(null)
  const [read, setRead] = useState(known ? steps.length : 0)
  const [seen, setSeen] = useState<boolean | null>(null)
  const awake = useSyncExternalStore(onVisible, () => document.visibilityState === 'visible')
  const done = read >= steps.length
  useEffect(() => {
    if (done) return
    // Unten verdeckt der Knopf einen Streifen
    const watcher = new IntersectionObserver((all) => setSeen(all.at(-1)!.isIntersecting), { threshold: 0.7, rootMargin: '0px 0px -84px' })
    watcher.observe(list.current!.children[read])
    return () => watcher.disconnect()
  }, [read, done])
  const running = !done && seen === true && awake
  const time = done ? 0 : readTime(steps[read].text)
  useEffect(() => {
    if (!running) return
    const timer = setTimeout(() => setRead(read + 1), time)
    return () => clearTimeout(timer)
  }, [running, read, time])
  return {
    list, read, done, time, below: !done && seen === false,
    share: (read + (running ? 1 : 0)) / steps.length,
    follow: () => list.current?.children[read]?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }),
  }
}

/** Zurück und ein Stück Bambus für jede Seite. */
export function ReportTop({ page, onBack }: { page: number; onBack: () => void }) {
  const all = NEWS.chapters.length
  return (
    <div className="report-top">
      <button type="button" className="round-button" aria-label="Zurück" onClick={onBack}><ChevronLeft size={24} strokeWidth={2.4} /></button>
      <div className="sprout small" role="progressbar" aria-label={`Seite ${page} von ${all}`} aria-valuemin={0} aria-valuemax={all} aria-valuenow={page}>
        {Array.from({ length: all }, (_, i) => <i key={i} className={i < page ? undefined : 'off'} />)}
      </div>
      <span aria-hidden="true">{page}/{all}</span>
    </div>
  )
}

/** Eine Seite des Berichts. Weiter geht es erst, wenn jeder Schritt abgehakt ist. */
export function ReportPage({ chapter, known, last, onNext }: { chapter: Chapter; known: boolean; last: boolean; onNext: () => void }) {
  const { list, read, done, time, below, share, follow } = useReading(chapter.steps, known)
  return <>
    <ol ref={list} className="card report-steps">
      {chapter.steps.map((s, i) => (
        <li key={i} className={i < read ? 'read' : undefined} aria-current={i === read ? 'step' : undefined}>
          <Show name={s.show} /><em aria-hidden="true">{i < read ? <Check size={15} strokeWidth={3.4} /> : i + 1}</em><p>{rich(s.text)}</p>
        </li>
      ))}
    </ol>
    <div className="action-bar">
      {below ? <button type="button" className="button quiet" onClick={follow}>Weiter lesen<ArrowDown size={21} strokeWidth={2.4} /></button>
        : <button type="button" className="button report-next" disabled={!done} onClick={onNext}>
          {!done && <i style={{ width: `${share * 100}%`, transitionDuration: `${time}ms` }} />}
          <span>{last ? 'Alles gelesen' : 'Weiter'}</span>{last ? <Check size={21} strokeWidth={2.6} /> : <ArrowRight size={21} strokeWidth={2.4} />}
        </button>}
    </div>
  </>
}
