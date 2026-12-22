import { fail, json, missingSecret } from '../_shared/http.ts'

export const MAX_MEMBERS = 4
export const MAX_FAILS = 20

export interface RegisterDeps {
  env: (name: string) => string | undefined
  countFails: () => Promise<number>
  addFail: () => Promise<void>
  countMembers: () => Promise<number>
  createUser: (email: string, password: string) => Promise<{ id?: string; exists?: boolean }>
  addMember: (id: string, max: number) => Promise<boolean>
  deleteUser: (id: string) => Promise<void>
  saveName: (id: string, name: string) => Promise<void>
}

/** Vergleicht über Hashes gleicher Länge, damit die Dauer nichts über den Code verrät. */
export async function sameSecret(a: string, b: string): Promise<boolean> {
  const hash = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
  const [x, y] = await Promise.all([hash(a), hash(b)])
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}

export async function handleRegister(req: Request, deps: RegisterDeps): Promise<Response> {
  const invite = deps.env('KZ_INVITE_CODE') ?? ''
  if (invite.length < 12) return missingSecret('KZ_INVITE_CODE')
  if ((await deps.countFails()) >= MAX_FAILS)
    return fail(429, 'locked', 'Zu viele Fehlversuche. Bitte versuch es morgen noch einmal.')

  const body = await req.json().catch(() => null)
  const text = (v: unknown) => (typeof v === 'string' ? v : '')
  const name = text(body?.name).trim()
  const email = text(body?.email).trim().toLowerCase()
  const password = text(body?.password)

  if (!(await sameSecret(text(body?.invite_code).trim(), invite))) {
    await deps.addFail()
    return fail(403, 'wrong_code', 'Der Einladungscode stimmt nicht.')
  }
  if (name.length < 1 || name.length > 40) return fail(400, 'name', 'Bitte gib einen Namen mit höchstens 40 Zeichen ein.')
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return fail(400, 'email', 'Bitte gib eine gültige E-Mail-Adresse ein.')
  if (password.length < 10) return fail(400, 'password', 'Das Passwort braucht mindestens 10 Zeichen.')
  if (new TextEncoder().encode(password).length > 72) return fail(400, 'password', 'Das Passwort ist zu lang.')

  const full = () => fail(409, 'full', 'Alle Plätze sind belegt.')
  if ((await deps.countMembers()) >= MAX_MEMBERS) return full()

  const user = await deps.createUser(email, password)
  if (!user.id) {
    // Neutral, damit niemand erfährt, welche E-Mails es gibt
    return fail(400, 'not_possible', 'Die Registrierung war nicht möglich. Bitte prüfe deine Angaben oder melde dich an.')
  }
  let added = false
  try {
    added = await deps.addMember(user.id, MAX_MEMBERS)
  } catch {
    await deps.deleteUser(user.id)
    return fail(500, 'server', 'Das hat nicht geklappt. Bitte versuch es noch einmal.')
  }
  if (!added) {
    await deps.deleteUser(user.id)
    return full()
  }
  // Der Name lässt sich später im Profil nachtragen, deshalb kein Abbruch
  await deps.saveName(user.id, name).catch(() => console.error('error', 'saveName'))
  return json({ ok: true })
}
