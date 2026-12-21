'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { COLORS } from '@/lib/theme'

export default function VdLoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  )
}

function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClient()

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setLoading(true)
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    if (authError) {
      setError(authError.message)
      setLoading(false)
      return
    }
    const next = searchParams.get('next')
    router.push(next && next.startsWith('/vd') ? next : '/vd')
    router.refresh()
  }

  return (
    <main style={{ minHeight: '100vh', background: '#FAFAF7', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ width: 360, background: '#fff', border: '1px solid #E8E4DC', borderRadius: 16, padding: '32px 28px', boxShadow: '0 8px 24px rgba(45,42,38,0.06)' }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: COLORS.primary, marginBottom: 6 }}>Vote Daily</div>
        <h1 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 6px' }}>Sign in</h1>
        <p style={{ fontSize: 13, color: COLORS.muted, margin: '0 0 20px' }}>The shared workspace for this mission.</p>
        <form onSubmit={handleSubmit}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Email</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} required style={input} />
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, margin: '12px 0 4px' }}>Password</label>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} required style={input} />
          {error && <div style={{ fontSize: 12, color: COLORS.red, marginTop: 10 }}>{error}</div>}
          <button type="submit" disabled={loading} style={{ width: '100%', marginTop: 16, padding: '10px', background: COLORS.primary, color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </main>
  )
}

const input = {
  width: '100%', boxSizing: 'border-box' as const, padding: '8px 10px', borderRadius: 8,
  border: '1px solid #E8E4DC', fontSize: 13, fontFamily: 'inherit',
}
