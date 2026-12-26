// Web Push: Mitteilungen über die Zustelldienste von Apple, Google, Mozilla und Microsoft.
/** Ansprechpartner für die Zustelldienste, bewusst ohne E-Mail. */
export const SUBJECT = 'https://gxdomenik-cell.github.io/Calorientracker/'
const b64 = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes as ArrayBuffer))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const unb64 = (value: string) => Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
const utf8 = (value: string) => new TextEncoder().encode(value)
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

export interface Device { endpoint: string; p256dh: string; auth: string }
async function derive(salt: Uint8Array<ArrayBuffer>, secret: Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, length: number) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8))
}
const join = (...parts: Uint8Array[]) => { const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { all.set(p, at); at += p.length } return all }
/** Verschlüsselt nach RFC 8291: Nur das Gerät kann den Text lesen, der Zustelldienst nicht. fixed gibt es nur für die Prüfung mit dem Beispiel aus der Norm. */
export async function seal(message: string, device: Pick<Device, 'p256dh' | 'auth'>, fixed?: { pair: CryptoKeyPair; salt: Uint8Array<ArrayBuffer> }): Promise<Uint8Array<ArrayBuffer>> {
  const curve = { name: 'ECDH', namedCurve: 'P-256' }
  const pair = fixed?.pair ?? await crypto.subtle.generateKey(curve, true, ['deriveBits']) as CryptoKeyPair
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16))
  const theirs = unb64(device.p256dh)
  const ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, curve, false, []) }, pair.privateKey, 256))
  const secret = await derive(unb64(device.auth), shared, join(utf8('WebPush: info\0'), theirs, ours), 32)
  const key = await crypto.subtle.importKey('raw', await derive(salt, secret, utf8('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt'])
  const iv = await derive(salt, secret, utf8('Content-Encoding: nonce\0'), 12)
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(utf8(message), Uint8Array.of(2))))
  // Kopf: Salz, Blockgröße 4096, Länge und Wert unseres Schlüssels
  return join(salt, Uint8Array.of(0, 0, 16, 0, ours.length), ours, sealed)
}
