import { Check, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MAX_SECONDS, MicError, type MicTrouble, type Recording, record } from '../lib/recorder.ts'

const BARS = 27

/** Nimmt auf, solange die Ansicht offen ist. Die Balken schlagen aus, wenn jemand spricht. */
export function Voice({ onDone, onCancel, onTrouble }: { onDone: (audio: Blob) => void; onCancel: () => void; onTrouble: (t: MicTrouble) => void }) {
  const recording = useRef<Recording | null>(null)
  const [on, setOn] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const bars = useRef<HTMLDivElement>(null)
  const latest = useRef({ onDone, onTrouble })
  latest.current = { onDone, onTrouble }
  const finish = async () => {
    const r = recording.current
    if (!r) return
    recording.current = null
    setOn(false)
    navigator.vibrate?.(10)
    latest.current.onDone(await r.stop())
  }

  useEffect(() => {
    let gone = false
    let frame = 0
    let last = 0
    let began = 0
    const history = Array<number>(BARS).fill(0)
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (now - last < 70) return
      last = now
      const spent = (now - began) / 1000
      setSeconds(Math.floor(spent))
      if (spent >= MAX_SECONDS) return void finish()
      // Verrät der Browser die Lautstärke nicht, wellt es sich ruhig weiter
      history.push(recording.current?.level() ?? 0.16 + 0.12 * Math.sin(now / 170))
      history.shift()
      const list = bars.current?.children
      // Neu in der Mitte, nach außen älter
      if (list) for (let i = 0; i < BARS; i++) (list[i] as HTMLElement).style.transform = `scaleY(${Math.max(0.07, history[BARS - 1 - Math.abs(i - (BARS >> 1)) * 2] ?? 0).toFixed(3)})`
    }
    // Kurz warten: Im Prüfmodus baut React die Ansicht zweimal auf, das Mikrofon soll nur einmal angehen
    const timer = setTimeout(() => record().then((r) => {
      if (gone) return r.cancel()
      recording.current = r
      began = performance.now()
      setOn(true)
      navigator.vibrate?.(10)
      frame = requestAnimationFrame(tick)
    }, (e) => { if (!gone) latest.current.onTrouble(e instanceof MicError ? e.trouble : 'blocked') }))
    return () => { gone = true; clearTimeout(timer); cancelAnimationFrame(frame); recording.current?.cancel(); recording.current = null }
  }, [])

  return (
    <section className="card voice" aria-label="Aufnahme">
      <p role="status">{on ? 'Ich höre zu …' : 'Mikrofon geht an …'}</p>
      <div ref={bars} className={`voice-bars${on ? ' on' : ''}`} aria-hidden="true">{Array.from({ length: BARS }, (_, i) => <i key={i} />)}</div>
      <time aria-hidden="true">0:{String(seconds).padStart(2, '0')}</time>
      <div className="voice-keys">
        <button type="button" className="round-button" onClick={onCancel} aria-label="Aufnahme abbrechen"><X size={24} strokeWidth={2.4} /></button>
        <button type="button" className="voice-done" disabled={!on} onClick={finish} aria-label="Fertig gesprochen"><Check size={34} strokeWidth={2.8} /></button>
        <span />
      </div>
    </section>
  )
}
