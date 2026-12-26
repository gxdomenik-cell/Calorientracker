import { Flashlight } from 'lucide-react'
import { type Ref, type RefObject, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { createConfirmer } from '../lib/barcode.ts'
import { hasLight, occupied, openCamera, refused, setLight } from '../lib/camera.ts'
import { cropOf, inside, viewOf } from '../lib/crop.ts'
import { loadDetector } from '../lib/detector.ts'

export interface CameraHandle { shoot: () => Promise<Blob | null> }
/** blocked: nicht erlaubt, busy: von einer anderen App belegt, missing: keine da. */
export type Trouble = 'blocked' | 'busy' | 'missing'
interface Props {
  ref: Ref<CameraHandle>
  paused: boolean
  /** Rahmen auf dem Bildschirm. Gibt es ihn, zählt nur, was darin liegt, sonst das ganze sichtbare Bild. */
  area: RefObject<HTMLElement | null>
  /** Vergrößert, damit kleine Strichcodes den Rahmen füllen, ohne dass das Handy zu nah heran muss. */
  near: boolean
  onCode: (code: string) => void
  /** Strichcodes lassen sich gerade nicht lesen. */
  onBlind: () => void
  onError: (trouble: Trouble) => void
}

/** Manche Handys melden ihr Licht erst, wenn das Bild schon läuft. */
const LIGHT_WAIT = 4000
/** Läuft das Bild so lange nach der Rückkehr nicht weiter, hängt es. */
const STUCK = 2500

/** Live-Bild. Strichcodes liest das Handy nebenbei selbst, ein Foto entsteht erst auf Knopfdruck. */
export function Camera(props: Props) {
  const { ref, area, near } = props
  const video = useRef<HTMLVideoElement>(null)
  const latest = useRef(props)
  latest.current = props
  const [torch, setTorch] = useState<{ track: MediaStreamTrack; on: boolean } | null>(null)
  const lamp = useRef(torch)
  lamp.current = torch
  const light = (track: MediaStreamTrack, on: boolean) => {
    const show = (next: typeof torch) => setTorch((t) => (t?.track === track ? next : t))
    // Beim Verlassen gleich als aus zeigen, die Antwort der Kamera kommt vielleicht erst nach der Rückkehr
    if (!on) show({ track, on })
    setLight(track, on).then(() => on && show({ track, on }), () => on && show(null))
  }

  /** Ausschnitt des Kamerabilds hinter dem Rahmen, sonst alles Sichtbare. */
  const visible = (margin: number) => {
    const el = video.current!
    return cropOf({ width: el.videoWidth, height: el.videoHeight }, el.getBoundingClientRect(), (area.current ?? el.parentElement!).getBoundingClientRect(), area.current ? margin : 0)
  }

  useEffect(() => {
    let active = true
    let opening = false
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    let check: ReturnType<typeof setTimeout> | undefined
    const el = video.current!
    const stop = () => stream?.getTracks().forEach((t) => t.stop())

    const connect = async () => {
      if (opening) return
      opening = true
      try {
        const next = await openCamera()
        if (!active) return next.getTracks().forEach((t) => t.stop())
        stop()
        stream = next
        const [track] = next.getVideoTracks()
        track.addEventListener('ended', wake)
        el.srcObject = next
        // Das Bild läuft durch autoPlay an, auch wenn play() hier abgelehnt wird
        el.play().catch(() => {})
        setTorch(null)
        const until = Date.now() + LIGHT_WAIT
        const ask = () => {
          if (!active || stream !== next) return
          if (hasLight(track)) setTorch({ track, on: false })
          else if (Date.now() < until) setTimeout(ask, 250)
        }
        ask()
      } catch (e) {
        if (!active) return
        latest.current.onError(refused(e) ? 'blocked' : occupied(e) ? 'busy' : 'missing')
      } finally {
        opening = false
      }
    }
    /** Nach einem Wechsel zu einer anderen App hält das Handy das Bild an oder beendet es. Das Licht geht dabei aus. */
    const wake = () => {
      if (!active) return
      clearTimeout(check)
      if (document.visibilityState !== 'visible') {
        if (lamp.current?.on) light(lamp.current.track, false)
        return
      }
      if (stream?.getVideoTracks()[0]?.readyState !== 'live') return void connect()
      el.play().catch(() => {})
      if (!el.requestVideoFrameCallback) return
      let moves = false
      el.requestVideoFrameCallback(() => { moves = true })
      check = setTimeout(() => { if (!moves && document.visibilityState === 'visible') { stop(); connect() } }, STUCK)
    }
    document.addEventListener('visibilitychange', wake)
    connect()

    const confirm = createConfirmer()
    let misses = 0
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    const look = async () => {
      if (!active) return
      let pause = 120
      if (!latest.current.paused && el.readyState >= 2 && el.videoWidth) {
        try {
          const detect = await loadDetector()
          const frame = visible(0.05)
          // Klappt es nicht gleich, sieht jeder zweite Blick auch neben das Viereck und dreht das Bild. Es zählt weiter nur, was mittig darin liegt.
          const wide = misses > 3 && misses % 2 === 1
          const box = wide ? visible(0.5) : frame
          const view = viewOf(box, wide && misses % 4 === 3)
          canvas.width = view.width
          canvas.height = view.height
          ctx.translate(view.width / 2, view.height / 2)
          ctx.scale(view.scale, view.scale)
          ctx.rotate(view.angle)
          ctx.drawImage(el, box.x, box.y, box.width, box.height, -box.width / 2, -box.height / 2, box.width, box.height)
          const found = (await detect(canvas)).filter((f) => f.share > 0.15 && inside(view.back(f.x, f.y), frame))
          // Nach einem Treffer gleich noch einmal genauso hinsehen, denn erst zwei gleiche zählen
          if (!found.length) misses++
          for (const f of found) {
            const code = active && !latest.current.paused ? confirm(f.value, f.format) : null
            if (code) {
              misses = 0
              navigator.vibrate?.(60)
              latest.current.onCode(code)
              break
            }
          }
        } catch {
          pause = 3000
          if (active && !latest.current.paused) latest.current.onBlind()
        }
      }
      timer = setTimeout(look, pause)
    }
    look()
    return () => {
      active = false
      clearTimeout(timer)
      clearTimeout(check)
      document.removeEventListener('visibilitychange', wake)
      stop()
      el.srcObject = null
    }
  }, [])

  useImperativeHandle(ref, () => ({
    // Nur den sichtbaren Ausschnitt oder den Rahmen, so ist die Schrift auf Packungen größer
    shoot: async () => {
      const el = video.current
      // Wer schon drückt, während die Kamera noch angeht, bekommt sein Foto, sobald das Bild da ist
      if (el && !el.videoWidth) await Promise.race([new Promise((done) => el.addEventListener('loadeddata', done, { once: true })), new Promise((done) => setTimeout(done, 3000))])
      if (!el?.videoWidth) return null
      const { x, y, width, height } = visible(0.06)
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      canvas.getContext('2d')!.drawImage(el, x, y, width, height, 0, 0, width, height)
      return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.94))
    },
  }), [])

  return <>
    <video ref={video} className={`camera-view${near ? ' near' : ''}`} autoPlay playsInline muted aria-label="Kamerabild" />
    {torch && <button type="button" className="glass-button dark torch" aria-label="Licht" aria-pressed={torch.on} onClick={() => light(torch.track, !torch.on)}><Flashlight size={22} /></button>}
  </>
}
