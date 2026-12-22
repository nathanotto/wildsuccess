'use client'

import { useState } from 'react'
import { factorsForCoa } from '@/lib/vd/coverage'
import { coaPhrase } from '@/lib/vd/phrases'
import type { Factor } from '@/lib/vd/types'
import { formatWhen } from '@/lib/vd/weeks'
import { COLORS } from '@/lib/theme'
import { useVd } from './VdProvider'
import { cardStyle, inputStyle, pageStyle, primaryButtonStyle, quietButtonStyle } from './ui'

export default function AssessmentScreen() {
  const { state, loading } = useVd()
  if (loading || !state) return <main style={pageStyle}><p style={quiet}>Loading…</p></main>

  const review = state.agenda.my_commitments
  const assumptions = state.factors.filter(factor => factor.factor_type === 'assumption' && factor.status === 'active')

  return (
    <main style={pageStyle}>
      <h1 style={title}>Assessment</h1>

      <h2 style={heading}>Commitments</h2>
      {review.map(item => (
        <article key={item.commitment.id} style={{ ...cardStyle, marginBottom: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{item.commitment.title}</div>
            <span style={{ fontSize: 12, color: item.commitment.status === 'done' ? COLORS.green : COLORS.muted }}>
              {item.commitment.status === 'done' ? 'Done' : item.commitment.status === 'missed' ? 'Not done' : 'Open'} · {item.person_name}
            </span>
          </div>
          {item.commitment.note && <div style={{ fontSize: 13, marginTop: 4 }}>{item.commitment.note}</div>}
          <div style={{ fontSize: 12, color: COLORS.muted, marginTop: 4 }}>{item.factors.map(factor => factor.title).join(' · ')}</div>
        </article>
      ))}

      <h2 style={heading}>Assumptions</h2>
      {assumptions.map(factor => <FactorUpdate key={factor.id} factor={factor} />)}

      <h2 style={heading}>Uncovered</h2>
      {state.coverage.uncovered.map(factor => (
        <div key={factor.id} style={{ fontSize: 13, padding: '4px 0', color: factor.factor_type === 'constraint' ? COLORS.red : COLORS.text }}>{factor.title}</div>
      ))}

      <h2 style={heading}>Close-out</h2>
      {state.agenda.close_outs.map(coa => (
        <article key={coa.id} style={{ ...cardStyle, marginBottom: 8 }}>
          <div style={{ fontSize: 14 }}>{coaPhrase(coa)}</div>
          <div style={{ fontSize: 13, marginTop: 4 }}>{coa.close_out_why}</div>
          <div style={{ fontSize: 13, color: COLORS.muted }}>{coa.close_out_learned}</div>
        </article>
      ))}
      <CloseOut />

      <h2 style={heading}>Log</h2>
      {state.log.map(entry => (
        <div key={entry.id} style={{ fontSize: 13, padding: '7px 0', borderTop: '1px solid #F0EDE6' }}>
          <span style={{ color: COLORS.muted }}>{formatWhen(entry.created_at)}</span>
          {' · '}<span style={{ fontWeight: 600 }}>{entry.actor_label}</span>
          {' · '}{entry.summary}
        </div>
      ))}
    </main>
  )
}

const quiet = { fontSize: 13, color: COLORS.muted }
const title = { fontSize: 20, fontWeight: 700, margin: '16px 0 8px' }
const heading = { fontSize: 14, fontWeight: 700, margin: '18px 0 8px' }

export function FactorUpdate({ factor }: { factor: Factor }) {
  const { act } = useVd()
  return (
    <article style={{ ...cardStyle, marginBottom: 8 }}>
      <div style={{ fontSize: 14 }}>{factor.title}</div>
      <div style={{ fontSize: 12, color: COLORS.muted, margin: '2px 0 8px' }}>{factor.assumption_state}</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {factor.assumption_state !== 'confirmed' && <button type="button" style={primaryButtonStyle} onClick={() => act({ action: 'resolve_assumption', factor_id: factor.id, version: factor.version, result: 'confirmed' })}>Confirm</button>}
        <button type="button" style={quietButtonStyle} onClick={() => act({ action: 'resolve_assumption', factor_id: factor.id, version: factor.version, result: 'disproven' })}>Disprove</button>
        <button type="button" style={quietButtonStyle} onClick={() => act({ action: 'resolve_assumption', factor_id: factor.id, version: factor.version, result: 'resolved' })}>Resolve</button>
        {factor.assumption_state === 'confirmed' && <button type="button" style={primaryButtonStyle} onClick={() => act({ action: 'resolve_assumption', factor_id: factor.id, version: factor.version, result: 'confirmed', make_fact: true })}>Make a fact</button>}
      </div>
    </article>
  )
}

function CloseOut() {
  const { state, act } = useVd()
  const [coaId, setCoaId] = useState('')
  const [why, setWhy] = useState('')
  const [learned, setLearned] = useState('')
  if (!state) return null
  const active = state.coas.filter(coa => coa.status === 'active')

  async function shelve() {
    const coa = state?.coas.find(item => item.id === coaId)
    if (!coa || !why.trim() || !learned.trim()) return
    const result = await act({ action: 'close_experiment', coa_id: coa.id, version: coa.version, why, learned })
    if (result.ok) { setCoaId(''); setWhy(''); setLearned('') }
  }

  return (
    <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
      {active.map(coa => (
        <button key={coa.id} type="button" onClick={() => setCoaId(coa.id)} style={{ textAlign: 'left', background: coaId === coa.id ? '#FDF6F3' : '#fff', border: `1px solid ${coaId === coa.id ? COLORS.primary : '#E8E4DC'}`, borderRadius: 8, padding: '7px 10px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
          {coaPhrase(coa)}
        </button>
      ))}
      <input value={why} onChange={e => setWhy(e.target.value)} placeholder="Why…" aria-label="Why" style={inputStyle} />
      <input value={learned} onChange={e => setLearned(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') shelve() }} placeholder="What was learned…" aria-label="What was learned" style={inputStyle} />
    </div>
  )
}

export function PromoteNext() {
  const { state, act } = useVd()
  if (!state) return null
  return (
    <>
      {state.coas.filter(coa => coa.status === 'active' && coa.placement === 'next').map(coa => (
        <div key={coa.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', fontSize: 13 }}>
          <span>{coaPhrase(coa)}</span>
          <button type="button" style={quietButtonStyle} onClick={() => act({
            action: 'upsert_action', id: coa.id, version: coa.version, do_text: coa.do_text, in_order_to: coa.in_order_to,
            placement: 'now', factor_ids: factorsForCoa(state, coa.id).map(factor => factor.id), resource_needs: coa.resource_needs,
          })}>Move to now</button>
        </div>
      ))}
    </>
  )
}
