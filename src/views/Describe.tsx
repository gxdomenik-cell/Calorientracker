import { ArrowRight, Mic, Search } from 'lucide-react'
import { useState } from 'react'
import { useApp } from '../app.tsx'
import { PageHeader, Panda } from '../components/ui.tsx'
import { Voice } from '../components/Voice.tsx'
import { cache, listen, type MealScan, readMeal } from '../lib/api.ts'
import { dayTitle } from '../lib/dates.ts'
import { itemsFromScan, newDraft, setDraft } from '../lib/draft.ts'
import { defaultName } from '../lib/nutrition.ts'
import { encodeAudio } from '../lib/recorder.ts'
import { go, type Target, targetQuery } from '../lib/router.ts'
import { useScan } from '../lib/scan.ts'

const TROUBLE = { blocked: 'Das Mikrofon ist hier gesperrt. Erlaube es im Browser oder schreib es auf.', missing: 'Hier gibt es kein Mikrofon. Schreib es einfach auf.' }

/** Essen einfach aufschreiben oder einsprechen. Was dabei herauskommt, prüft die Person wie nach einem Foto. */
export function Describe({ target, speak }: { target: Target; speak: boolean }) {
  const { user } = useApp()
  const [text, setText] = useState('')
  const [mic, setMic] = useState(speak)
  const [problem, setProblem] = useState<string | null>(null)
  const [told] = useState(() => cache.get(`${user}:told-text`) === true)
  const reading = useScan<MealScan>(readMeal, (result) => {
    if (!result.is_food) return setProblem('Darin habe ich kein Essen erkannt.')
    const items = itemsFromScan(result)
    const name = items.length === 1 && items[0].source === 'product' ? defaultName(items) : result.meal_name
    setDraft({ ...newDraft(target, items, name, result.icon), fatQuestion: result.hidden_fat_question })
    go('/mahlzeit', true)
  })
  const read = (words: string) => {
    cache.set(`${user}:told-text`, true)
    setProblem(null)
    reading.start(words)
  }
  // Der gesprochene Satz steht kurz im Feld und geht gleich weiter zur Auswertung
  const hearing = useScan<{ text: string }>((audio, signal) => listen(audio, signal), ({ text: heard }) => {
    if (!heard) return setProblem('Das habe ich nicht verstanden. Sprich es bitte noch einmal.')
    setText(heard)
    read(heard)
  })
  const states = [hearing.state, reading.state]
  const waiting = states.find((s) => s.step === 'waiting')
  const busy = waiting !== undefined || states.some((s) => s.step === 'working')
  const failed = states.find((s) => s.step === 'error')
  const error = failed?.message ?? problem
  const reset = () => { hearing.reset(); reading.reset() }
  const send = () => { if (text.trim() && !busy) read(text.trim()) }
  const talk = () => { reset(); setProblem(null); setMic(true) }

  return (
    <main className="page sub">
      <PageHeader title="Was gab es?">{target.day && <span className="pill">{dayTitle(target.day)}</span>}</PageHeader>
      <form className="form" onSubmit={(e) => { e.preventDefault(); send() }}>
        <Panda className={`sitting${busy || mic ? ' breathe' : ''}`} />
        {mic ? <Voice onCancel={() => setMic(false)} onTrouble={(t) => { setMic(false); setProblem(TROUBLE[t]) }}
          onDone={async (audio) => { setMic(false); hearing.start(JSON.stringify(await encodeAudio(audio))) }} />
          : <div className="card words">
            <textarea value={text} onChange={(e) => { setText(e.target.value); setProblem(null); if (failed) reset() }} aria-label="Was gab es?" placeholder="Zwei Brötchen mit Käse und ein Glas Milch"
              maxLength={300} rows={4} autoFocus={!speak} readOnly={busy} enterKeyHint="send" onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }} />
            {!busy && <button type="button" className="mic" aria-label="Einsprechen" onClick={talk}><Mic size={24} strokeWidth={2.3} /></button>}
          </div>}
        {error && !mic && <p className="error" role="alert">{error}</p>}
        {busy ? <div className="card thinking" role="status">
          <span>{waiting ? `Viel los, weiter in ${waiting.seconds} s` : hearing.state.step === 'working' ? 'Ich schreibe mit …' : 'Ich suche die Werte …'}</span>
          <button type="button" className="link" onClick={reset}>Abbrechen</button>
        </div> : !mic && <button type="submit" className="button" disabled={!text.trim()}>Weiter<ArrowRight size={21} /></button>}
        {error && !busy && !mic && <a className="button quiet" href={`#/suche${targetQuery(target)}`}><Search size={20} />Lieber suchen</a>}
        {!told && !busy && !error && <p className="small center">{mic ? 'Deine Aufnahme geht zum Aufschreiben an Groq und wird nicht gespeichert.' : 'Der Text geht zur Auswertung an Groq.'}</p>}
      </form>
    </main>
  )
}
