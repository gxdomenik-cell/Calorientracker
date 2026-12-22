import { useEffect, useRef, useState } from 'react'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { createConfirmer } from '../lib/barcode.ts'

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as const

/** Liest Barcodes direkt auf dem Gerät. Kein Bild verlässt das Handy. */
export function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const handler = useRef(onCode)
  handler.current = onCode
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError')
      const [media, { BarcodeDetector, prepareZXingModule }] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } }),
        import('barcode-detector/ponyfill'),
      ])
      stream = media
      if (!active) return media.getTracks().forEach((t) => t.stop())
      prepareZXingModule({ overrides: { locateFile: () => wasmUrl } })
      const detector = new BarcodeDetector({ formats: [...FORMATS] })
      const confirm = createConfirmer()
      const el = video.current!
      el.srcObject = media
      await el.play()
      const look = async () => {
        if (!active) return
        if (el.readyState >= 2) {
          const found = await detector.detect(el).catch(() => [])
          for (const { rawValue, format } of found) {
            const code = active ? confirm(rawValue, format) : null
            if (code) {
              active = false
              navigator.vibrate?.(60)
              handler.current(code)
              return
            }
          }
        }
        timer = setTimeout(look, 120)
      }
      look()
    }
    start().catch((e) => {
      if (!active) return
      setError(e?.name === 'NotAllowedError' ? 'Die Kamera ist gesperrt. Erlaube sie in den Einstellungen deines Handys oder gib die Nummer ein.'
        : 'Die Kamera lässt sich nicht öffnen. Gib die Nummer unter dem Strichcode ein.')
    })
    return () => {
      active = false
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  if (error) return <p className="notice" role="alert">{error}</p>
  return (
    <div className="scanner">
      <video ref={video} playsInline muted aria-label="Kamerabild" />
      <span className="scan-frame" aria-hidden="true" />
      <p>Halte den Strichcode in den Rahmen.</p>
    </div>
  )
}
