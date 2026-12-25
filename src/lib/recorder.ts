// Aufnahme fürs Einsprechen. Der Ton bleibt im Arbeitsspeicher und ist nach dem Abschicken weg.
const TYPES = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/ogg;codecs=opus']
/** Länger redet niemand über eine Mahlzeit. */
export const MAX_SECONDS = 45

export type MicTrouble = 'blocked' | 'missing'
export class MicError extends Error {
  trouble: MicTrouble
  constructor(trouble: MicTrouble) {
    super(trouble)
    this.trouble = trouble
  }
}
export interface Recording {
  /** Wie laut es gerade ist, 0 bis 1. null: Der Browser verrät es nicht. */
  level: () => number | null
  stop: () => Promise<Blob>
  cancel: () => void
}

/** Startet das Mikrofon. Der Browser fragt beim ersten Mal nach der Erlaubnis. */
export async function record(): Promise<Recording> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new MicError('missing')
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } })
  } catch (e) {
    throw new MicError(e instanceof DOMException && e.name === 'NotFoundError' ? 'missing' : 'blocked')
  }
  const type = TYPES.find((t) => MediaRecorder.isTypeSupported(t))
  const recorder = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 48_000 })
  const parts: Blob[] = []
  recorder.addEventListener('dataavailable', (e) => { if (e.data.size) parts.push(e.data) })
  const context = 'AudioContext' in window ? new AudioContext() : null
  const analyser = context?.createAnalyser()
  if (context && analyser) {
    analyser.fftSize = 512
    context.createMediaStreamSource(stream).connect(analyser)
    context.resume().catch(() => {})
  }
  const samples = new Uint8Array(512)
  const free = () => { stream.getTracks().forEach((t) => t.stop()); if (context?.state !== 'closed') context?.close().catch(() => {}) }
  recorder.start()
  return {
    level: () => {
      if (!analyser || context?.state !== 'running') return null
      analyser.getByteTimeDomainData(samples)
      const loud = Math.sqrt(samples.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / samples.length)
      return Math.min(1, loud * 5)
    },
    stop: () => new Promise((resolve) => {
      const done = () => { free(); resolve(new Blob(parts, { type: recorder.mimeType || type || 'audio/mp4' })) }
      if (recorder.state === 'inactive') return done()
      recorder.addEventListener('stop', done, { once: true })
      recorder.stop()
    }),
    cancel: () => { if (recorder.state !== 'inactive') recorder.stop(); free() },
  }
}

/** Für den Weg zum Server: Art und Inhalt der Aufnahme. */
export const encodeAudio = (blob: Blob) => new Promise<{ type: string; data: string }>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve({ type: blob.type.split(';')[0], data: String(reader.result).split(',')[1] ?? '' })
  reader.onerror = () => reject(new Error('read'))
  reader.readAsDataURL(blob)
})
