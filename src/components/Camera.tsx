import { Flashlight } from 'lucide-react'
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { createConfirmer } from '../lib/barcode.ts'
import { loadDetector } from '../lib/detector.ts'

export interface CameraHandle { shoot: () => Promise<Blob | null> }

/** Live-Bild. Strichcodes liest das Handy nebenbei selbst, ein Foto entsteht erst auf Knopfdruck. */
export function Camera({ ref, paused, onCode, onError }: { ref: Ref<CameraHandle>; paused: boolean; onCode: (code: string) => void; onError: (blocked: boolean) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const latest = useRef({ paused, onCode, onError })
  latest.current = { paused, onCode, onError }
  const [torch, setTorch] = useState<{ track: MediaStreamTrack; on: boolean } | null>(null)

  useEffect(() => {
    let active = true
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError')
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1440 } } })
      if (!active) return stream.getTracks().forEach((t) => t.stop())
      const el = video.current!
      el.srcObject = stream
      await el.play()
      const [track] = stream.getVideoTracks()
      if ((track.getCapabilities?.() as { torch?: boolean } | undefined)?.torch) setTorch({ track, on: false })
      const detect = await loadDetector()
      const confirm = createConfirmer()
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      const look = async () => {
        if (!active) return
        if (!latest.current.paused && el.readyState >= 2 && el.videoWidth) {
          const scale = Math.min(1, 1280 / Math.max(el.videoWidth, el.videoHeight))
          canvas.width = Math.round(el.videoWidth * scale)
          canvas.height = Math.round(el.videoHeight * scale)
          ctx.drawImage(el, 0, 0, canvas.width, canvas.height)
          for (const f of await detect(canvas)) {
            const code = active && !latest.current.paused && f.share > 0.15 ? confirm(f.value, f.format) : null
            if (code) {
              navigator.vibrate?.(60)
              latest.current.onCode(code)
              break
            }
          }
        }
        timer = setTimeout(look, 120)
      }
      look()
    }
    start().catch((e) => { if (active) latest.current.onError(e?.name === 'NotAllowedError') })
    return () => {
      active = false
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  useImperativeHandle(ref, () => ({
    // Nur den sichtbaren Ausschnitt, so ist die Schrift auf Packungen größer
    shoot: async () => {
      const el = video.current
      if (!el?.videoWidth) return null
      const view = el.clientWidth / el.clientHeight
      const frame = el.videoWidth / el.videoHeight
      const w = frame > view ? el.videoHeight * view : el.videoWidth
      const h = frame > view ? el.videoHeight : el.videoWidth / view
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(w)
      canvas.height = Math.round(h)
      canvas.getContext('2d')!.drawImage(el, (el.videoWidth - w) / 2, (el.videoHeight - h) / 2, w, h, 0, 0, canvas.width, canvas.height)
      return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.94))
    },
  }), [])

  return <>
    <video ref={video} className="camera-view" playsInline muted aria-label="Kamerabild" />
    {torch && <button type="button" className="glass-button dark torch" aria-label="Licht" aria-pressed={torch.on} onClick={() => {
      torch.track.applyConstraints({ advanced: [{ torch: !torch.on } as MediaTrackConstraintSet] }).then(() => setTorch({ ...torch, on: !torch.on }), () => setTorch(null))
    }}><Flashlight size={22} /></button>}
  </>
}
