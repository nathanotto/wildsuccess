import { resolvePerson } from '@/lib/vd/actor'
import { serviceClient, writeLog } from '@/lib/vd/store'
import { COLORS } from '@/lib/theme'
import { sendEmail } from '@/lib/email'
import { NextResponse } from 'next/server'
import type { SupabaseClient, User } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

async function findUserByEmail(sb: SupabaseClient, email: string): Promise<User | null> {
  for (let page = 1; page <= 5; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw new Error(error.message)
    const found = data.users.find(user => user.email?.toLowerCase() === email)
    if (found) return found
    if (data.users.length < 200) return null
  }
  return null
}

export async function GET(request: Request) {
  try {
    const resolved = await resolvePerson(request)
    if ('error' in resolved) return NextResponse.json({ error: resolved.error }, { status: resolved.status })
    const sb = serviceClient()
    const { data, error } = await sb
      .from('vd_members')
      .select('id, user_id, email, display_name, status, vd_only, created_at, accepted_at')
      .order('created_at')
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ members: data ?? [] })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not load people.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const resolved = await resolvePerson(request)
    if ('error' in resolved) return NextResponse.json({ error: resolved.error }, { status: resolved.status })
    const body = await request.json().catch(() => null) as { email?: string; display_name?: string } | null
    const email = body?.email?.trim().toLowerCase() ?? ''
    const displayName = body?.display_name?.trim().slice(0, 80) ?? ''
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Enter an email address.' }, { status: 400 })
    }
    if (!displayName) return NextResponse.json({ error: 'Enter the name to show on the board.' }, { status: 400 })

    const sb = serviceClient()
    const { data: existing } = await sb.from('vd_members').select('id, status').eq('email', email).maybeSingle()
    if (existing && existing.status !== 'revoked') {
      return NextResponse.json({ error: 'That person is already invited.' }, { status: 409 })
    }

    const account = await findUserByEmail(sb, email)
    let vdOnly = true
    if (account) {
      const { data: profile } = await sb.from('user_profiles').select('app_role, communication_preferences').eq('id', account.id).maybeSingle()
      const { count } = await sb
        .from('mission_participants')
        .select('mission_id', { count: 'exact', head: true })
        .eq('user_id', account.id)
      if (profile?.app_role === 'admin' || profile?.app_role === 'full' || (count ?? 0) > 0) vdOnly = false
      if (profile?.communication_preferences?.invitation_emails === false) {
        // Still create the membership. The link works without the email.
      }
    }

    const row = {
      email,
      display_name: displayName,
      status: account ? 'active' : 'pending',
      vd_only: vdOnly,
      user_id: account?.id ?? null,
      invited_by: resolved.actor.userId,
      accepted_at: account ? new Date().toISOString() : null,
      invite_token: crypto.randomUUID(),
    }
    const query = existing
      ? sb.from('vd_members').update(row).eq('id', existing.id).select('id, invite_token, status').single()
      : sb.from('vd_members').insert(row).select('id, invite_token, status').single()
    const { data: invitation, error } = await query
    if (error || !invitation) return NextResponse.json({ error: error?.message || 'Could not invite.' }, { status: 500 })

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    const acceptUrl = account
      ? `${appUrl}/login?next=/vd`
      : `${appUrl}/vd/invitations/accept?token=${invitation.invite_token}`

    let emailSent = false
    let skipEmail = false
    if (account) {
      const { data: profile } = await sb.from('user_profiles').select('communication_preferences').eq('id', account.id).maybeSingle()
      if (profile?.communication_preferences?.invitation_emails === false) skipEmail = true
    }
    if (!skipEmail) {
      try {
        await sendEmail({
          to: email,
          subject: `${resolved.actor.label} invited you to Vote Daily`,
          html: `
            <p>${resolved.actor.label} invited you to the Vote Daily workspace on Wild Success.</p>
            <p>You will sign in with this email. The workspace is private.</p>
            <p><a href="${acceptUrl}" style="display:inline-block;padding:10px 20px;background:${COLORS.primary};color:#fff;text-decoration:none;border-radius:6px;font-weight:600;">Open Vote Daily</a></p>
          `,
        })
        emailSent = true
      } catch (err) {
        console.error('Vote Daily invitation email failed:', err)
      }
    }

    await writeLog(sb, resolved.actor, 'invite', `Invited ${displayName}.`, invitation.id)
    return NextResponse.json({
      id: invitation.id,
      email,
      display_name: displayName,
      status: invitation.status,
      email_sent: emailSent,
      accept_url: acceptUrl,
    }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not invite.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const resolved = await resolvePerson(request)
    if ('error' in resolved) return NextResponse.json({ error: resolved.error }, { status: resolved.status })
    const id = new URL(request.url).searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'Missing invitation.' }, { status: 400 })
    const sb = serviceClient()
    const { data, error } = await sb
      .from('vd_members')
      .delete()
      .eq('id', id)
      .eq('status', 'pending')
      .select('id')
      .maybeSingle()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (!data) return NextResponse.json({ error: 'That invitation is no longer pending.' }, { status: 404 })
    return NextResponse.json({ ok: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not cancel the invitation.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
