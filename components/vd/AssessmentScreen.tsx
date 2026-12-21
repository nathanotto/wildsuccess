'use client'

import { useState } from 'react'
import { factorsForCoa, takenCount } from '@/lib/vd/coverage'
import { coaPhrase } from '@/lib/vd/phrases'
import type { Factor } from '@/lib/vd/types'
import { formatWeek, formatWhen } from '@/lib/vd/weeks'
import { useVd } from './VdProvider'
import { cardStyle, h1Style, inputStyle, ledeStyle, pageStyle, primaryButtonStyle, quietButtonStyle, sectionStyle, sectionTitleStyle, textButtonStyle } from './ui'

export default function AssessmentScreen() {
  const { me, state, loading, act, setNotice } = useVd()
  if (loading || !state) {
    return <main style={pageStyle}><p style={ledeStyle}>Loading the board.</p></main>
  }

  const review = state.agenda.my_commitments
  const recordedThisWeek = state.commitments.filter(item =>
    item.week_start === state.weeks.plan && (item.status === 'done' || item.status === 'missed'),
  )
  const touched = new Set(review.flatMap(item => item.factors.map(factor => factor.id)))
  const assumptions = state.factors.filter(factor =>
    factor.factor_type === 'assumption' && (factor.assumption_state === 'untested' || factor.assumption_state === 'confirmed') && factor.status === 'active',
  )
  const otherTouched = state.factors.filter(factor =>
    touched.has(factor.id) && factor.status === 'active' && factor.factor_type !== 'assumption',
  )
  const openSteps = state.commitments.filter(item => item.status === 'open' && item.week_start === state.weeks.plan)
  const mine = takenCount(state.commitments, me.userId, state.weeks.plan)

  return (
    <main style={pageStyle}>
      <h1 style={h1Style}>Assessment</h1>
      <p style={ledeStyle}>The weekly call agenda, built from Mission, Action, and what already happened.</p>

      <section style={sectionStyle}>
        <h2 style={sectionTitleStyle}>1. My commitments</h2>
        <p style={ledeStyle}>Week of {formatWeek(state.weeks.review)}.</p>
        {review.length === 0 && <p style={ledeStyle}>Nothing was claimed last week.</p>}
        {review.map(item => (
          <article key={item.commitment.id} style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{item.commitment.title}</div>
              <div style={{ fontSize: 12, color: '#8A8578' }}>{outcomeLabel(item.commitment.status)} · {item.person_name}</div>
            </div>
            <div style={{ fontSize: 12, color: '#8A8578', marginTop: 4 }}>
              {item.coa ? coaPhrase(item.coa) : 'Course of action removed'}
            </div>
            <div style={{ fontSize: 12, color: '#8A8578' }}>
              {item.factors.length ? item.factors.map(factor => factor.title).join(' · ') : 'No factors linked'}
            </div>
            {item.commitment.note && <div style={{ fontSize: 13, marginTop: 6 }}>{item.commitment.note}</div>}
            {item.commitment.status === 'claimed' && item.commitment.person_id === me.userId && (
              <RecordOutcome commitmentId={item.commitment.id} version={item.commitment.version} title={item.commitment.title} />
            )}
          </article>
        ))}
        {recordedThisWeek.length > 0 && (
          <div style={{ marginTop: 8 }}>
            <div style={{ fontSize: 12, color: '#8A8578', marginBottom: 6 }}>Already recorded this week</div>
            {recordedThisWeek.map(item => (
              <div key={item.id} style={{ fontSize: 13, marginBottom: 4 }}>
                {outcomeLabel(item.status)}. {item.title}{item.note ? ` — ${item.note}` : ''}
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={sectionStyle}>
        <h2 style={sectionTitleStyle}>2. What changed and what&apos;s uncovered</h2>
        {assumptions.length === 0 && otherTouched.length === 0 && (
          <p style={ledeStyle}>No assumptions are waiting, and nothing from last week still needs a factor update.</p>
        )}
        {assumptions.map(factor => <FactorUpdate key={factor.id} factor={factor} />)}
        {otherTouched.map(factor => <FactorUpdate key={factor.id} factor={factor} />)}

        <div style={{ marginTop: 14 }}>
          {state.coverage.uncovered.length === 0 ? (
            <p style={ledeStyle}>Every active factor has a course of action.</p>
          ) : (
            <p style={ledeStyle}>
              Uncovered: {state.coverage.uncovered.map(factor => factor.title).join(', ')}.
            </p>
          )}
          {state.coverage.bare_constraints.length > 0 && (
            <p style={{ ...ledeStyle, borderLeft: '2px solid #E8E4DC', paddingLeft: 10 }}>
              No course of action for {state.coverage.bare_constraints.map(factor => factor.title).join(', ')}.
            </p>
          )}
        </div>

        <h3 style={{ ...sectionTitleStyle, marginTop: 16 }}>Close-out notes</h3>
        {state.agenda.close_outs.length === 0 && <p style={ledeStyle}>No shelved paths.</p>}
        {state.agenda.close_outs.map(coa => (
          <article key={coa.id} style={cardStyle}>
            <div style={{ fontSize: 14 }}>{coaPhrase(coa)}</div>
            <div style={{ fontSize: 13, marginTop: 6 }}>Why: {coa.close_out_why}</div>
            <div style={{ fontSize: 13 }}>Learned: {coa.close_out_learned}</div>
          </article>
        ))}
        <ShelveForm />
      </section>

      <section style={sectionStyle}>
        <h2 style={sectionTitleStyle}>3. Decisions and what&apos;s next</h2>
        {state.agenda.open_decisions.length === 0 && <p style={ledeStyle}>No open decisions.</p>}
        {state.agenda.open_decisions.map(decision => (
          <DecisionRow key={decision.id} id={decision.id} version={decision.version} body={decision.body} />
        ))}
        {state.agenda.next_coas.length === 0 && state.agenda.later_coas.length === 0 && (
          <p style={ledeStyle}>Nothing is waiting in Next or Later.</p>
        )}
        {state.agenda.next_coas.map(coa => (
          <PromoteRow key={coa.id} id={coa.id} />
        ))}
        {state.agenda.later_coas.map(coa => (
          <div key={coa.id} style={{ fontSize: 13, color: '#8A8578', marginBottom: 6 }}>Later. {coaPhrase(coa)}</div>
        ))}
        <p style={ledeStyle}>
          <a href="/vd/mission" style={{ color: '#B8552E', fontWeight: 600, textDecoration: 'none' }}>Mission</a>
          {' '}holds new courses of action for uncovered factors.
        </p>
      </section>

      <section style={sectionStyle}>
        <h2 style={sectionTitleStyle}>4. Next week&apos;s commitments</h2>
        <p style={ledeStyle}>
          Week of {formatWeek(state.weeks.plan)}. You have {mine} of 3.
          {' '}<a href="/vd" style={{ color: '#B8552E', fontWeight: 600, textDecoration: 'none' }}>Action</a> has the full list and call prep.
        </p>
        {openSteps.length === 0 && <p style={ledeStyle}>No open steps. Break a Now course of action into steps on Mission.</p>}
        {openSteps.map(item => {
          const coa = state.coas.find(entry => entry.id === item.coa_id)
          const factors = factorsForCoa(state, item.coa_id)
          return (
            <article key={item.id} style={cardStyle}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{item.title}</div>
              <div style={{ fontSize: 12, color: '#8A8578', marginTop: 4 }}>
                {coa ? coaPhrase(coa) : ''}{factors.length ? ` · ${factors.map(factor => factor.title).join(', ')}` : ''}
              </div>
              <button
                type="button"
                style={{ ...primaryButtonStyle, marginTop: 8, opacity: mine >= 3 ? 0.45 : 1 }}
                disabled={mine >= 3}
                onClick={async () => {
                  const result = await act({ action: 'commit_action', commitment_id: item.id, version: item.version })
                  if (result.ok) setNotice(`You claimed “${item.title}”. ${result.data.claimed_count} of 3 this week.`)
                }}
              >
                {mine >= 3 ? 'You already have 3' : "I'll take this"}
              </button>
            </article>
          )
        })}
      </section>

      <section style={sectionStyle}>
        <h2 style={sectionTitleStyle}>Log</h2>
        {state.log.length === 0 && <p style={ledeStyle}>Nothing recorded yet.</p>}
        {state.log.map(entry => (
          <div key={entry.id} style={{ fontSize: 13, padding: '7px 0', borderTop: '1px solid #F0EDE6', lineHeight: 1.4 }}>
            <span style={{ color: '#8A8578' }}>{formatWhen(entry.created_at)}</span>
            {' · '}
            <span style={{ fontWeight: 600 }}>{entry.actor_label}</span>
            {' · '}
            {entry.summary}
          </div>
        ))}
      </section>
    </main>
  )
}

function outcomeLabel(status: string) {
  if (status === 'done') return 'Done'
  if (status === 'missed') return 'Not done'
  if (status === 'claimed') return 'Not recorded'
  return status
}

function RecordOutcome({ commitmentId, version, title }: { commitmentId: string; version: number; title: string }) {
  const { act, setNotice } = useVd()
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  async function finish(done: boolean) {
    setSaving(true)
    const result = await act({ action: 'complete_action', commitment_id: commitmentId, version, done, note })
    setSaving(false)
    if (result.ok) {
      setNotice(done
        ? `Marked “${title}” done. Update the factors below if the result settled one.`
        : `Marked “${title}” not done.`)
    }
  }

  return (
    <div style={{ marginTop: 8 }}>
      <input value={note} onChange={e => setNote(e.target.value)} placeholder="Optional note" aria-label="Note" style={{ ...inputStyle, marginBottom: 8 }} />
      <button type="button" style={primaryButtonStyle} disabled={saving} onClick={() => finish(true)}>Mark done</button>
      <button type="button" style={{ ...quietButtonStyle, marginLeft: 8 }} disabled={saving} onClick={() => finish(false)}>Not done</button>
    </div>
  )
}

function FactorUpdate({ factor }: { factor: Factor }) {
  const { act, setNotice } = useVd()
  const [makeFact, setMakeFact] = useState(false)
  const [saving, setSaving] = useState(false)
  const assumption = factor.factor_type === 'assumption'

  async function resolve(result: 'confirmed' | 'disproven' | 'resolved', asFact = false) {
    setSaving(true)
    const saved = await act({
      action: 'resolve_assumption',
      factor_id: factor.id,
      version: factor.version,
      result,
      make_fact: asFact,
    })
    setSaving(false)
    if (saved.ok) {
      setNotice(asFact
        ? `“${factor.title}” is now a fact.`
        : result === 'confirmed'
          ? `Confirmed “${factor.title}”.`
          : result === 'disproven'
            ? `Disproved “${factor.title}”. It is resolved.`
            : `Resolved “${factor.title}”.`)
    }
  }

  return (
    <article style={cardStyle}>
      <div style={{ fontSize: 14 }}>{factor.title}</div>
      <div style={{ fontSize: 12, color: '#8A8578', margin: '4px 0 8px' }}>
        {assumption ? `Assumption · ${factor.assumption_state}` : factor.factor_type === 'wild_success' ? 'Wild Success' : factor.factor_type === 'constraint' ? 'Constraint' : factor.factor_type === 'driver' ? 'Driver' : 'Fact'}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {assumption && factor.assumption_state === 'untested' && (
          <button type="button" style={primaryButtonStyle} disabled={saving} onClick={() => resolve('confirmed', makeFact)}>Confirm</button>
        )}
        {assumption && factor.assumption_state === 'confirmed' && (
          <button type="button" style={primaryButtonStyle} disabled={saving} onClick={() => resolve('confirmed', true)}>Make this a fact</button>
        )}
        {assumption && (
          <button type="button" style={quietButtonStyle} disabled={saving} onClick={() => resolve('disproven')}>Disprove</button>
        )}
        <button type="button" style={quietButtonStyle} disabled={saving} onClick={() => resolve('resolved')}>Resolve</button>
        {assumption && factor.assumption_state === 'untested' && (
          <label style={{ fontSize: 12, color: '#8A8578', display: 'flex', gap: 6, alignItems: 'center' }}>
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
  const [saving, setSaving] = useState(false)
  if (!state) return null
  const active = state.coas.filter(coa => coa.status === 'active')
  if (active.length === 0) return null

  async function shelve() {
    const coa = state!.coas.find(item => item.id === coaId)
    if (!coa) return
    setSaving(true)
    const result = await act({
      action: 'close_experiment',
      coa_id: coa.id,
      version: coa.version,
      why,
      learned,
    })
    setSaving(false)
    if (result.ok) {
      setWhy('')
      setLearned('')
      setCoaId('')
      setNotice('Path shelved. It no longer covers its factors, and the note is in the log.')
    }
  }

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
          <button type="button" style={quietButtonStyle} disabled={saving || !why.trim() || !learned.trim()} onClick={shelve}>Shelve</button>
        </>
      )}
    </div>
  )
}

function DecisionRow({ id, version, body }: { id: string; version: number; body: string }) {
  const { act, setNotice } = useVd()
  const [note, setNote] = useState('')
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  async function markMade() {
    setSaving(true)
    const result = await act({ action: 'log_decision', id, version, status: 'made', body, note })
    setSaving(false)
    if (result.ok) setNotice('Decision recorded as yours.')
  }

  return (
    <article style={cardStyle}>
      <div style={{ fontSize: 14 }}>{body}</div>
      {!open && <button type="button" style={{ ...textButtonStyle, marginTop: 8 }} onClick={() => setOpen(true)}>Mark made</button>}
      {open && (
        <div style={{ marginTop: 8 }}>
          <input value={note} onChange={e => setNote(e.target.value)} placeholder="Optional note" aria-label="Decision note" style={{ ...inputStyle, marginBottom: 8 }} />
          <button type="button" style={primaryButtonStyle} disabled={saving} onClick={markMade}>Record decision</button>
        </div>
      )}
    </article>
  )
}

function PromoteRow({ id }: { id: string }) {
  const { state, act, setNotice } = useVd()
  if (!state) return null
  const coa = state.coas.find(item => item.id === id)
  if (!coa) return null

  async function promote() {
    if (!coa) return
    const result = await act({
      action: 'upsert_action',
      id: coa.id,
      version: coa.version,
      do_text: coa.do_text,
      in_order_to: coa.in_order_to,
      placement: 'now',
      factor_ids: factorsForCoa(state!, coa.id).map(factor => factor.id),
      resource_needs: coa.resource_needs,
    })
    if (result.ok) setNotice('Moved to Now. Break it into steps on Mission when you want them claimed.')
  }

  return (
    <article style={cardStyle}>
      <div style={{ fontSize: 14 }}>{coaPhrase(coa)}</div>
      <button type="button" style={{ ...textButtonStyle, marginTop: 8 }} onClick={promote}>Move to now</button>
    </article>
  )
}
