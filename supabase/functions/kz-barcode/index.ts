import { withSupabase } from 'npm:@supabase/server@1'
import { withCors } from '../_shared/http.ts'
import { isMember } from '../_shared/member.ts'
import { handleBarcode } from './handler.ts'

export default {
  fetch: withCors(withSupabase({ auth: 'user', cors: 'disabled', errors: { detailed: false } }, (req, ctx) =>
    handleBarcode(req, {
      env: (name) => Deno.env.get(name),
      fetch,
      isMember: () => isMember(ctx.supabaseAdmin, ctx.userClaims?.id),
    }))),
}
