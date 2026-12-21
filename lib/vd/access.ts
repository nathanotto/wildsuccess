import type { SupabaseClient } from '@supabase/supabase-js'

export interface VdGate {
  isMember: boolean
  restrictToVd: boolean
}

/**
 * Vote Daily membership, read with the signed-in user's client.
 * A missing vd_members table fails open so the personal app keeps working
 * before migration 043 is applied.
 * Someone invited only to /vd is restricted when they are not a full or
 * admin user and they do not already belong to a mission.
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
  if (!member.vd_only) return { isMember: true, restrictToVd: false }

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('app_role')
    .eq('id', userId)
    .maybeSingle()
  const role = profile?.app_role
  if (role === 'admin' || role === 'full') return { isMember: true, restrictToVd: false }

  const { count, error: missionError } = await supabase
    .from('mission_participants')
    .select('mission_id', { count: 'exact', head: true })
    .eq('user_id', userId)
  if (!missionError && (count ?? 0) > 0) return { isMember: true, restrictToVd: false }

  return { isMember: true, restrictToVd: true }
}
