import VdShell from '@/components/vd/VdShell'
import { VdProvider } from '@/components/vd/VdProvider'
import { loadVdGate } from '@/lib/vd/access'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default async function BoardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/vd/login?next=/vd')

  const gate = await loadVdGate(supabase, user.id)
  if (!gate.isMember) redirect('/vd/no-access')

  const { data: member } = await supabase
    .from('vd_members')
    .select('display_name')
    .eq('user_id', user.id)
    .maybeSingle()

  return (
    <VdProvider me={{
      userId: user.id,
      displayName: member?.display_name || 'You',
      vdOnly: gate.restrictToVd,
    }}>
      <VdShell>{children}</VdShell>
    </VdProvider>
  )
}
