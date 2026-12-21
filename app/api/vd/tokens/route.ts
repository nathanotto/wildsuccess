import { resolvePerson } from '@/lib/vd/actor'
import { serviceClient } from '@/lib/vd/store'
import { newAgentToken } from '@/lib/vd/tokens'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const resolved = await resolvePerson(request)
    if ('error' in resolved) return NextResponse.json({ error: resolved.error }, { status: resolved.status })
    const sb = serviceClient()
    const { data, error } = await sb
      .from('vd_agent_tokens')
      .select('id, label, token_prefix, created_at, revoked_at, last_used_at')
      .eq('user_id', resolved.actor.userId)
      .order('created_at', { ascending: false })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ tokens: data ?? [] })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not load tokens.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const resolved = await resolvePerson(request)
    if ('error' in resolved) return NextResponse.json({ error: resolved.error }, { status: resolved.status })
    const body = await request.json().catch(() => ({})) as { label?: string }
    const label = (body.label || 'Agent').trim().slice(0, 80) || 'Agent'
    const minted = newAgentToken()
    const sb = serviceClient()
    const { data, error } = await sb.from('vd_agent_tokens').insert({
      user_id: resolved.actor.userId,
      label,
      token_hash: minted.token_hash,
      token_prefix: minted.token_prefix,
    }).select('id, label, token_prefix, created_at').single()
    if (error || !data) return NextResponse.json({ error: error?.message || 'Could not create a token.' }, { status: 500 })
    return NextResponse.json({ ...data, token: minted.token }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not create a token.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
