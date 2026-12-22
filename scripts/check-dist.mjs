// Bricht den Bau ab, falls ein geheimer Schlüssel in die öffentliche App geraten ist.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const FORBIDDEN = [/sb_secret_\w{6}/, /gsk_\w{16}/, /service_role/, /SUPABASE_SERVICE/, /GROQ_API_KEY/, /KZ_INVITE_CODE/, /AIza[\w-]{30}/, /-----BEGIN [A-Z ]*PRIVATE KEY/]
const files = (await readdir('dist', { recursive: true, withFileTypes: true })).filter((f) => f.isFile())
if (files.length === 0) throw new Error('dist ist leer')
const hits = []
for (const f of files) {
  const path = join(f.parentPath, f.name)
  const text = await readFile(path, 'latin1')
  for (const rule of FORBIDDEN) if (rule.test(text)) hits.push(`${path}: ${rule}`)
  // Alte JWT-Schlüssel von Supabase tragen ihre Rolle im Mittelteil
  for (const [, part] of text.matchAll(/eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g))
    if (Buffer.from(part, 'base64url').toString().includes('service_role')) hits.push(`${path}: Dienstschlüssel`)
}
if (hits.length) {
  console.error(`Geheime Inhalte gefunden:\n${hits.join('\n')}`)
  process.exit(1)
}
console.log(`${files.length} Dateien geprüft, keine geheimen Schlüssel.`)
