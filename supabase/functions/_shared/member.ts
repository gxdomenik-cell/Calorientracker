// deno-lint-ignore no-explicit-any
export async function isMember(admin: any, userId: string | undefined): Promise<boolean> {
  if (!userId) return false
  const { data, error } = await admin.from('kz_members').select('user_id').eq('user_id', userId).maybeSingle()
  if (error) throw new Error('members')
  return data !== null
}
