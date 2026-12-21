'use client'

import { factorsForCoa, takenCount } from '@/lib/vd/coverage'
import { coaPhrase } from '@/lib/vd/phrases'
import { formatWeek } from '@/lib/vd/weeks'
import { COLORS } from '@/lib/theme'
import { FactorUpdate } from './AssessmentScreen'
import { useVd } from './VdProvider'
import { Pill, cardStyle, h1Style, ledeStyle, pageStyle, primaryButtonStyle, textButtonStyle } from './ui'

export default function CallScreen() {
  const { me, state, loading, act, setNotice } = useVd()
  if (loading || !state) return <main style={pageStyle}><p style={ledeStyle}>Loading the board.</p></main>

  const assumptions = state.factors.filter(factor =>
    factor.factor_type === 'assumption' && factor.status === 'active' && (factor.assumption_state === 'untested' || factor.assumption_state === 'confirmed'),
  )
  const openSteps = state.commitments.filter(item => item.status === 'open')
  const mine = takenCount(state.commitments, me.userId, state.weeks.plan)

  return (
    <main style={pageStyle}>
      <h1 style={h1Style}>Weekly call</h1>
      <p style={ledeStyle}>One hour. Four parts, in this order.</p>

      <section style={{ marginBottom: 22 }}>
        <h2 style={head}>1. My commitments</h2>
        <p style={ledeStyle}>Week of {formatWeek(state.weeks.review)}.</p>
        {state.agenda.my_commitments.length === 0 && <p style={ledeStyle}>Nothing was claimed last week.</p>}
        {state.agenda.my_commitments.map(item => (
          <article key={item.commitment.id} style={{ ...cardStyle, marginBottom: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{item.commitment.title}</div>
            <div style={{ fontSize: 12, color: COLORS.muted, marginTop: 2 }}>
              {item.person_name} · {item.commitment.status === 'done' ? 'Done' : item.commitment.status === 'missed' ? 'Not done' : 'Not recorded'}
              {item.commitment.note ? ` · ${item.commitment.note}` : ''}
            </div>
            <div>{item.factors.map(factor => <Pill key={factor.id}>{factor.title}</Pill>)}</div>
          </article>
        ))}
      </section>

      <section style={{ marginBottom: 22 }}>
        <h2 style={head}>2. What changed and what&apos;s uncovered</h2>
        {assumptions.map(factor => <FactorUpdate key={factor.id} factor={factor} />)}
        {state.coverage.uncovered.length > 0 && (
          <p style={ledeStyle}>Uncovered: {state.coverage.uncovered.map(factor => factor.title).join(', ')}.</p>
        )}
        {state.coverage.bare_constraints.length > 0 && (
          <p style={ledeStyle}>No course of action for {state.coverage.bare_constraints.map(factor => factor.title).join(', ')}.</p>
        )}
        {state.agenda.close_outs.map(coa => (
          <article key={coa.id} style={{ ...cardStyle, marginBottom: 8 }}>
            <div style={{ fontSize: 14 }}>{coaPhrase(coa)}</div>
            <div style={{ fontSize: 13, color: COLORS.muted }}>Why: {coa.close_out_why}. Learned: {coa.close_out_learned}.</div>
          </article>
        ))}
      </section>

      <section style={{ marginBottom: 22 }}>
        <h2 style={head}>3. Decisions and what&apos;s next</h2>
        {state.agenda.open_decisions.length === 0 && <p style={ledeStyle}>No open decisions.</p>}
        {state.agenda.open_decisions.map(decision => (
          <article key={decision.id} style={{ ...cardStyle, marginBottom: 8, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ fontSize: 14 }}>{decision.body}</div>
            <button type="button" style={textButtonStyle} onClick={async () => {
              const result = await act({ action: 'log_decision', id: decision.id, version: decision.version, status: 'made', body: decision.body })
              if (result.ok) setNotice('Decision recorded as yours.')
            }}>Mark made</button>
          </article>
        ))}
        {state.agenda.next_coas.map(coa => (
          <article key={coa.id} style={{ ...cardStyle, marginBottom: 8, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ fontSize: 14 }}>{coaPhrase(coa)}</div>
            <button type="button" style={textButtonStyle} onClick={async () => {
              const result = await act({
                action: 'upsert_action', id: coa.id, version: coa.version,
                do_text: coa.do_text, in_order_to: coa.in_order_to, placement: 'now',
                factor_ids: factorsForCoa(state, coa.id).map(factor => factor.id),
                resource_needs: coa.resource_needs,
              })
              if (result.ok) setNotice('Moved to Now.')
            }}>Move to now</button>
          </article>
        ))}
      </section>

      <section>
        <h2 style={head}>4. Next week&apos;s commitments</h2>
        <p style={ledeStyle}>Week of {formatWeek(state.weeks.plan)}. You have {mine} of 3. Call prep is on Action.</p>
        {openSteps.length === 0 && <p style={ledeStyle}>No open steps.</p>}
        {openSteps.map(item => {
          const coa = state.coas.find(entry => entry.id === item.coa_id)
          return (
            <article key={item.id} style={{ ...cardStyle, marginBottom: 8, display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{item.title}</div>
                <div style={{ fontSize: 12, color: COLORS.muted }}>{coa ? coaPhrase(coa) : ''}</div>
              </div>
              <button type="button" style={{ ...primaryButtonStyle, opacity: mine >= 3 ? 0.45 : 1 }} disabled={mine >= 3} onClick={async () => {
                const result = await act({ action: 'commit_action', commitment_id: item.id, version: item.version })
                if (result.ok) setNotice(`You claimed “${item.title}”. ${result.data.claimed_count} of 3 this week.`)
              }}>{mine >= 3 ? 'You have 3' : "I'll take this"}</button>
            </article>
          )
        })}
      </section>
    </main>
  )
}

const head = { fontSize: 14, fontWeight: 700, margin: '0 0 8px' }
