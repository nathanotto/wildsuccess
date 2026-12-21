import { resolvePerson } from '@/lib/vd/actor'
import { serviceClient } from '@/lib/vd/store'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolved = await resolvePerson(request)
    if ('error' in resolved) return NextResponse.json({ error: resolved.error }, { status: resolved.status })
    const { id } = await params
    const sb = serviceClient()
    const { data, error } = await sb
      .from('vd_agent_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', resolved.actor.userId)
      .is('revoked_at', null)
      .select('id')
      .maybeSingle()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (!data) return NextResponse.json({ error: 'Token not found.' }, { status: 404 })
    return NextResponse.json({ ok: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not revoke the token.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
