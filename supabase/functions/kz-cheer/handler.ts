import { fail, json, notMember } from '../_shared/http.ts'
import { type Device, pass, seal, SUBJECT } from '../_shared/push.ts'

export type Cheer = { error: 'not_member' } | { error: 'unknown' } | { error: 'wait'; seconds: number } | { error?: undefined; name: string | null; public: string | null; private: string | null; devices: Device[] }
export interface CheerDeps {
  /** Merkt sich die Anfeuerung und nennt die Geräte der anderen Person. */
  cheer: (friend: string) => Promise<Cheer>
  drop: (endpoints: string[]) => Promise<void>
  fetch: typeof fetch
  now: () => number
}
/** Ist das Handy länger aus, sieht man es beim nächsten Öffnen der App. */
const TTL = 12 * 3600

/** Feuert jemanden an. pushed: Mindestens ein Handy bekommt die Nachricht sofort. */
export async function handleCheer(req: Request, deps: CheerDeps): Promise<Response> {
  const friend = (await req.json().catch(() => null) as { friend?: unknown } | null)?.friend
  if (typeof friend !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(friend)) return fail(400, 'invalid', 'Diese Person gibt es nicht.')
  const cheer = await deps.cheer(friend)
  if (cheer.error === 'not_member') return notMember()
  if (cheer.error === 'unknown') return fail(404, 'unknown', 'Diese Person gibt es nicht mehr.')
  if (cheer.error === 'wait') return fail(429, 'wait', `Gerade erst angefeuert. In ${Math.max(1, Math.ceil(cheer.seconds / 60))} Min. geht es wieder.`, { retry_after: cheer.seconds })
  if (!cheer.public || !cheer.private || !cheer.devices.length) return json({ pushed: false })

  const keys = { public: cheer.public, private: cheer.private }
  const who = cheer.name ?? 'Jemand'
  const note = JSON.stringify({ title: `${who} hat dich angefeuert!`, body: 'Weiter so, du schaffst das!', tag: `anfeuern-${who}`, page: '#/freunde' })
  const gone: string[] = []
  const results = await Promise.all(cheer.devices.map(async (device) => {
    try {
      const [body, auth] = await Promise.all([seal(note, device), pass(keys, new URL(device.endpoint).origin, SUBJECT, deps.now())])
      const res = await deps.fetch(device.endpoint, {
        method: 'POST', body, headers: { Authorization: auth, TTL: String(TTL), Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream' },
        redirect: 'manual', signal: AbortSignal.timeout(10_000),
      })
      // Abgemeldet oder App gelöscht
      if (res.status === 404 || res.status === 410) gone.push(device.endpoint)
      return res.status
    } catch {
      return 0
    }
  }))
  // Die Nachricht ist schon unterwegs, Aufräumen darf sie nicht mehr scheitern lassen
  if (gone.length) await deps.drop(gone).catch(() => {})
  // Nur Zahlen, keine Namen und keine Adressen
  console.log(JSON.stringify({ statuses: results }))
  return json({ pushed: results.some((s) => s >= 200 && s < 300) })
}
