import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { normalizeBarcode } from './barcode.ts'

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as const
type Source = HTMLCanvasElement | ImageBitmap
/** share: Anteil an der Bildbreite. x und y: Mitte des Strichcodes im Bild. */
export interface Seen { value: string; format: string; share: number; x: number; y: number }

let ready: Promise<(source: Source) => Promise<Seen[]>> | null = null

/** Liest Strichcodes direkt auf dem Gerät. */
export function loadDetector() {
  ready ??= import('barcode-detector/ponyfill').then(({ BarcodeDetector, prepareZXingModule }) => {
    prepareZXingModule({ overrides: { locateFile: () => wasmUrl } })
    const detector = new BarcodeDetector({ formats: [...FORMATS] })
    return async (source: Source) => {
      const { width } = source
      const found = await detector.detect(source).catch(() => [])
      return found.map(({ rawValue, format, boundingBox: b }) => ({ value: rawValue, format: format as string, share: Math.max(b.width, b.height) / Math.max(1, width), x: b.x + b.width / 2, y: b.y + b.height / 2 }))
    }
  }).catch((e) => { ready = null; throw e })
  return ready
}

/** Mehr braucht kein Strichcode. Fotos mit 50 Megapixeln wären sonst zu viel für den Speicher mancher Handys. */
const MAX_SIDE = 3000
async function open(photo: Blob): Promise<Source> {
  const image = await createImageBitmap(photo)
  const scale = MAX_SIDE / Math.max(image.width, image.height)
  if (scale >= 1) return image
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  canvas.getContext('2d', { willReadFrequently: true })!.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return canvas
}

/** Strichcode in einem fertigen Foto. Sonst zählt er nur, wenn er groß genug ist, um das Motiv zu sein, mit any auch klein im Hintergrund. */
export async function codeInPhoto(photo: Blob, any = false): Promise<string | null> {
  try {
    const [detect, image] = await Promise.all([loadDetector(), open(photo)])
    const found = await detect(image)
    if ('close' in image) image.close()
    else image.width = image.height = 0
    for (const f of found.sort((a, b) => b.share - a.share)) {
      const code = any || f.share > 0.2 ? normalizeBarcode(f.value, f.format) : null
      if (code) return code
    }
  } catch {
    // Dann eben ohne Strichcode
  }
  return null
}
