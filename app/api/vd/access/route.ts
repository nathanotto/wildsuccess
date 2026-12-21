import { loadVdGate } from '@/lib/vd/access'
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ signed_in: false, member: false, vd_only: false })
  const gate = await loadVdGate(supabase, user.id)
  return NextResponse.json({
    signed_in: true,
    member: gate.isMember,
    vd_only: gate.restrictToVd,
  })
}
