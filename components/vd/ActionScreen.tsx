'use client'

import { useState } from 'react'
import { factorsForCoa, takenCount } from '@/lib/vd/coverage'
import { coaPhrase } from '@/lib/vd/phrases'
import type { Commitment, Member } from '@/lib/vd/types'
import { formatWeek } from '@/lib/vd/weeks'
import { COLORS } from '@/lib/theme'
import { useVd } from './VdProvider'
import { Modal, Pill, cardStyle, h1Style, inputStyle, ledeStyle, pageStyle, primaryButtonStyle, quietButtonStyle, textButtonStyle } from './ui'

export default function ActionScreen() {
  const { me, state, loading, act, setNotice } = useVd()
  const [filter, setFilter] = useState('all')
  const [milestoneOpen, setMilestoneOpen] = useState(false)
  const [milestone, setMilestone] = useState('')

  if (loading || !state) return <main style={pageStyle}><p style={ledeStyle}>Loading the board.</p></main>

  const people = state.members
    .filter(member => member.status === 'active' && member.user_id)
    .sort((a, b) => a.display_name.localeCompare(b.display_name))
  const plan = state.weeks.plan
  const open = state.commitments.filter(item => item.status === 'open')
  const mineTaken = takenCount(state.commitments, me.userId, plan)

  async function claim(item: Commitment) {
    const result = await act({ action: 'commit_action', commitment_id: item.id, version: item.version })
    if (result.ok) setNotice(`You claimed “${item.title}”. ${result.data.claimed_count} of 3 for you this week.`)
  }

  return (
    <main style={pageStyle}>
      <h1 style={h1Style}>Action</h1>
      <p style={ledeStyle}>Week of {formatWeek(plan)}. What is claimed, what is open, and what to bring to the call.</p>

      <div style={{ display: 'inline-flex', border: '1px solid #E8E4DC', borderRadius: 8, overflow: 'hidden', marginBottom: 16, background: '#fff' }}>
        <Seg on={filter === 'all'} onClick={() => setFilter('all')}>Both</Seg>
        {people.map(person => (
          <Seg key={person.user_id} on={filter === person.user_id} onClick={() => setFilter(person.user_id!)}>{person.display_name}</Seg>
        ))}
      </div>

      <section style={{ ...cardStyle, marginBottom: 18, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.muted, letterSpacing: 0.3 }}>Next milestone</div>
          <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2 }}>{state.goal.next_milestone || 'None set.'}</div>
        </div>
        <button type="button" style={quietButtonStyle} onClick={() => { setMilestone(state.goal.next_milestone); setMilestoneOpen(true) }}>
          {state.goal.next_milestone ? 'Change' : 'Set it'}
        </button>
      </section>

      <h2 style={sectionHead}>Claimed this week</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12, marginBottom: 22 }}>
        {people.filter(person => filter === 'all' || filter === person.user_id).map(person => (
          <div key={person.user_id}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
              {person.display_name} · {takenCount(state.commitments, person.user_id!, plan)} of 3
            </div>
            {state.commitments.filter(item => item.person_id === person.user_id && item.week_start === plan && item.status !== 'open').length === 0 && (
              <p style={{ ...ledeStyle, margin: 0 }}>Nothing claimed.</p>
            )}
            {state.commitments.filter(item => item.person_id === person.user_id && item.week_start === plan && item.status !== 'open').map(item => (
              <ClaimedCard key={item.id} item={item} mine={person.user_id === me.userId} />
            ))}
          </div>
        ))}
      </div>

      <h2 style={sectionHead}>Open to claim</h2>
      {open.length === 0 && <p style={ledeStyle}>Nothing is open. On Mission, break a Now course of action into steps.</p>}
      <div style={{ display: 'grid', gap: 8, marginBottom: 22 }}>
        {open.map(item => {
          const coa = state.coas.find(entry => entry.id === item.coa_id)
          const factors = factorsForCoa(state, item.coa_id)
          return (
            <article key={item.id} style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{item.title}</div>
                <Trace coa={coa ? coaPhrase(coa) : ''} factors={factors.map(factor => factor.title)} />
              </div>
              <button type="button" style={{ ...primaryButtonStyle, opacity: mineTaken >= 3 ? 0.45 : 1, whiteSpace: 'nowrap' }} disabled={mineTaken >= 3} onClick={() => claim(item)}>
                {mineTaken >= 3 ? 'You have 3' : "I'll take this"}
              </button>
            </article>
          )
        })}
      </div>

      <h2 style={sectionHead}>Call prep</h2>
      <p style={ledeStyle}>For the week of {formatWeek(plan)}.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
        {people.filter(person => filter === 'all' || filter === person.user_id).map(person => (
          <CallPrepCard key={person.user_id} person={person} editable={person.user_id === me.userId} />
        ))}
      </div>

      {milestoneOpen && (
        <Modal title="Next milestone" onClose={() => setMilestoneOpen(false)}>
          <input value={milestone} onChange={e => setMilestone(e.target.value)} aria-label="Next milestone" style={{ ...inputStyle, marginBottom: 12 }} />
          <button type="button" style={primaryButtonStyle} onClick={async () => {
            const result = await act({ action: 'update_goal', version: state.goal.version, next_milestone: milestone })
            if (result.ok) {
              setMilestoneOpen(false)
              setNotice('Next milestone saved.')
            }
          }}>Save</button>
        </Modal>
      )}
    </main>
  )
}

const sectionHead = { fontSize: 14, fontWeight: 700, margin: '0 0 8px' }

function Seg({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} style={{
      border: 'none', borderRight: '1px solid #E8E4DC', background: on ? '#FDF6F3' : '#fff',
      color: on ? COLORS.primary : COLORS.text, fontSize: 13, fontWeight: 600, padding: '7px 12px', cursor: 'pointer', fontFamily: 'inherit',
    }}>{children}</button>
  )
}

function Trace({ coa, factors }: { coa: string; factors: string[] }) {
  return (
    <div style={{ marginTop: 4 }}>
      {coa && <Pill color={COLORS.blue}>{coa}</Pill>}
      {factors.map(factor => <Pill key={factor}>{factor}</Pill>)}
    </div>
  )
}

function ClaimedCard({ item, mine }: { item: Commitment; mine: boolean }) {
  const { state, act, setNotice } = useVd()
  const [noteOpen, setNoteOpen] = useState(false)
  const [note, setNote] = useState('')
  if (!state) return null
  const coa = state.coas.find(entry => entry.id === item.coa_id)
  const factors = factorsForCoa(state, item.coa_id)
  const status = item.status === 'done' ? 'Done' : item.status === 'missed' ? 'Not done' : 'Claimed'

  async function finish(done: boolean) {
    const result = await act({ action: 'complete_action', commitment_id: item.id, version: item.version, done, note })
    if (result.ok) {
      setNoteOpen(false)
      setNotice(done ? `Marked “${item.title}” done. It will show on Assessment.` : `Marked “${item.title}” not done.`)
    }
  }

  return (
    <article style={{ ...cardStyle, marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>{item.title}</div>
        <span style={{ fontSize: 12, color: item.status === 'done' ? COLORS.green : COLORS.muted }}>{status}</span>
      </div>
      <Trace coa={coa ? coaPhrase(coa) : ''} factors={factors.map(factor => factor.title)} />
      {item.note && <div style={{ fontSize: 13, marginTop: 6 }}>{item.note}</div>}
      {mine && item.status === 'claimed' && !noteOpen && (
        <button type="button" style={{ ...primaryButtonStyle, marginTop: 10 }} onClick={() => setNoteOpen(true)}>Done</button>
      )}
      {mine && item.status === 'claimed' && noteOpen && (
        <div style={{ marginTop: 8 }}>
          <input value={note} onChange={e => setNote(e.target.value)} placeholder="Optional note" aria-label="Note" style={inputStyle} />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button type="button" style={primaryButtonStyle} onClick={() => finish(true)}>Mark done</button>
            <button type="button" style={quietButtonStyle} onClick={() => finish(false)}>Didn&apos;t do this</button>
            <button type="button" style={textButtonStyle} onClick={() => setNoteOpen(false)}>Cancel</button>
          </div>
        </div>
      )}
    </article>
  )
}

function CallPrepCard({ person, editable }: { person: Member; editable: boolean }) {
  const { state, act, setNotice } = useVd()
  const prep = state?.call_prep.find(item => item.person_id === person.user_id && item.week_start === state.weeks.plan)
  const [open, setOpen] = useState(false)
  const [read, setRead] = useState(prep?.read_text ?? '')
  const [consider, setConsider] = useState(prep?.consider_text ?? '')
  const [give, setGive] = useState(prep?.give_input_text ?? '')
  const [doText, setDoText] = useState(prep?.do_text ?? '')

  const rows = [
    ['Read', prep?.read_text],
    ['Consider', prep?.consider_text],
    ['Give input on', prep?.give_input_text],
    ['Do', prep?.do_text],
  ] as const

  return (
    <article style={cardStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 700 }}>{person.display_name}</div>
        {editable && <button type="button" style={textButtonStyle} onClick={() => setOpen(true)}>Edit</button>}
      </div>
      {rows.map(([label, value]) => (
        <div key={label} style={{ fontSize: 13, marginBottom: 6 }}>
          <span style={{ fontWeight: 600 }}>{label}. </span>
          <span style={{ color: COLORS.muted }}>{value || '—'}</span>
        </div>
      ))}
      {open && state && (
        <Modal title="Call prep" onClose={() => setOpen(false)}>
          <PrepField label="Read" value={read} onChange={setRead} />
          <PrepField label="Consider" value={consider} onChange={setConsider} />
          <PrepField label="Give input on" value={give} onChange={setGive} />
          <PrepField label="Do" value={doText} onChange={setDoText} />
          <button type="button" style={primaryButtonStyle} onClick={async () => {
            const result = await act({
              action: 'set_call_prep', week_start: state.weeks.plan, version: prep?.version,
              read, consider, give_input: give, do: doText,
            })
            if (result.ok) {
              setOpen(false)
              setNotice('Call prep saved for this week.')
            }
          }}>Save call prep</button>
        </Modal>
      )}
    </article>
  )
}

function PrepField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label style={{ display: 'block', marginBottom: 8 }}>
      <span style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>{label}</span>
      <textarea value={value} onChange={e => onChange(e.target.value)} rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
    </label>
  )
}
