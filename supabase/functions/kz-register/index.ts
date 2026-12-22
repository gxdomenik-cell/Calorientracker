import { withSupabase } from 'npm:@supabase/server@1'
import { withCors } from '../_shared/http.ts'
import { handleRegister } from './handler.ts'

export default {
  // Kein Login nötig: Der Einladungscode ist die Prüfung.
  fetch: withCors(withSupabase({ auth: 'none', cors: 'disabled' }, (req, ctx) => {
    const admin = ctx.supabaseAdmin
    return handleRegister(req, {
      env: (name) => Deno.env.get(name),
      countFails: async () => {
        const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
        const { count, error } = await admin.from('kz_register_fails')
          .select('id', { count: 'exact', head: true }).gte('created_at', since)
        if (error) throw new Error('fails')
        return count ?? 0
      },
      addFail: async () => {
        const { error } = await admin.from('kz_register_fails').insert({})
        if (error) throw new Error('addFail')
      },
      countMembers: async () => {
        const { count, error } = await admin.from('kz_members').select('user_id', { count: 'exact', head: true })
        if (error) throw new Error('members')
        return count ?? 0
      },
      createUser: async (email, password) => {
        const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
        return error ? { exists: error.code === 'email_exists' } : { id: data.user.id }
      },
      addMember: async (id, max) => {
        const { data, error } = await admin.rpc('kz_add_member', { p_user: id, p_max: max })
        if (error) throw new Error('addMember')
        return data === true
      },
      deleteUser: async (id) => {
        const { error } = await admin.auth.admin.deleteUser(id)
        if (error) throw new Error('deleteUser')
      },
      saveName: async (id, name) => {
        const { error } = await admin.from('kz_settings').upsert({ user_id: id, display_name: name })
        if (error) throw new Error('saveName')
      },
    })
  })),
}
