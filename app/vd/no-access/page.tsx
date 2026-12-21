'use client'

import { createClient } from '@/lib/supabase/client'

export default function NoAccessPage() {
  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    window.location.href = '/login?next=/vd'
  }

  return (
    <main style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 24, background: '#FAFAF7', color: '#2D2A26',
    }}>
      <div style={{ width: 360, background: '#fff', border: '1px solid #F0EDE6', borderRadius: 16, padding: '32px 28px' }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: '#B8552E', marginBottom: 8 }}>Vote Daily</div>
        <h1 style={{ fontSize: 16, fontWeight: 600, margin: '0 0 8px' }}>This workspace is invite-only.</h1>
        <p style={{ fontSize: 13, color: '#8A8578', lineHeight: 1.45, margin: '0 0 18px' }}>
          Open the invitation you were sent, or ask Nathan to invite the email you sign in with.
        </p>
        <button
          type="button"
          onClick={signOut}
          style={{ background: '#B8552E', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}
        >
          Sign out
        </button>
      </div>
    </main>
  )
}
