// Web Push ohne Inhalt: Der Text der Nachricht steht fest in der App, über die Leitung geht nur ein Anstoß.
const b64 = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes as ArrayBuffer))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const text = (value: unknown) => b64(new TextEncoder().encode(JSON.stringify(value)))
const CURVE = { name: 'ECDSA', namedCurve: 'P-256' }

export interface Keys { public: string; private: string }
/** Einmaliges Schlüsselpaar, mit dem sich die App bei den Zustelldiensten ausweist. */
export async function createKeys(): Promise<Keys> {
  const pair = await crypto.subtle.generateKey(CURVE, true, ['sign', 'verify'])
  return { public: b64(await crypto.subtle.exportKey('raw', pair.publicKey)), private: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey)) }
}

/** Ausweis nach RFC 8292, gilt nur für einen Zustelldienst. */
export async function pass(keys: Keys, origin: string, subject: string, now: number): Promise<string> {
  const key = await crypto.subtle.importKey('jwk', JSON.parse(keys.private), CURVE, false, ['sign'])
  const body = `${text({ typ: 'JWT', alg: 'ES256' })}.${text({ aud: origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })}`
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(body))
  return `vapid t=${body}.${b64(signature)}, k=${keys.public}`
}
