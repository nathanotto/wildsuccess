import { createClient } from '@/lib/supabase/server'
import { serviceClient } from '@/lib/vd/store'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')
  if (!token) return NextResponse.json({ error: 'Token required.' }, { status: 400 })
  const sb = serviceClient()
  const { data, error } = await sb
    .from('vd_members')
    .select('id, email, display_name, status, invited_by')
    .eq('invite_token', token)
    .maybeSingle()
  if (error || !data) return NextResponse.json({ error: 'Invitation not found.' }, { status: 404 })
  if (data.status === 'revoked') return NextResponse.json({ error: 'Invitation already used.', status: data.status }, { status: 410 })

  let inviterName = 'Someone'
  if (data.invited_by) {
    const { data: inviter } = await sb.from('vd_members').select('display_name').eq('user_id', data.invited_by).maybeSingle()
    if (inviter?.display_name) inviterName = inviter.display_name
  }
  return NextResponse.json({
    email: data.email,
    display_name: data.display_name,
    status: data.status,
    inviter_name: inviterName,
  })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Please log in first.' }, { status: 401 })
  const body = await request.json().catch(() => null) as { token?: string } | null
  const token = body?.token
  if (!token) return NextResponse.json({ error: 'Token required.' }, { status: 400 })

  const sb = serviceClient()
  const { data: invitation } = await sb
    .from('vd_members')
    .select('id, email, status, user_id')
    .eq('invite_token', token)
    .maybeSingle()
  if (!invitation) return NextResponse.json({ error: 'Invitation not found.' }, { status: 404 })
  if (user.email?.toLowerCase() !== invitation.email.toLowerCase()) {
    return NextResponse.json({
      error: `This invitation was sent to ${invitation.email}. Sign in with that account.`,
    }, { status: 403 })
  }
  if (invitation.status === 'active' && invitation.user_id === user.id) {
    return NextResponse.json({ ok: true })
  }
  if (invitation.status !== 'pending' && invitation.status !== 'active') {
    return NextResponse.json({ error: 'Invitation already used.' }, { status: 410 })
  }

  const { data: profile } = await sb.from('user_profiles').select('app_role').eq('id', user.id).maybeSingle()
  const { count } = await sb
    .from('mission_participants')
    .select('mission_id', { count: 'exact', head: true })
    .eq('user_id', user.id)
  const vdOnly = !(profile?.app_role === 'admin' || profile?.app_role === 'full' || (count ?? 0) > 0)

  const { error } = await sb.from('vd_members').update({
    user_id: user.id,
    status: 'active',
    vd_only: vdOnly,
    accepted_at: new Date().toISOString(),
  }).eq('id', invitation.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
