import type { SupabaseClient } from '@supabase/supabase-js'

export interface VdGate {
  isMember: boolean
  restrictToVd: boolean
}

/**
 * Vote Daily membership, read only from vd_members.
 * A missing table fails open so the personal app keeps working
 * before the Vote Daily migration is applied.
 * vd_only members may open Vote Daily and nothing else.
 */
export async function loadVdGate(supabase: SupabaseClient, userId: string): Promise<VdGate> {
  const { data: member, error } = await supabase
    .from('vd_members')
    .select('vd_only, status')
    .eq('user_id', userId)
    .maybeSingle()

  if (error || !member || member.status !== 'active') {
    return { isMember: false, restrictToVd: false }
  }
  return { isMember: true, restrictToVd: member.vd_only === true }
}

export function isVdHost(hostHeader: string | null): boolean {
  const host = (hostHeader || '').split(',')[0].trim().split(':')[0].toLowerCase()
  return host === 'vd.wildsuccess.co' || host.startsWith('vd.')
}
