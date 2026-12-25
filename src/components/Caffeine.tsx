import { ChevronRight } from 'lucide-react'
import { int } from '../lib/format.ts'
import type { Total } from '../lib/nutrition.ts'
import { targetQuery } from '../lib/router.ts'
import { Picture } from './Picture.tsx'
import { useCount, Waves } from './ui.tsx'

/** Eine Tasse Filterkaffee mit 200 ml. */
const CUP = 90
/** Bei dieser Menge ist die Kachel voll. */
const FULL = 400

/** Füllt sich wie eine Tasse, sobald etwas mit Koffein dazukommt. */
export function CaffeineTile({ sum }: { sum: Total }) {
  const shown = useCount(sum.value)
  const cups = Math.round(sum.value / CUP)
  return (
    <section className="card tile coffee" aria-label="Koffein">
      <Waves share={sum.value / FULL} />
      <h2>Koffein</h2>
      <p aria-live="polite">{sum.missing && <small>mind. </small>}<strong>{int(shown)}</strong> mg</p>
      <div className="cups" role="img" aria-label={`So viel wie ${cups} ${cups === 1 ? 'Tasse' : 'Tassen'} Kaffee`}>
        {Array.from({ length: Math.min(4, cups) }, (_, i) => <Picture key={i} name="coffee" size={34} />)}{cups > 4 && <b>+{cups - 4}</b>}
      </div>
    </section>
  )
}

/** Eine schmale Zeile auf der Startseite, nur wenn es etwas zu zählen gibt. */
export function CaffeineRow({ sum, day }: { sum: Total; day?: string }) {
  if (sum.value <= 0 && !sum.missing) return null
  return (
    <a className="card caffeine-row" href={`#/getraenke${targetQuery({ day })}`}>
      <Picture name="coffee" size={40} /><strong>Koffein</strong><span>{sum.missing && 'mind. '}<b>{int(sum.value)}</b> mg</span><ChevronRight size={20} aria-hidden="true" />
    </a>
  )
}
