import { withSupabase } from 'npm:@supabase/server@1'
import { withCors } from '../_shared/http.ts'
import { handleRemind } from './handler.ts'

export default {
  // Kein Login: Die Datenbank weist sich mit einem Kennwort aus, das nur sie kennt.
  fetch: withCors(withSupabase({ auth: 'none', cors: 'disabled' }, (req, ctx) => {
    const admin = ctx.supabaseAdmin
    return handleRemind(req, {
      fetch,
      now: () => Date.now(),
      start: async (secret) => {
        const { data, error } = await admin.rpc('kz_remind_start', { p_secret: secret })
        if (error) throw new Error('start')
        return data
      },
      store: async (secret, keys) => {
        const { error } = await admin.rpc('kz_push_store', { p_secret: secret, p_public: keys.public, p_private: keys.private })
        if (error) throw new Error('store')
      },
      drop: async (endpoints) => {
        const { error } = await admin.from('kz_push').delete().in('endpoint', endpoints)
        if (error) throw new Error('drop')
      },
    })
  })),
}
