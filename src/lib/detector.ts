import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { normalizeBarcode } from './barcode.ts'

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as const
type Source = HTMLVideoElement | ImageBitmap | HTMLImageElement
export interface Seen { value: string; format: string; share: number }

let ready: Promise<(source: Source) => Promise<Seen[]>> | null = null

/** Liest Strichcodes direkt auf dem Gerät. share: Anteil an der Bildbreite. */
export function loadDetector() {
  ready ??= import('barcode-detector/ponyfill').then(({ BarcodeDetector, prepareZXingModule }) => {
    prepareZXingModule({ overrides: { locateFile: () => wasmUrl } })
    const detector = new BarcodeDetector({ formats: [...FORMATS] })
    return async (source: Source) => {
      const width = 'videoWidth' in source ? source.videoWidth : source.width
      const found = await detector.detect(source).catch(() => [])
      return found.map((f) => ({ value: f.rawValue, format: f.format as string, share: Math.max(f.boundingBox.width, f.boundingBox.height) / Math.max(1, width) }))
    }
  }).catch((e) => { ready = null; throw e })
  return ready
}

/** Strichcode in einem fertigen Foto. Nur, wenn er groß genug ist, um das Motiv zu sein. */
export async function codeInPhoto(photo: Blob): Promise<string | null> {
  try {
    const [detect, image] = await Promise.all([loadDetector(), createImageBitmap(photo)])
    const found = await detect(image)
    image.close()
    for (const f of found) {
      const code = f.share > 0.2 ? normalizeBarcode(f.value, f.format) : null
      if (code) return code
    }
  } catch {
    // Dann eben ohne Strichcode
  }
  return null
}
