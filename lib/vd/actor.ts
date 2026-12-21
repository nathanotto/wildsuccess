import { createClient } from '@/lib/supabase/server'
import { personLabel, agentLabel } from './phrases'
import { serviceClient } from './store'
import { hashToken } from './tokens'
import type { Actor } from './types'

export type ActorResult = { actor: Actor } | { error: string; status: number }

export async function resolveActor(request: Request): Promise<ActorResult> {
  const header = request.headers.get('authorization') || ''
  const match = header.match(/^Bearer\s+(\S+)\s*$/i)
  if (match) return resolveToken(match[1])

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Sign in required.', status: 401 }
  return memberActor(user.id, false)
}

/** Settings actions belong to a person in the browser, not to a token. */
export async function resolvePerson(request: Request): Promise<ActorResult> {
  const header = request.headers.get('authorization') || ''
  if (/^Bearer\s+/i.test(header)) {
    return { error: 'Open settings in the browser to do this.', status: 403 }
  }
  return resolveActor(request)
}

async function resolveToken(token: string): Promise<ActorResult> {
  const sb = serviceClient()
  const { data: row } = await sb
    .from('vd_agent_tokens')
    .select('id, user_id, revoked_at')
    .eq('token_hash', hashToken(token))
    .maybeSingle()
  if (!row || row.revoked_at) return { error: 'Token is not valid.', status: 401 }
  const actor = await memberActor(row.user_id, true)
  if ('actor' in actor) {
    await sb.from('vd_agent_tokens').update({ last_used_at: new Date().toISOString() }).eq('id', row.id)
  }
  return actor
}

async function memberActor(userId: string, viaAgent: boolean): Promise<ActorResult> {
  const sb = serviceClient()
  const { data: member } = await sb
    .from('vd_members')
    .select('display_name, status')
    .eq('user_id', userId)
    .maybeSingle()
  if (!member || member.status !== 'active') {
    return { error: 'This account cannot open Vote Daily.', status: 403 }
  }
  const label = viaAgent ? agentLabel(member.display_name) : personLabel(member.display_name)
  return { actor: { userId, label, viaAgent } }
}
