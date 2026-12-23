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
      own: async () => {
        const { data, error } = await admin.from('kz_products').select('barcode,name,brand,base_unit,serving,image:image_url,kcal,protein,carbs,fat,sugar,fiber,sat_fat,salt')
          .eq('user_id', user).not('barcode', 'is', null).order('updated_at', { ascending: false }).limit(300)
        if (error) throw new Error('products')
        return data.map((p: Record<string, unknown>) => ({ ...p, size: null, prepared: false, own: true }))
      },
      catalog: async (query) => {
        const { data, error } = await admin.rpc('kz_search_catalog', { q: query, max_rows: 25 })
          .select('barcode,name,brand,base_unit,serving,size,image,tags,kcal,protein,carbs,fat,sugar,fiber,sat_fat,salt')
        if (error) throw new Error('catalog')
        return data.map((p: Record<string, unknown>) => ({ ...p, prepared: false }))
      },
    })
  })),
}
