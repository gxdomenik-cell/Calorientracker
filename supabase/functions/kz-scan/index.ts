import { withSupabase } from 'npm:@supabase/server@1'
import { withCors } from '../_shared/http.ts'
import { isMember } from '../_shared/member.ts'
import { handleScan } from './handler.ts'

export default {
  fetch: withCors(withSupabase({ auth: 'user', cors: 'disabled', errors: { detailed: false } }, (req, ctx) => {
    const admin = ctx.supabaseAdmin
    const user = ctx.userClaims!.id
    return handleScan(req, {
      env: (name) => Deno.env.get(name),
      fetch,
      isMember: () => isMember(admin, user),
      reserve: async (mode, limit) => {
        const { data, error } = await admin.rpc('kz_reserve_scan', { p_user: user, p_mode: mode, p_limit: limit })
        if (error) throw new Error('reserve')
        return data
      },
      release: async (id) => {
        await admin.from('kz_scan_log').delete().eq('id', id).eq('user_id', user)
      },
      candidates: async (terms) => {
        const { data, error } = await admin.rpc('kz_match_foods', { terms, max_rows: 8 })
        if (error) throw new Error('foods')
        return data
      },
    })
  })),
}
