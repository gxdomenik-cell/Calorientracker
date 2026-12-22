/** Prüfziffer nach GS1, gilt für 8 bis 14 Stellen. */
export function validCheckDigit(code: string): boolean {
  if (!/^\d{8,14}$/.test(code)) return false
  let sum = 0
  for (let i = code.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) sum += Number(code[i]) * weight
  return (10 - (sum % 10)) % 10 === Number(code[code.length - 1])
}

/** Kurze UPC-E-Nummer in die volle UPC-A-Nummer umrechnen. */
export function expandUpcE(code: string): string | null {
  if (!/^[01]\d{7}$/.test(code)) return null
  const [ns, a, b, c, d, e, last, check] = code
  const middle = last <= '2' ? `${a}${b}${last}0000${c}${d}${e}`
    : last === '3' ? `${a}${b}${c}00000${d}${e}`
    : last === '4' ? `${a}${b}${c}${d}00000${e}`
    : `${a}${b}${c}${d}${e}0000${last}`
  return `${ns}${middle}${check}`
}

/** Liefert eine einheitliche Nummer (EAN-8 oder EAN-13) oder null, wenn sie nicht stimmt. */
export function normalizeBarcode(raw: string, format?: string): string | null {
  const code = raw.replace(/\D/g, '')
  if (code.length === 8 && format !== 'upc_e' && validCheckDigit(code)) return code
  if (code.length === 8 && format !== 'ean_8') {
    const full = expandUpcE(code)
    return full && validCheckDigit(full) ? `0${full}` : null
  }
  if (code.length === 12 && validCheckDigit(code)) return `0${code}`
  return code.length !== 8 && validCheckDigit(code) ? code : null
}

/** Übernimmt eine Nummer erst nach zwei gleichen Lesungen hintereinander. */
export function createConfirmer() {
  let last: string | null = null
  return (raw: string, format?: string): string | null => {
    const code = normalizeBarcode(raw, format)
    if (code && code === last) return code
    if (code) last = code
    return null
  }
}
