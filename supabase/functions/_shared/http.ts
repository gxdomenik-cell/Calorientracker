const PAGES_ORIGIN = 'https://gxdomenik-cell.github.io'

export function isAllowedOrigin(origin: string | null): boolean {
  return origin === PAGES_ORIGIN || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin ?? '')
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

export const fail = (status: number, error: string, message: string, extra: Record<string, unknown> = {}) =>
  json({ error, message, ...extra }, status)

export const missingSecret = (name: string) =>
  fail(503, 'missing_secret', `In Supabase fehlt noch das Secret ${name}.`, { secret: name })

export const notMember = () => fail(403, 'not_member', 'Dieses Konto ist nicht freigeschaltet.')

/** Beantwortet OPTIONS, lässt nur POST zu und setzt CORS nur für die eigene App. */
export function withCors(handler: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    const origin = req.headers.get('Origin')
    const headers: Record<string, string> = { Vary: 'Origin' }
    if (isAllowedOrigin(origin)) {
      headers['Access-Control-Allow-Origin'] = origin!
      headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
      headers['Access-Control-Allow-Headers'] = 'authorization, apikey, content-type, x-client-info'
      headers['Access-Control-Max-Age'] = '86400'
    }
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    let res: Response
    if (req.method !== 'POST') res = fail(405, 'method', 'Nur POST ist erlaubt.')
    else {
      try {
        res = await handler(req)
      } catch (e) {
        // Nur die Fehlerart, nie Inhalte protokollieren
        console.error('error', e instanceof Error ? e.name : 'unknown')
        res = fail(500, 'server', 'Da ist etwas schiefgegangen. Bitte versuch es noch einmal.')
      }
    }
    const out = new Response(res.body, res)
    for (const [k, v] of Object.entries(headers)) out.headers.set(k, v)
    return out
  }
}
