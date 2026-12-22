'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { COLORS } from '@/lib/theme'
import { useVd } from './VdProvider'
import { textButtonStyle } from './ui'

const NAV = [
  { href: '/vd', label: 'Action' },
  { href: '/vd/mission', label: 'Mission' },
  { href: '/vd/assessment', label: 'Assessment' },
  { href: '/vd/call', label: 'Weekly call' },
  { href: '/vd/resources', label: 'Resources' },
]

export default function VdShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { me, state, notice, act } = useVd()
  const [menuOpen, setMenuOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [line1, setLine1] = useState('')
  const [line2, setLine2] = useState('')

  function active(href: string) {
    if (href === '/vd') return pathname === '/vd'
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    window.location.href = '/vd/login'
  }

  function startEdit() {
    setLine1(state?.goal.line1 ?? '')
    setLine2(state?.goal.line2 ?? '')
    setEditing(true)
  }

  async function saveGoal() {
    if (!state) return
    if (line1 === state.goal.line1 && line2 === state.goal.line2) {
      setEditing(false)
      return
    }
    const result = await act({ action: 'update_goal', version: state.goal.version, line1, line2 })
    if (result.ok) setEditing(false)
  }

  return (
    <div>
      <style>{`
        .vd-tabs { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
        .vd-menu-btn { display: none; }
        .vd-mobile-panel { display: none; }
        @media (max-width: 760px) {
          .vd-tabs { display: none; }
          .vd-menu-btn { display: inline-flex; }
          .vd-mobile-panel.open { display: flex; }
        }
      `}</style>
      <header style={{ position: 'sticky', top: 0, zIndex: 20, background: '#FFFFFF', borderBottom: '1px solid #F0EDE6' }}>
        <div style={{ maxWidth: 1080, margin: '0 auto', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Link href="/vd" style={{ color: COLORS.primary, fontWeight: 700, fontSize: 14, textDecoration: 'none', marginRight: 6 }}>Vote Daily</Link>
          <nav className="vd-tabs">
            {NAV.map(item => <Link key={item.href} href={item.href} style={tabStyle(active(item.href))}>{item.label}</Link>)}
          </nav>
          <div style={{ flex: 1 }} />
          <span style={{ fontSize: 12, color: COLORS.muted }}>{me.displayName}</span>
          <Link href="/vd/settings" style={{ fontSize: 12, fontWeight: 600, color: active('/vd/settings') ? COLORS.primary : COLORS.muted, textDecoration: 'none' }}>Settings</Link>
          <button type="button" onClick={signOut} style={{ ...textButtonStyle, color: COLORS.muted, fontSize: 12 }}>Sign out</button>
          <button type="button" className="vd-menu-btn" aria-label="Open menu" onClick={() => setMenuOpen(open => !open)} style={{ background: 'none', border: 'none', color: COLORS.muted, cursor: 'pointer', padding: 4 }}>
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
        <div className={`vd-mobile-panel${menuOpen ? ' open' : ''}`} style={{ flexDirection: 'column', gap: 4, padding: '0 16px 10px' }}>
          {NAV.map(item => (
            <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} style={{ ...tabStyle(active(item.href)), textAlign: 'left' }}>{item.label}</Link>
          ))}
        </div>
        <div style={{ background: '#FAFAF7', borderTop: '1px solid #F0EDE6' }}>
          <div style={{ maxWidth: 1080, margin: '0 auto', padding: '8px 16px 10px' }}>
            {editing ? (
              <div>
                <input
                  value={line1}
                  onChange={e => setLine1(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') saveGoal(); if (e.key === 'Escape') setEditing(false) }}
                  placeholder="Add the value…"
                  aria-label="Value"
                  autoFocus
                  style={goalInput}
                />
                <input
                  value={line2}
                  onChange={e => setLine2(e.target.value)}
                  onBlur={saveGoal}
                  onKeyDown={e => { if (e.key === 'Enter') saveGoal(); if (e.key === 'Escape') setEditing(false) }}
                  placeholder="Add the outcome…"
                  aria-label="Outcome"
                  style={{ ...goalInput, marginTop: 4, fontWeight: 400, fontSize: 13 }}
                />
              </div>
            ) : (
              <button type="button" onClick={startEdit} style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'text', width: '100%', fontFamily: 'inherit' }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: state?.goal.line1 ? COLORS.text : '#B5B0A8', lineHeight: 1.3 }}>
                  {state?.goal.line1 || 'Add the value…'}
                </div>
                <div style={{ fontSize: 13, color: state?.goal.line2 ? COLORS.muted : '#C4BFB4', marginTop: 1 }}>
                  {state?.goal.line2 || 'Add the outcome…'}
                </div>
              </button>
            )}
          </div>
          {notice && <div style={{ maxWidth: 1080, margin: '0 auto', padding: '0 16px 8px', fontSize: 13, color: COLORS.muted }}>{notice}</div>}
        </div>
      </header>
      {children}
    </div>
  )
}

const goalInput = {
  width: '100%',
  boxSizing: 'border-box' as const,
  padding: '4px 0',
  border: 'none',
  borderBottom: '1px solid #E8E4DC',
  fontSize: 15,
  fontWeight: 700,
  fontFamily: 'inherit',
  color: '#2D2A26',
  background: 'transparent',
  outline: 'none',
}

function tabStyle(on: boolean) {
  return {
    padding: '4px 9px',
    borderRadius: 6,
    border: on ? '1px solid #B8552E40' : '1px solid #F0EDE6',
    fontSize: 12,
    fontWeight: 600,
    color: on ? COLORS.primary : COLORS.text,
    background: on ? '#B8552E08' : 'transparent',
    textDecoration: 'none',
  } as const
}
