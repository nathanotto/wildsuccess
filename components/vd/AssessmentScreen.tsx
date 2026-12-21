'use client'

import { useState } from 'react'
import { coaPhrase } from '@/lib/vd/phrases'
import type { Factor } from '@/lib/vd/types'
import { formatWeek, formatWhen } from '@/lib/vd/weeks'
import { COLORS } from '@/lib/theme'
import { useVd } from './VdProvider'
import { Pill, cardStyle, h1Style, inputStyle, ledeStyle, pageStyle, primaryButtonStyle, quietButtonStyle } from './ui'

export default function AssessmentScreen() {
  const { state, loading } = useVd()
  if (loading || !state) return <main style={pageStyle}><p style={ledeStyle}>Loading the board.</p></main>

  const review = state.agenda.my_commitments
  const assumptions = state.factors.filter(factor =>
    factor.factor_type === 'assumption' && factor.status === 'active' && (factor.assumption_state === 'untested' || factor.assumption_state === 'confirmed'),
  )

  return (
    <main style={pageStyle}>
      <h1 style={h1Style}>Assessment</h1>
      <p style={ledeStyle}>What happened, and what that means for the factors. Week of {formatWeek(state.weeks.review)}.</p>

      <h2 style={head}>Recent commitments</h2>
      {review.length === 0 && <p style={ledeStyle}>Nothing was claimed last week.</p>}
      {review.map(item => (
        <article key={item.commitment.id} style={{ ...cardStyle, marginBottom: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{item.commitment.title}</div>
            <span style={{ fontSize: 12, color: item.commitment.status === 'done' ? COLORS.green : COLORS.muted }}>
              {item.commitment.status === 'done' ? 'Done' : item.commitment.status === 'missed' ? 'Not done' : 'Not recorded'} · {item.person_name}
            </span>
          </div>
          {item.commitment.note && <div style={{ fontSize: 13, marginTop: 4 }}>{item.commitment.note}</div>}
          <div style={{ marginTop: 4 }}>
            {item.factors.map(factor => <Pill key={factor.id}>{factor.title}</Pill>)}
          </div>
        </article>
      ))}

      <h2 style={{ ...head, marginTop: 22 }}>Factor updates</h2>
      {assumptions.length === 0 && <p style={ledeStyle}>No assumptions are waiting.</p>}
      {assumptions.map(factor => <FactorUpdate key={factor.id} factor={factor} />)}

      <h2 style={{ ...head, marginTop: 22 }}>Gaps</h2>
      {state.coverage.uncovered.length === 0 ? (
        <p style={ledeStyle}>Every active factor has a course of action.</p>
      ) : (
        <p style={ledeStyle}>Uncovered: {state.coverage.uncovered.map(factor => factor.title).join(', ')}.</p>
      )}
      {state.coverage.bare_constraints.length > 0 && (
        <p style={{ ...ledeStyle, borderLeft: '2px solid #E8E4DC', paddingLeft: 10 }}>
          No course of action for {state.coverage.bare_constraints.map(factor => factor.title).join(', ')}.
        </p>
      )}

      <h2 style={{ ...head, marginTop: 22 }}>Close-out notes</h2>
      {state.agenda.close_outs.length === 0 && <p style={ledeStyle}>No shelved paths.</p>}
      {state.agenda.close_outs.map(coa => (
        <article key={coa.id} style={{ ...cardStyle, marginBottom: 8 }}>
          <div style={{ fontSize: 14 }}>{coaPhrase(coa)}</div>
          <div style={{ fontSize: 13, marginTop: 6 }}>Why: {coa.close_out_why}</div>
          <div style={{ fontSize: 13 }}>Learned: {coa.close_out_learned}</div>
        </article>
      ))}
      <ShelveForm />

      <h2 style={{ ...head, marginTop: 22 }}>Log</h2>
      {state.log.length === 0 && <p style={ledeStyle}>Nothing recorded yet.</p>}
      {state.log.map(entry => (
        <div key={entry.id} style={{ fontSize: 13, padding: '8px 0', borderTop: '1px solid #F0EDE6', lineHeight: 1.4 }}>
          <span style={{ color: COLORS.muted }}>{formatWhen(entry.created_at)}</span>
          {' · '}
          <span style={{ fontWeight: 600 }}>{entry.actor_label}</span>
          {' · '}
          {entry.summary}
        </div>
      ))}
    </main>
  )
}

const head = { fontSize: 14, fontWeight: 700, margin: '0 0 8px' }

export function FactorUpdate({ factor }: { factor: Factor }) {
  const { act, setNotice } = useVd()
  const [makeFact, setMakeFact] = useState(false)
  const assumption = factor.factor_type === 'assumption'

  async function resolve(result: 'confirmed' | 'disproven' | 'resolved', asFact = false) {
    const saved = await act({ action: 'resolve_assumption', factor_id: factor.id, version: factor.version, result, make_fact: asFact })
    if (saved.ok) setNotice(asFact ? `“${factor.title}” is now a fact.` : `Updated “${factor.title}”.`)
  }

  return (
    <article style={{ ...cardStyle, marginBottom: 8 }}>
      <div style={{ fontSize: 14 }}>{factor.title}</div>
      <div style={{ fontSize: 12, color: COLORS.muted, margin: '4px 0 8px' }}>
        {assumption ? `Assumption · ${factor.assumption_state}` : factor.factor_type}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {assumption && factor.assumption_state === 'untested' && (
          <button type="button" style={primaryButtonStyle} onClick={() => resolve('confirmed', makeFact)}>Confirm</button>
        )}
        {assumption && factor.assumption_state === 'confirmed' && (
          <button type="button" style={primaryButtonStyle} onClick={() => resolve('confirmed', true)}>Make this a fact</button>
        )}
        {assumption && <button type="button" style={quietButtonStyle} onClick={() => resolve('disproven')}>Disprove</button>}
        <button type="button" style={quietButtonStyle} onClick={() => resolve('resolved')}>Resolve</button>
        {assumption && factor.assumption_state === 'untested' && (
          <label style={{ fontSize: 12, color: COLORS.muted, display: 'flex', gap: 6, alignItems: 'center' }}>
            <input type="checkbox" checked={makeFact} onChange={e => setMakeFact(e.target.checked)} />
            Also make this a fact
          </label>
        )}
      </div>
    </article>
  )
}

function ShelveForm() {
  const { state, act, setNotice } = useVd()
  const [coaId, setCoaId] = useState('')
  const [why, setWhy] = useState('')
  const [learned, setLearned] = useState('')
  if (!state) return null
  const active = state.coas.filter(coa => coa.status === 'active')
  if (active.length === 0) return null
  return (
    <div style={{ marginTop: 8 }}>
      <select value={coaId} onChange={e => setCoaId(e.target.value)} aria-label="Path to shelve" style={{ ...inputStyle, marginBottom: 8 }}>
        <option value="">Shelve a path…</option>
        {active.map(coa => <option key={coa.id} value={coa.id}>{coaPhrase(coa)}</option>)}
      </select>
      {coaId && (
        <>
          <input value={why} onChange={e => setWhy(e.target.value)} placeholder="Why" aria-label="Why" style={{ ...inputStyle, marginBottom: 8 }} />
          <input value={learned} onChange={e => setLearned(e.target.value)} placeholder="What was learned" aria-label="What was learned" style={{ ...inputStyle, marginBottom: 8 }} />
          <button type="button" style={quietButtonStyle} disabled={!why.trim() || !learned.trim()} onClick={async () => {
            const coa = state.coas.find(item => item.id === coaId)
            if (!coa) return
            const result = await act({ action: 'close_experiment', coa_id: coa.id, version: coa.version, why, learned })
            if (result.ok) {
              setCoaId('')
              setWhy('')
              setLearned('')
              setNotice('Path shelved.')
            }
          }}>Shelve</button>
        </>
      )}
    </div>
  )
}
