import { fail, json } from '../_shared/http.ts'
import { createKeys, type Keys, pass } from './push.ts'

export interface RemindDeps {
  /** null heißt: Das Kennwort stimmt nicht. */
  start: (secret: string) => Promise<{ public: string | null; private: string | null; endpoints: string[] } | null>
  store: (secret: string, keys: Keys) => Promise<void>
  drop: (endpoints: string[]) => Promise<void>
  fetch: typeof fetch
  now: () => number
}

/** Ansprechpartner für die Zustelldienste, bewusst ohne E-Mail. */
const SUBJECT = 'https://gxdomenik-cell.github.io/Calorientracker/'
/** Kommt die Nachricht nicht in drei Stunden an, ist der Abend vorbei. */
const TTL = 3 * 3600

/** Ruft nur die Datenbank auf, zu jeder vollen Stunde am Abend. */
export async function handleRemind(req: Request, deps: RemindDeps): Promise<Response> {
  const secret = req.headers.get('x-kz-secret') ?? ''
  const due = /^[0-9a-f]{64}$/.test(secret) ? await deps.start(secret) : null
  if (!due) return fail(403, 'forbidden', 'Kein Zugriff.')
  if (!due.public || !due.private) {
    // Beim allerersten Mal. Vorher kann sich auch noch kein Gerät angemeldet haben.
    await deps.store(secret, await createKeys())
    return json({ sent: 0, created: true })
  }
  const keys = { public: due.public, private: due.private }
  const passes = new Map<string, Promise<string>>()
  const gone: string[] = []
  const results = await Promise.all(due.endpoints.map(async (endpoint) => {
    const { origin } = new URL(endpoint)
    if (!passes.has(origin)) passes.set(origin, pass(keys, origin, SUBJECT, deps.now()))
    try {
      const res = await deps.fetch(endpoint, {
        method: 'POST', headers: { Authorization: await passes.get(origin)!, TTL: String(TTL), Urgency: 'normal', Topic: 'abend', 'Content-Length': '0' },
        redirect: 'manual', signal: AbortSignal.timeout(10_000),
      })
      // Abgemeldet oder App gelöscht
      if (res.status === 404 || res.status === 410) gone.push(endpoint)
      return res.status
    } catch {
      return 0
    }
  }))
  if (gone.length) await deps.drop(gone)
  // Nur Zahlen, keine Adressen
  console.log(JSON.stringify({ statuses: results }))
  return json({ sent: results.filter((s) => s >= 200 && s < 300).length, failed: results.filter((s) => s < 200 || s >= 300).length })
}
