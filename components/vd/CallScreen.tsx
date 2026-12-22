'use client'

import { useState } from 'react'
import { factorsForCoa, takenCount } from '@/lib/vd/coverage'
import { coaPhrase } from '@/lib/vd/phrases'
import { COLORS } from '@/lib/theme'
import { FactorUpdate, PromoteNext } from './AssessmentScreen'
import { useVd } from './VdProvider'
import { cardStyle, inputStyle, pageStyle, primaryButtonStyle, textButtonStyle } from './ui'

export default function CallScreen() {
  const { me, state, loading, act } = useVd()
  const [decision, setDecision] = useState('')
  if (loading || !state) return <main style={pageStyle}><p style={{ fontSize: 13, color: COLORS.muted }}>Loading…</p></main>

  const assumptions = state.factors.filter(factor => factor.factor_type === 'assumption' && factor.status === 'active')
  const openSteps = state.commitments.filter(item => item.status === 'open')
  const mine = takenCount(state.commitments, me.userId, state.weeks.plan)

  async function addDecision() {
    const body = decision.trim()
    if (!body) return
    const result = await act({ action: 'log_decision', body, status: 'open' })
    if (result.ok) setDecision('')
  }

  return (
    <main style={pageStyle}>
      <h1 style={{ fontSize: 20, fontWeight: 700, margin: '16px 0 12px' }}>Weekly call</h1>

      <h2 style={heading}>My commitments</h2>
      {state.agenda.my_commitments.map(item => (
        <article key={item.commitment.id} style={{ ...cardStyle, marginBottom: 8 }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{item.commitment.title}</div>
          <div style={{ fontSize: 12, color: COLORS.muted, marginTop: 2 }}>
            {item.person_name} · {item.commitment.status === 'done' ? 'Done' : item.commitment.status === 'missed' ? 'Not done' : 'Open'}
            {item.commitment.note ? ` · ${item.commitment.note}` : ''}
          </div>
          <div style={{ fontSize: 12, color: COLORS.muted, marginTop: 2 }}>{item.factors.map(factor => factor.title).join(' · ')}</div>
        </article>
      ))}

      <h2 style={heading}>What changed</h2>
      {assumptions.map(factor => <FactorUpdate key={factor.id} factor={factor} />)}
      {state.coverage.uncovered.map(factor => <div key={factor.id} style={{ fontSize: 13, padding: '3px 0', color: factor.factor_type === 'constraint' ? COLORS.red : COLORS.text }}>{factor.title}</div>)}

      <h2 style={heading}>Decisions</h2>
      {state.agenda.open_decisions.map(item => (
        <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', fontSize: 13 }}>
          <span>{item.body}</span>
          <button type="button" style={textButtonStyle} onClick={() => act({ action: 'log_decision', id: item.id, version: item.version, status: 'made', body: item.body })}>Made</button>
        </div>
      ))}
      <input value={decision} onChange={e => setDecision(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addDecision() }} placeholder="Add a decision…" aria-label="Add a decision" style={inputStyle} />
      <PromoteNext />

      <h2 style={heading}>Next week · {mine} of 3</h2>
      {openSteps.map(item => {
        const coa = state.coas.find(entry => entry.id === item.coa_id)
        return (
          <article key={item.id} style={{ ...cardStyle, marginBottom: 8, display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{item.title}</div>
              <div style={{ fontSize: 12, color: COLORS.muted }}>{coa ? coaPhrase(coa) : ''} · {factorsForCoa(state, item.coa_id).map(factor => factor.title).join(' · ')}</div>
            </div>
            <button type="button" style={{ ...primaryButtonStyle, opacity: mine >= 3 ? 0.45 : 1 }} disabled={mine >= 3} onClick={() => act({ action: 'commit_action', commitment_id: item.id, version: item.version })}>I&apos;ll take this</button>
          </article>
        )
      })}
    </main>
  )
}

const heading = { fontSize: 14, fontWeight: 700, margin: '18px 0 8px' }
