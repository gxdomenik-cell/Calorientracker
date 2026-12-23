import { fail, json, missingSecret, notMember } from '../_shared/http.ts'
import { normalizeProduct, OFF, offHeaders, PRODUCT_FIELDS, rankProducts, searchProducts } from '../_shared/off.ts'

export interface BarcodeDeps {
  env: (name: string) => string | undefined
  isMember: () => Promise<boolean>
  fetch: typeof fetch
}

type Json = Record<string, unknown>
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {})
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/** Prüfziffer nach GS1, gilt für 8 bis 14 Stellen. */
export function validGtin(code: string): boolean {
  if (!/^\d{8,14}$/.test(code)) return false
  let sum = 0
  for (let i = code.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) sum += Number(code[i]) * weight
  return (10 - (sum % 10)) % 10 === Number(code[code.length - 1])
}

export async function handleBarcode(req: Request, deps: BarcodeDeps): Promise<Response> {
  if (!(await deps.isMember())) return notMember()
  const contact = deps.env('KZ_CONTACT')
  if (!contact) return missingSecret('KZ_CONTACT')
  const body = await req.json().catch(() => null)
  if (typeof body?.search === 'string') {
    const query = body.search.replace(/\s+/g, ' ').trim().slice(0, 80)
    if (query.length < 3) return fail(400, 'search', 'Bitte gib mindestens drei Buchstaben ein.')
    try {
      const { list } = rankProducts({ brand: '', product: query, text: '', amount: null }, await searchProducts(deps.fetch, contact, query, 9000))
      return json({ products: list })
    } catch {
      return fail(504, 'off_timeout', 'Die Produktdatenbank antwortet gerade nicht.')
    }
  }
  const barcode = text(body?.barcode)
  if (!validGtin(barcode)) return fail(400, 'barcode', 'Diese Nummer ist kein gültiger Barcode.')

  let res: Response
  try {
    res = await deps.fetch(`${OFF}/api/v3.6/product/${barcode}?fields=${PRODUCT_FIELDS}`, {
      headers: offHeaders(contact),
      signal: AbortSignal.timeout(12_000),
    })
  } catch {
    return fail(504, 'off_timeout', 'Die Produktdatenbank antwortet gerade nicht.')
  }
  if (res.status === 404) return json({ found: false })
  if (res.status === 429 || res.status === 503)
    return fail(429, 'off_busy', 'Die Produktdatenbank ist gerade ausgelastet. Bitte warte eine Minute.', { retry_after: 60 })
  if (!res.ok) return fail(502, 'off_error', 'Die Produktdatenbank antwortet gerade nicht.')
  const data = obj(await res.json().catch(() => null))
  if (Object.keys(obj(data.product)).length === 0) return json({ found: false })
  return json({ found: true, product: normalizeProduct(barcode, obj(data.product)) })
}
