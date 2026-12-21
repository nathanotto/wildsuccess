import { loadVdGate } from '@/lib/vd/access'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export default async function Home() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const gate = await loadVdGate(supabase, user.id)
  if (gate.restrictToVd) redirect('/vd')
  redirect('/map')
}
