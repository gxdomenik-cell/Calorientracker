import { useCallback, useEffect, useRef, useState } from 'react'
import { AppError, messageOf } from './api.ts'
import { prepareImage } from './image.ts'

export type ScanState = { step: 'idle' } | { step: 'working' } | { step: 'waiting'; seconds: number } | { step: 'error'; message: string }

const MAX_RETRIES = 2

/** Schickt ein Foto, eine Aufnahme oder einen Text zur Auswertung. Bei vollem Minutenlimit wartet die App und versucht es höchstens zweimal selbst. */
export function useScan<T>(send: (input: string, signal: AbortSignal) => Promise<T>, done: (result: T) => void) {
  const [state, setState] = useState<ScanState>({ step: 'idle' })
  const abort = useRef<AbortController | null>(null)
  const latest = useRef({ send, done })
  latest.current = { send, done }
  useEffect(() => () => abort.current?.abort(), [])

  const start = useCallback(async (input: Blob | string) => {
    abort.current?.abort()
    const control = new AbortController()
    abort.current = control
    const { signal } = control
    setState({ step: 'working' })
    try {
      const ready = typeof input === 'string' ? input : await prepareImage(input).catch(() => { throw new AppError('image', 'Dieses Foto lässt sich nicht öffnen. Bitte nimm ein anderes.') })
      for (let attempt = 0; ; attempt++) {
        if (signal.aborted) return
        try {
          const result = await latest.current.send(ready, signal)
          if (signal.aborted) return
          setState({ step: 'idle' })
          latest.current.done(result)
          return
        } catch (e) {
          if (signal.aborted) return
          if (!(e instanceof AppError) || e.code !== 'busy' || attempt >= MAX_RETRIES) throw e
          for (let seconds = Math.max(1, e.retryAfter); seconds > 0; seconds--) {
            setState({ step: 'waiting', seconds })
            await new Promise((r) => setTimeout(r, 1000))
            if (signal.aborted) return
          }
          setState({ step: 'working' })
        }
      }
    } catch (e) {
      const busy = e instanceof AppError && e.code === 'busy'
      setState({ step: 'error', message: busy ? 'Gerade ist zu viel los. Bitte versuch es in ein paar Minuten noch einmal.' : messageOf(e) })
    }
  }, [])
  const reset = useCallback(() => { abort.current?.abort(); setState({ step: 'idle' }) }, [])
  return { state, start, reset }
}
