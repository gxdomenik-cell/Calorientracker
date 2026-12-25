// Ist das Mikrofon gesperrt, wie in der Claude-App auf dem Handy, tut die Testversion so, als hörte sie zu. Der Satz ist hier sowieso ein Beispiel.
import { MicError, type Recording, record as real } from '../src/lib/recorder.ts'

export { encodeAudio, MAX_SECONDS, MicError, type MicTrouble, type Recording } from '../src/lib/recorder.ts'

export const record = (): Promise<Recording> => real().catch((e) => {
  if (!(e instanceof MicError)) throw e
  return { level: () => null, stop: async () => new Blob(['Beispiel'.repeat(200)], { type: 'audio/mp4' }), cancel: () => {} }
})
