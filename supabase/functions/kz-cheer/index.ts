import { withSupabase } from 'npm:@supabase/server@1'
import { withCors } from '../_shared/http.ts'
import { type Cheer, handleCheer } from './handler.ts'

export default {
  fetch: withCors(withSupabase({ auth: 'user', cors: 'disabled', errors: { detailed: false } }, (req, ctx) => {
    const admin = ctx.supabaseAdmin
    return handleCheer(req, {
      fetch,
      now: () => Date.now(),
      cheer: async (friend) => {
        const { data, error } = await admin.rpc('kz_cheer', { p_user: ctx.userClaims?.id, p_friend: friend })
        if (error) throw new Error('cheer')
        return data as Cheer
      },
      drop: async (endpoints) => {
        const { error } = await admin.from('kz_push').delete().in('endpoint', endpoints)
        if (error) throw new Error('drop')
      },
    })
  })),
}
