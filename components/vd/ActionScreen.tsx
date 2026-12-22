'use client'

import { useState } from 'react'
import { factorsForCoa, takenCount } from '@/lib/vd/coverage'
import { coaPhrase } from '@/lib/vd/phrases'
import type { Commitment, Member } from '@/lib/vd/types'
import { COLORS } from '@/lib/theme'
import { useVd } from './VdProvider'
import { cardStyle, inputStyle, pageStyle, primaryButtonStyle, textButtonStyle } from './ui'

export default function ActionScreen() {
  const { me, state, loading, act } = useVd()
  const [filter, setFilter] = useState('all')
  const [step, setStep] = useState('')

  if (loading || !state) return <main style={pageStyle}><p style={quiet}>Loading…</p></main>

  const people = state.members.filter(member => member.status === 'active' && member.user_id).sort((a, b) => a.display_name.localeCompare(b.display_name))
  const plan = state.weeks.plan
  const open = state.commitments.filter(item => item.status === 'open')
  const mineTaken = takenCount(state.commitments, me.userId, plan)
  const nowCoa = state.coas.find(coa => coa.status === 'active' && coa.placement === 'now')

  async function addStep() {
    const title = step.trim()
    if (!title || !nowCoa) return
    const result = await act({ action: 'create_steps', coa_id: nowCoa.id, steps: [title] })
    if (result.ok) setStep('')
  }

  return (
    <main style={pageStyle}>
      <h1 style={title}>Action</h1>
      <div style={{ display: 'inline-flex', border: '1px solid #E8E4DC', borderRadius: 8, overflow: 'hidden', margin: '12px 0', background: '#fff' }}>
        <Seg on={filter === 'all'} onClick={() => setFilter('all')}>Both</Seg>
        {people.map(person => <Seg key={person.user_id} on={filter === person.user_id} onClick={() => setFilter(person.user_id!)}>{person.display_name}</Seg>)}
      </div>

      <Milestone />

      <h2 style={heading}>Claimed this week</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
        {people.filter(person => filter === 'all' || filter === person.user_id).map(person => (
          <div key={person.user_id}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>{person.display_name} · {takenCount(state.commitments, person.user_id!, plan)} of 3</div>
            {state.commitments.filter(item => item.person_id === person.user_id && item.week_start === plan && item.status !== 'open').map(item => (
              <ClaimedCard key={item.id} item={item} mine={person.user_id === me.userId} />
            ))}
          </div>
        ))}
      </div>

      <h2 style={heading}>Open to claim</h2>
      {open.map(item => {
        const coa = state.coas.find(entry => entry.id === item.coa_id)
        const factors = factorsForCoa(state, item.coa_id)
        return (
          <article key={item.id} style={{ ...cardStyle, marginBottom: 8, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{item.title}</div>
              <div style={{ fontSize: 12, color: COLORS.muted, marginTop: 3 }}>{coa ? coaPhrase(coa) : ''}{factors.length ? ` · ${factors.map(factor => factor.title).join(' · ')}` : ''}</div>
            </div>
            <button type="button" style={{ ...primaryButtonStyle, opacity: mineTaken >= 3 ? 0.45 : 1, whiteSpace: 'nowrap' }} disabled={mineTaken >= 3} onClick={() => act({ action: 'commit_action', commitment_id: item.id, version: item.version })}>
              I&apos;ll take this
            </button>
          </article>
        )
      })}
      {nowCoa && (
        <input value={step} onChange={e => setStep(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addStep() }} placeholder="Add a step…" aria-label="Add a step" style={{ ...inputStyle, marginTop: 4 }} />
      )}

      <h2 style={heading}>Call prep</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
        {people.filter(person => filter === 'all' || filter === person.user_id).map(person => (
          <CallPrepCard key={person.user_id} person={person} editable={person.user_id === me.userId} />
        ))}
      </div>
    </main>
  )
}

const quiet = { fontSize: 13, color: COLORS.muted }
const title = { fontSize: 20, fontWeight: 700, margin: '16px 0 0' }
const heading = { fontSize: 14, fontWeight: 700, margin: '20px 0 8px' }

function Seg({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} style={{ border: 'none', borderRight: '1px solid #E8E4DC', background: on ? '#FDF6F3' : '#fff', color: on ? COLORS.primary : COLORS.text, fontSize: 13, fontWeight: 600, padding: '7px 12px', cursor: 'pointer', fontFamily: 'inherit' }}>{children}</button>
  )
}

function Milestone() {
  const { state, act } = useVd()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  if (!state) return null
  async function save() {
    if (!state) return
    if (draft !== state.goal.next_milestone) await act({ action: 'update_goal', version: state.goal.version, next_milestone: draft })
    setEditing(false)
  }
  return (
    <section style={{ ...cardStyle, marginBottom: 8 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.muted }}>Next milestone</div>
      {editing ? (
        <input value={draft} onChange={e => setDraft(e.target.value)} onBlur={save} onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false) }} autoFocus aria-label="Next milestone" style={{ ...inputStyle, marginTop: 6 }} />
      ) : (
        <button type="button" onClick={() => { setDraft(state.goal.next_milestone); setEditing(true) }} style={{ background: 'none', border: 'none', padding: 0, marginTop: 4, fontSize: 15, fontWeight: 600, cursor: 'text', fontFamily: 'inherit', color: state.goal.next_milestone ? COLORS.text : '#B5B0A8' }}>
          {state.goal.next_milestone || 'Add the next milestone…'}
        </button>
      )}
    </section>
  )
}

function ClaimedCard({ item, mine }: { item: Commitment; mine: boolean }) {
  const { state, act } = useVd()
  const [note, setNote] = useState(item.note)
  if (!state) return null
  const coa = state.coas.find(entry => entry.id === item.coa_id)
  const factors = factorsForCoa(state, item.coa_id)
  return (
    <article style={{ ...cardStyle, marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>{item.title}</div>
        <span style={{ fontSize: 12, color: item.status === 'done' ? COLORS.green : COLORS.muted }}>{item.status === 'done' ? 'Done' : item.status === 'missed' ? 'Not done' : 'Claimed'}</span>
      </div>
      <div style={{ fontSize: 12, color: COLORS.muted, marginTop: 3 }}>{coa ? coaPhrase(coa) : ''}{factors.length ? ` · ${factors.map(factor => factor.title).join(' · ')}` : ''}</div>
      {mine && item.status === 'claimed' && (
        <div style={{ marginTop: 8 }}>
          <input value={note} onChange={e => setNote(e.target.value)} placeholder="Note…" aria-label="Note" style={inputStyle} />
          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            <button type="button" style={primaryButtonStyle} onClick={() => act({ action: 'complete_action', commitment_id: item.id, version: item.version, done: true, note })}>Done</button>
            <button type="button" style={textButtonStyle} onClick={() => act({ action: 'complete_action', commitment_id: item.id, version: item.version, done: false, note })}>Not done</button>
            <button type="button" style={{ ...textButtonStyle, color: COLORS.muted }} onClick={() => act({ action: 'unclaim_action', commitment_id: item.id, version: item.version })}>Release</button>
          </div>
        </div>
      )}
      {item.note && item.status !== 'claimed' && <div style={{ fontSize: 13, marginTop: 6 }}>{item.note}</div>}
    </article>
  )
}

const PREP = [
  ['read', 'Read', 'read_text'],
  ['consider', 'Consider', 'consider_text'],
  ['give_input', 'Give input on', 'give_input_text'],
  ['do', 'Do', 'do_text'],
] as const

function CallPrepCard({ person, editable }: { person: Member; editable: boolean }) {
  const { state } = useVd()
  const prep = state?.call_prep.find(item => item.person_id === person.user_id && item.week_start === state.weeks.plan)
  return (
    <article style={cardStyle}>
      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>{person.display_name}</div>
      {PREP.map(([field, label, key]) => (
        <PrepList key={field} label={label} field={field} value={prep?.[key] ?? ''} version={prep?.version} editable={editable} />
      ))}
    </article>
  )
}

function PrepList({ label, field, value, version, editable }: { label: string; field: string; value: string; version?: number; editable: boolean }) {
  const { state, act } = useVd()
  const [draft, setDraft] = useState('')
  const lines = value.split('\n').map(line => line.trim()).filter(Boolean)

  async function write(next: string[]) {
    if (!state) return
    await act({ action: 'set_call_prep', week_start: state.weeks.plan, version, [field]: next.join('\n') })
  }

  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ fontSize: 12, fontWeight: 700 }}>{label}</div>
      {lines.map(line => (
        <div key={line} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, padding: '2px 0' }}>
          <span>{line}</span>
          {editable && <button type="button" style={{ ...textButtonStyle, color: COLORS.muted, fontSize: 12 }} onClick={() => write(lines.filter(item => item !== line))}>del</button>}
        </div>
      ))}
      {editable && (
        <input value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && draft.trim()) { write([...lines, draft.trim()]); setDraft('') } }} placeholder={`Add to ${label.toLowerCase()}…`} aria-label={`Add to ${label}`} style={{ ...inputStyle, marginTop: 4 }} />
      )}
    </div>
  )
}
