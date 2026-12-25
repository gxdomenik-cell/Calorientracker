import { Flashlight } from 'lucide-react'
import { type Ref, type RefObject, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { createConfirmer } from '../lib/barcode.ts'
import { cropOf } from '../lib/crop.ts'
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

const WANTED: (MediaTrackConstraints | true)[] = [
  { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1440 } }, { facingMode: 'environment' }, true,
]
const refused = (e: unknown) => e instanceof DOMException && ['NotAllowedError', 'SecurityError'].includes(e.name)
async function openCamera(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError')
  let last: unknown
  for (const video of WANTED) {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: false, video })
    } catch (e) {
      if (refused(e)) throw e
      last = e
    }
  }
  throw last
}

/** Live-Bild. Strichcodes liest das Handy nebenbei selbst, ein Foto entsteht erst auf Knopfdruck. */
export function Camera(props: Props) {
  const { ref, area, near } = props
  const video = useRef<HTMLVideoElement>(null)
  const latest = useRef(props)
  latest.current = props
  const [torch, setTorch] = useState<{ track: MediaStreamTrack; on: boolean } | null>(null)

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
        setTorch((track.getCapabilities?.() as { torch?: boolean } | undefined)?.torch ? { track, on: false } : null)
      } catch (e) {
        if (!active) return
        const name = e instanceof DOMException ? e.name : ''
        latest.current.onError(refused(e) ? 'blocked' : ['NotReadableError', 'AbortError'].includes(name) ? 'busy' : 'missing')
      } finally {
        opening = false
      }
    }
    /** Nach einem Wechsel zu einer anderen App hält das iPhone das Bild an oder beendet es. */
    const wake = () => {
      if (!active || document.visibilityState !== 'visible') return
      if (stream?.getVideoTracks()[0]?.readyState === 'live') el.play().catch(() => {})
      else connect()
    }
    document.addEventListener('visibilitychange', wake)
    connect()

    const confirm = createConfirmer()
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    const look = async () => {
      if (!active) return
      let pause = 120
      if (!latest.current.paused && el.readyState >= 2 && el.videoWidth) {
        try {
          const detect = await loadDetector()
          const { x, y, width, height } = visible(0.05)
          const scale = Math.min(1, 1280 / Math.max(width, height))
          canvas.width = Math.round(width * scale)
          canvas.height = Math.round(height * scale)
          ctx.drawImage(el, x, y, width, height, 0, 0, canvas.width, canvas.height)
          for (const f of await detect(canvas)) {
            const code = active && !latest.current.paused && f.share > 0.15 ? confirm(f.value, f.format) : null
            if (code) {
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
    {torch && <button type="button" className="glass-button dark torch" aria-label="Licht" aria-pressed={torch.on} onClick={() => {
      torch.track.applyConstraints({ advanced: [{ torch: !torch.on } as MediaTrackConstraintSet] }).then(() => setTorch({ ...torch, on: !torch.on }), () => setTorch(null))
    }}><Flashlight size={22} /></button>}
  </>
}
