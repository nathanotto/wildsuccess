'use client'

import { useEffect, useState } from 'react'
import { formatWhen } from '@/lib/vd/weeks'
import { useVd } from './VdProvider'
import { cardStyle, h1Style, inputStyle, ledeStyle, pageStyle, primaryButtonStyle, quietButtonStyle, sectionStyle, sectionTitleStyle } from './ui'

interface MemberRow {
  id: string
  email: string
  display_name: string
  status: string
  vd_only: boolean
}

interface TokenRow {
  id: string
  label: string
  token_prefix: string
  created_at: string
  revoked_at: string | null
  last_used_at: string | null
}

export default function SettingsScreen() {
  const { me } = useVd()
  const [members, setMembers] = useState<MemberRow[]>([])
  const [tokens, setTokens] = useState<TokenRow[]>([])
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [inviteNote, setInviteNote] = useState('')
  const [acceptUrl, setAcceptUrl] = useState('')
  const [freshToken, setFreshToken] = useState('')
  const [error, setError] = useState('')

  async function load() {
    const [people, tokenRes] = await Promise.all([
      fetch('/api/vd/invitations').then(r => r.json()),
      fetch('/api/vd/tokens').then(r => r.json()),
    ])
    if (Array.isArray(people.members)) setMembers(people.members)
    if (Array.isArray(tokenRes.tokens)) setTokens(tokenRes.tokens)
  }

  useEffect(() => {
    let cancelled = false
    Promise.all([
      fetch('/api/vd/invitations').then(r => r.json()),
      fetch('/api/vd/tokens').then(r => r.json()),
    ]).then(([people, tokenRes]) => {
      if (cancelled) return
      if (Array.isArray(people.members)) setMembers(people.members)
      if (Array.isArray(tokenRes.tokens)) setTokens(tokenRes.tokens)
    }).catch(() => { /* the screen stays usable if this read fails */ })
    return () => { cancelled = true }
  }, [])

  async function invite() {
    setError('')
    setInviteNote('')
    setAcceptUrl('')
    const res = await fetch('/api/vd/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, display_name: name }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) { setError(data.error || 'Could not invite.'); return }
    setEmail('')
    setName('')
    setAcceptUrl(data.accept_url || '')
    setInviteNote(data.email_sent
      ? `${data.display_name} is invited. The email is sent, and the link is here if you want to pass it along.`
      : `${data.display_name} is invited. The email did not send. Use the link.`)
    await load()
  }

  async function cancel(id: string) {
    const res = await fetch(`/api/vd/invitations?id=${id}`, { method: 'DELETE' })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setError(data.error || 'Could not cancel.')
      return
    }
    await load()
  }

  async function mint() {
    setError('')
    setFreshToken('')
    const res = await fetch('/api/vd/tokens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: 'Agent' }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) { setError(data.error || 'Could not create a token.'); return }
    setFreshToken(data.token)
    await load()
  }

  async function revoke(id: string) {
    const res = await fetch(`/api/vd/tokens/${id}`, { method: 'DELETE' })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setError(data.error || 'Could not revoke.')
      return
    }
    setFreshToken('')
    await load()
  }

  return (
    <main style={pageStyle}>
      <h1 style={h1Style}>Settings</h1>
      <p style={ledeStyle}>People who can open this workspace, and the token for your own agent. Signed in as {me.displayName}.</p>
      {error && <p style={{ ...ledeStyle, color: '#C4504A' }}>{error}</p>}

      <section style={sectionStyle}>
        <h2 style={sectionTitleStyle}>People</h2>
        {members.map(member => (
          <article key={member.id} style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{member.display_name}</div>
                <div style={{ fontSize: 12, color: '#8A8578' }}>{member.email}</div>
              </div>
              <div style={{ fontSize: 12, color: '#8A8578' }}>
                {member.status === 'pending' ? 'Invited' : member.status === 'active' ? 'On the workspace' : member.status}
                {member.vd_only ? ' · this workspace only' : ''}
              </div>
            </div>
            {member.status === 'pending' && (
              <button type="button" style={{ ...quietButtonStyle, marginTop: 8 }} onClick={() => cancel(member.id)}>Cancel invitation</button>
            )}
          </article>
        ))}
        <div style={{ ...cardStyle, marginTop: 8 }}>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Name on the board" aria-label="Name" style={{ ...inputStyle, marginBottom: 8 }} />
          <input value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" aria-label="Email" type="email" style={{ ...inputStyle, marginBottom: 8 }} />
          <button type="button" style={primaryButtonStyle} disabled={!email.trim() || !name.trim()} onClick={invite}>Invite</button>
          {inviteNote && <p style={{ ...ledeStyle, marginTop: 10, marginBottom: 0 }}>{inviteNote}</p>}
          {acceptUrl && (
            <input readOnly value={acceptUrl} aria-label="Invitation link" style={{ ...inputStyle, marginTop: 8 }} onFocus={e => e.currentTarget.select()} />
          )}
        </div>
      </section>

      <section style={sectionStyle}>
        <h2 style={sectionTitleStyle}>Your agent token</h2>
        <p style={ledeStyle}>
          A token lets your agent read and write this workspace as you. Writes show as “{me.displayName}&apos;s agent for {me.displayName}”. It cannot act as anyone else. You can revoke it here.
        </p>
        <button type="button" style={primaryButtonStyle} onClick={mint}>Generate token</button>
        {freshToken && (
          <div style={{ ...cardStyle, marginTop: 10 }}>
            <div style={{ fontSize: 13, marginBottom: 6 }}>Copy this token now. It will not be shown again.</div>
            <input readOnly value={freshToken} aria-label="New agent token" style={inputStyle} onFocus={e => e.currentTarget.select()} />
          </div>
        )}
        <div style={{ marginTop: 12 }}>
          {tokens.length === 0 && <p style={ledeStyle}>No tokens yet.</p>}
          {tokens.map(token => (
            <article key={token.id} style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 14 }}>{token.label} · {token.token_prefix}…</div>
                  <div style={{ fontSize: 12, color: '#8A8578' }}>
                    Created {formatWhen(token.created_at)}
                    {token.last_used_at ? ` · Last used ${formatWhen(token.last_used_at)}` : ''}
                    {token.revoked_at ? ` · Revoked ${formatWhen(token.revoked_at)}` : ''}
                  </div>
                </div>
                {!token.revoked_at && (
                  <button type="button" style={quietButtonStyle} onClick={() => revoke(token.id)}>Revoke</button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  )
}
