import { withSupabase } from 'npm:@supabase/server@1'
import { withCors } from '../_shared/http.ts'
import { isMember } from '../_shared/member.ts'
import { handleImport } from './handler.ts'

// Fest eingetragen: genau diese Datei beim genauen Commit, keine Eingaben von außen
const SOURCE = 'https://raw.githubusercontent.com/gxdomenik-cell/Calorientracker/98532e0445d68005ccdc4cda6a2f74abaf1dab75/data/products.tsv'

export default {
  fetch: withCors(withSupabase({ auth: 'user', cors: 'disabled', errors: { detailed: false } }, (_req, ctx) => {
    const admin = ctx.supabaseAdmin
    return handleImport({
      isMember: () => isMember(admin, ctx.userClaims?.id),
      count: async () => {
        const { count, error } = await admin.from('kz_catalog').select('barcode', { count: 'exact', head: true })
        if (error) throw new Error('count')
        return count ?? 0
      },
      loadTsv: async () => {
        const res = await fetch(SOURCE, { signal: AbortSignal.timeout(30_000) })
        if (!res.ok) throw new Error('download')
        return res.text()
      },
      upsert: async (rows) => {
        const { error } = await admin.from('kz_catalog').upsert(rows, { onConflict: 'barcode' })
        if (error) throw new Error('upsert')
      },
    })
  })),
}
