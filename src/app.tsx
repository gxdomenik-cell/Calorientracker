import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { AppError, cache, messageOf } from './lib/api.ts'
import type { Drunk } from './lib/monsters.ts'
import type { Settings } from './lib/types.ts'

export interface AppState {
  user: string
  settings: Settings
  setSettings: (s: Settings) => void
  /** Zählt hoch, sobald sich Tagebuchdaten ändern. */
  version: number
  changed: () => void
  toast: (text: string) => void
  /** Nach dem Speichern einer Mahlzeit. Ist ein Monster dabei, gibt es eine Karte und die Antwort ist true. */
  drunk: (fresh: Drunk[], old?: Drunk[]) => boolean
}
export const AppContext = createContext<AppState>(null as unknown as AppState)
export const useApp = () => useContext(AppContext)

/** Lädt Daten, zeigt solange die zuletzt gespeicherten und meldet, wenn sie nicht frisch sind. */
export function useData<T>(key: string, load: () => Promise<T>) {
  const { version, user } = useApp()
  const cacheKey = `${user}:${key}`
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>(() => ({ key: cacheKey, data: cache.get<T>(cacheKey) }))
  const loader = useRef(load)
  loader.current = load
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setState((s) => (s.key === cacheKey ? { ...s, error: undefined } : { key: cacheKey, data: cache.get<T>(cacheKey) }))
    loader.current().then(
      (data) => {
        if (!active) return
        cache.set(cacheKey, data)
        setState({ key: cacheKey, data })
      },
      (e) => active && setState((s) => ({ ...s, key: cacheKey, error: messageOf(e) })),
    )
    return () => { active = false }
  }, [cacheKey, version, attempt])

  const current = state.key === cacheKey ? state : { key: cacheKey, data: cache.get<T>(cacheKey) as T | undefined, error: undefined }
  return { data: current.data, error: current.error, retry: useCallback(() => setAttempt((n) => n + 1), []) }
}

/** Führt eine Aktion aus und merkt sich, ob sie läuft und ob sie scheiterte. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = useCallback(async (action: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      if (!(e instanceof AppError)) console.error(e)
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }, [])
  return { busy, error, setError, run }
}
