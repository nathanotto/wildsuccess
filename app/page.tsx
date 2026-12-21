import { isVdHost, loadVdGate } from '@/lib/vd/access'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export default async function Home() {
  const headerStore = await headers()
  if (isVdHost(headerStore.get('x-forwarded-host') || headerStore.get('host'))) redirect('/vd')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const gate = await loadVdGate(supabase, user.id)
  if (gate.restrictToVd) redirect('/vd')
  redirect('/map')
}
