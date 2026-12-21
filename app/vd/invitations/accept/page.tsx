'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function AcceptInvitationPage() {
  return (
    <Suspense fallback={<main style={shell}><p style={quiet}>Loading the invitation.</p></main>}>
      <AcceptForm />
    </Suspense>
  )
}

function AcceptForm() {
  const params = useSearchParams()
  const router = useRouter()
  const token = params.get('token') || ''
  const supabase = useMemo(() => createClient(), [])
  const [email, setEmail] = useState('')
  const [inviter, setInviter] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [signedIn, setSignedIn] = useState(false)
  const [error, setError] = useState(token ? '' : 'This invitation link is missing its token.')
  const [loading, setLoading] = useState(Boolean(token))
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState<'join' | 'login' | 'signup'>('join')

  useEffect(() => {
    if (!token) return
    supabase.auth.getUser().then(({ data: { user } }) => setSignedIn(!!user))
    fetch(`/api/vd/invitations/accept?token=${encodeURIComponent(token)}`)
      .then(r => r.json())
      .then(data => {
        if (data.error) setError(data.error)
        else {
          setEmail(data.email)
          setInviter(data.inviter_name)
          setName(data.display_name)
        }
        setLoading(false)
      })
      .catch(() => { setError('Could not load the invitation.'); setLoading(false) })
  }, [token, supabase.auth])

  async function accept() {
    setBusy(true)
    setError('')
    const res = await fetch('/api/vd/invitations/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) { setError(data.error || 'Could not accept.'); return }
    router.push('/vd')
    router.refresh()
  }

  async function login(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    if (authError) { setError(authError.message); setBusy(false); return }
    await accept()
  }

  async function signup(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const { data, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, preferred_name: fullName.split(' ')[0] || name },
        emailRedirectTo: `${window.location.origin}/vd/invitations/accept?token=${token}`,
      },
    })
    if (authError) { setError(authError.message); setBusy(false); return }
    if (data.session) await accept()
    else {
      setError('Check your email to confirm your account, then open this invitation again.')
      setBusy(false)
    }
  }

  return (
    <main style={shell}>
      <div style={card}>
        <div style={{ fontSize: 12, fontWeight: 600, color: '#B8552E', marginBottom: 8 }}>Vote Daily</div>
        {loading && <p style={quiet}>Loading the invitation.</p>}
        {!loading && error && !email && <p style={{ ...quiet, color: '#C4504A' }}>{error}</p>}
        {!loading && email && (
          <>
            <h1 style={{ fontSize: 16, fontWeight: 600, margin: '0 0 8px' }}>{inviter} invited {name || 'you'}.</h1>
            <p style={{ ...quiet, marginBottom: 16 }}>
              This opens the Vote Daily workspace for {email}. Sign in with that email.
            </p>
            {signedIn && form === 'join' && (
              <button type="button" onClick={accept} disabled={busy} style={primary}>
                {busy ? 'Joining…' : 'Open the workspace'}
              </button>
            )}
            {!signedIn && form === 'join' && (
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" style={primary} onClick={() => setForm('login')}>Sign in</button>
                <button type="button" style={quietButton} onClick={() => setForm('signup')}>Create account</button>
              </div>
            )}
            {form === 'login' && (
              <form onSubmit={login}>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} required aria-label="Email" style={input} />
                <input type="password" value={password} onChange={e => setPassword(e.target.value)} required aria-label="Password" placeholder="Password" style={{ ...input, marginTop: 8 }} />
                <button type="submit" disabled={busy} style={{ ...primary, marginTop: 12 }}>{busy ? 'Signing in…' : 'Sign in and open'}</button>
              </form>
            )}
            {form === 'signup' && (
              <form onSubmit={signup}>
                <input value={fullName} onChange={e => setFullName(e.target.value)} required aria-label="Full name" placeholder="Full name" style={input} />
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} required aria-label="Email" style={{ ...input, marginTop: 8 }} />
                <input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} aria-label="Password" placeholder="Password" style={{ ...input, marginTop: 8 }} />
                <button type="submit" disabled={busy} style={{ ...primary, marginTop: 12 }}>{busy ? 'Creating…' : 'Create account and open'}</button>
              </form>
            )}
            {error && email && <p style={{ ...quiet, color: '#C4504A', marginTop: 12 }}>{error}</p>}
          </>
        )}
      </div>
    </main>
  )
}

const shell = {
  minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
  padding: 24, background: '#FAFAF7', color: '#2D2A26',
} as const

const card = {
  width: 380, background: '#fff', border: '1px solid #F0EDE6', borderRadius: 16, padding: '32px 28px',
} as const

const quiet = { fontSize: 13, color: '#8A8578', lineHeight: 1.45, margin: 0 } as const

const input = {
  width: '100%', boxSizing: 'border-box' as const, padding: '8px 10px', borderRadius: 8,
  border: '1px solid #E8E4DC', fontSize: 13, fontFamily: 'inherit',
}

const primary = {
  background: '#B8552E', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 12px',
  fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
}

const quietButton = {
  background: 'transparent', color: '#2D2A26', border: '1px solid #E8E4DC', borderRadius: 8,
  padding: '8px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
}
