import { ArrowRight, Search } from 'lucide-react'
import { useState } from 'react'
import { useApp } from '../app.tsx'
import { PageHeader, Panda } from '../components/ui.tsx'
import { cache, type MealScan, readMeal } from '../lib/api.ts'
import { dayTitle } from '../lib/dates.ts'
import { itemsFromScan, newDraft, setDraft } from '../lib/draft.ts'
import { defaultName } from '../lib/nutrition.ts'
import { go, type Target, targetQuery } from '../lib/router.ts'
import { useScan } from '../lib/scan.ts'

/** Essen einfach aufschreiben. Was dabei herauskommt, prüft die Person wie nach einem Foto. */
export function Describe({ target }: { target: Target }) {
  const { user } = useApp()
  const [text, setText] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [told] = useState(() => cache.get(`${user}:told-text`) === true)
  const { state, start, reset } = useScan<MealScan>(readMeal, (result) => {
    if (!result.is_food) return setProblem('Darin habe ich kein Essen erkannt.')
    const items = itemsFromScan(result)
    const name = items.length === 1 && items[0].source === 'product' ? defaultName(items) : result.meal_name
    setDraft({ ...newDraft(target, items, name, result.icon), fatQuestion: result.hidden_fat_question })
    go('/mahlzeit', true)
  })
  const busy = state.step === 'working' || state.step === 'waiting'
  const error = state.step === 'error' ? state.message : problem
  const send = () => {
    if (!text.trim() || busy) return
    cache.set(`${user}:told-text`, true)
    setProblem(null)
    start(text.trim())
  }
  return (
    <main className="page sub">
      <PageHeader title="Was gab es?">{target.day && <span className="pill">{dayTitle(target.day)}</span>}</PageHeader>
      <form className="form" onSubmit={(e) => { e.preventDefault(); send() }}>
        <Panda className={`sitting${busy ? ' breathe' : ''}`} />
        <div className="card words">
          <textarea value={text} onChange={(e) => { setText(e.target.value); setProblem(null); if (state.step === 'error') reset() }} aria-label="Was gab es?" placeholder="2 Eier, ein Brot mit Butter und ein Glas Milch"
            maxLength={300} rows={4} autoFocus readOnly={busy} enterKeyHint="send" onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }} />
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {busy ? <div className="card thinking" role="status">
          <span>{state.step === 'waiting' ? `Viel los, weiter in ${state.seconds} s` : 'Ich suche die Werte …'}</span>
          <button type="button" className="link" onClick={reset}>Abbrechen</button>
        </div> : <button type="submit" className="button" disabled={!text.trim()}>Weiter<ArrowRight size={21} /></button>}
        {error && !busy && <a className="button quiet" href={`#/suche${targetQuery(target)}`}><Search size={20} />Lieber suchen</a>}
        {!told && !busy && !error && <p className="small center">Der Text geht zur Auswertung an Groq.</p>}
      </form>
    </main>
  )
}
