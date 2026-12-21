'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useVd } from './VdProvider'

const NAV = [
  { href: '/vd', label: 'Action' },
  { href: '/vd/mission', label: 'Mission' },
  { href: '/vd/assessment', label: 'Assessment' },
  { href: '/vd/resources', label: 'Resources' },
]

export default function VdShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { me, state, loading, notice, setNotice, act } = useVd()
  const [editing, setEditing] = useState(false)
  const [line1, setLine1] = useState('')
  const [line2, setLine2] = useState('')
  const [saving, setSaving] = useState(false)

  function active(href: string) {
    if (href === '/vd') return pathname === '/vd'
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  function startEdit() {
    setLine1(state?.goal.line1 ?? '')
    setLine2(state?.goal.line2 ?? '')
    setEditing(true)
  }

  async function saveGoal() {
    if (!state) return
    setSaving(true)
    const result = await act({
      action: 'update_goal',
      version: state.goal.version,
      line1,
      line2,
    })
    setSaving(false)
    if (result.ok) {
      setEditing(false)
      setNotice('Goal updated. It stays at the top of every screen.')
    }
  }

  return (
    <div>
      <header style={{
        position: 'sticky', top: 0, zIndex: 10, background: '#FAFAF7',
        borderBottom: '1px solid #F0EDE6',
      }}>
        <div style={{
          maxWidth: 720, margin: '0 auto', padding: '10px 20px 0',
          display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12,
        }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#B8552E' }}>Vote Daily</div>
          <div style={{ fontSize: 12, color: '#8A8578', display: 'flex', gap: 12, alignItems: 'baseline' }}>
            {!me.vdOnly && (
              <Link href="/map" style={{ color: '#8A8578', textDecoration: 'none' }}>Wild Success</Link>
            )}
            <span>{me.displayName}</span>
            <Link href="/vd/settings" style={{ color: active('/vd/settings') ? '#B8552E' : '#8A8578', textDecoration: 'none', fontWeight: 600 }}>Settings</Link>
            <button type="button" onClick={signOut} style={{ background: 'none', border: 'none', padding: 0, color: '#8A8578', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>Sign out</button>
          </div>
        </div>
        <nav style={{ maxWidth: 720, margin: '0 auto', padding: '8px 20px 0', display: 'flex', gap: 18 }}>
          {NAV.map(item => (
            <Link
              key={item.href}
              href={item.href}
              style={{
                fontSize: 13,
                fontWeight: 600,
                textDecoration: 'none',
                color: active(item.href) ? '#B8552E' : '#2D2A26',
                borderBottom: active(item.href) ? '2px solid #B8552E' : '2px solid transparent',
                paddingBottom: 8,
              }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div style={{ maxWidth: 720, margin: '0 auto', padding: '10px 20px 12px' }}>
          {editing ? (
            <div>
              <input
                value={line1}
                onChange={e => setLine1(e.target.value)}
                placeholder="The value this serves"
                aria-label="Goal, line 1, the value"
                style={lineInput}
              />
              <input
                value={line2}
                onChange={e => setLine2(e.target.value)}
                placeholder="The concrete outcome"
                aria-label="Goal, line 2, the concrete outcome"
                style={{ ...lineInput, marginTop: 6, fontWeight: 400, color: '#2D2A26' }}
              />
              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button type="button" onClick={saveGoal} disabled={saving} style={saveStyle}>
                  {saving ? 'Saving…' : 'Save goal'}
                </button>
                <button type="button" onClick={() => setEditing(false)} style={cancelStyle}>Cancel</button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 600, color: state?.goal.line1 ? '#2D2A26' : '#B5B0A8', lineHeight: 1.3 }}>
                  {loading ? 'Loading the board.' : (state?.goal.line1 || 'The value this serves')}
                </div>
                <div style={{ fontSize: 13, color: state?.goal.line2 ? '#8A8578' : '#C4BFB4', marginTop: 2, lineHeight: 1.35 }}>
                  {state?.goal.line2 || 'The concrete outcome'}
                </div>
              </div>
              {state && (
                <button type="button" onClick={startEdit} style={cancelStyle}>Edit goal</button>
              )}
            </div>
          )}
          {notice && (
            <div style={{ marginTop: 8, fontSize: 13, color: '#8A8578' }}>{notice}</div>
          )}
        </div>
      </header>
      {children}
    </div>
  )
}

const lineInput = {
  width: '100%',
  boxSizing: 'border-box' as const,
  padding: '7px 10px',
  borderRadius: 8,
  border: '1px solid #E8E4DC',
  fontSize: 15,
  fontWeight: 600,
  fontFamily: 'inherit',
  color: '#2D2A26',
}

const saveStyle = {
  background: '#B8552E',
  color: '#fff',
  border: 'none',
  borderRadius: 8,
  padding: '6px 12px',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'inherit',
}

const cancelStyle = {
  background: 'none',
  border: 'none',
  padding: 0,
  color: '#8A8578',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'inherit',
}
