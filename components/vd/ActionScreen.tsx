'use client'

import { useState } from 'react'
import { factorsForCoa, takenCount } from '@/lib/vd/coverage'
import { coaPhrase } from '@/lib/vd/phrases'
import type { Commitment, Member } from '@/lib/vd/types'
import { formatWeek } from '@/lib/vd/weeks'
import { useVd } from './VdProvider'
import { cardStyle, h1Style, inputStyle, ledeStyle, pageStyle, primaryButtonStyle, quietButtonStyle, sectionStyle, sectionTitleStyle, textButtonStyle } from './ui'

export default function ActionScreen() {
  const { me, state, loading, act, setNotice } = useVd()
  const [filter, setFilter] = useState<'all' | string>('all')
  const [milestone, setMilestone] = useState<string | null>(null)
  const [savingMilestone, setSavingMilestone] = useState(false)

  if (loading || !state) {
    return <main style={pageStyle}><p style={ledeStyle}>Loading the board.</p></main>
  }

  const people = state.members
    .filter(member => member.status === 'active' && member.user_id)
    .sort((a, b) => a.display_name.localeCompare(b.display_name))
  const plan = state.weeks.plan
  const open = state.commitments.filter(item => item.status === 'open')
  const mineTaken = takenCount(state.commitments, me.userId, plan)

  async function claim(item: Commitment) {
    const result = await act({ action: 'commit_action', commitment_id: item.id, version: item.version })
    if (result.ok) {
      const count = result.data.claimed_count
      setNotice(`You claimed “${item.title}”. ${count} of 3 for you this week.`)
    }
  }

  async function saveMilestone() {
    setSavingMilestone(true)
    const result = await act({
      action: 'update_goal',
      version: state!.goal.version,
      next_milestone: milestone ?? '',
    })
    setSavingMilestone(false)
    if (result.ok) {
      setMilestone(null)
      setNotice('Next milestone saved. It stays on Action until you change it.')
    }
  }

  return (
    <main style={pageStyle}>
      <h1 style={h1Style}>Action</h1>
      <p style={ledeStyle}>Week of {formatWeek(plan)}. Claim 1 to 3. The same layout every week.</p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
        <FilterChip current={filter} value="all" onClick={setFilter}>Both</FilterChip>
        {people.map(person => (
          <FilterChip key={person.user_id} current={filter} value={person.user_id!} onClick={setFilter}>
            {person.display_name}
          </FilterChip>
        ))}
      </div>

      <section style={sectionStyle}>
        <h2 style={sectionTitleStyle}>Next milestone</h2>
        {milestone === null ? (
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline' }}>
            <div style={{ fontSize: 14, color: state.goal.next_milestone ? '#2D2A26' : '#8A8578' }}>
              {state.goal.next_milestone || 'None set.'}
            </div>
            <button type="button" style={textButtonStyle} onClick={() => setMilestone(state.goal.next_milestone)}>
              {state.goal.next_milestone ? 'Change' : 'Set it'}
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              value={milestone}
              onChange={e => setMilestone(e.target.value)}
              aria-label="Next milestone"
              style={inputStyle}
            />
            <button type="button" style={primaryButtonStyle} disabled={savingMilestone} onClick={saveMilestone}>
              {savingMilestone ? 'Saving…' : 'Save'}
            </button>
          </div>
        )}
      </section>

      <section style={sectionStyle}>
        <h2 style={sectionTitleStyle}>Open to claim</h2>
        {open.length === 0 && (
          <p style={ledeStyle}>Nothing is open. On Mission, break a Now course of action into steps.</p>
        )}
        {open.map(item => {
          const coa = state.coas.find(entry => entry.id === item.coa_id) ?? null
          const factors = factorsForCoa(state, item.coa_id)
          const blocked = mineTaken >= 3
          return (
            <article key={item.id} style={cardStyle}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{item.title}</div>
              <Trace coa={coa ? coaPhrase(coa) : ''} factors={factors.map(factor => factor.title)} />
              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  style={{ ...primaryButtonStyle, opacity: blocked ? 0.45 : 1 }}
                  disabled={blocked}
                  onClick={() => claim(item)}
                >
                  {blocked ? 'You already have 3' : "I'll take this"}
                </button>
              </div>
            </article>
          )
        })}
      </section>

      <section style={sectionStyle}>
        <h2 style={sectionTitleStyle}>Claimed</h2>
        {people.filter(person => filter === 'all' || filter === person.user_id).map(person => (
          <PersonCommitments
            key={person.user_id}
            person={person}
            items={state.commitments.filter(item => item.person_id === person.user_id && item.week_start === plan && item.status !== 'open')}
            isMe={person.user_id === me.userId}
            stateCoas={state.coas}
            stateLinks={state.links}
            stateFactors={state.factors}
          />
        ))}
      </section>

      <section style={sectionStyle}>
        <h2 style={sectionTitleStyle}>Call prep</h2>
        <p style={{ ...ledeStyle, marginBottom: 10 }}>For the week of {formatWeek(plan)}.</p>
        {people.filter(person => filter === 'all' || filter === person.user_id).map(person => (
          <CallPrepCard key={person.user_id} person={person} editable={person.user_id === me.userId} />
        ))}
      </section>
    </main>
  )
}

function FilterChip({ current, value, onClick, children }: { current: string; value: string; onClick: (value: 'all' | string) => void; children: React.ReactNode }) {
  const on = current === value
  return (
    <button
      type="button"
      onClick={() => onClick(value)}
      style={{
        ...quietButtonStyle,
        background: on ? '#FDF6F3' : 'transparent',
        borderColor: on ? '#B8552E' : '#E8E4DC',
        color: on ? '#B8552E' : '#2D2A26',
      }}
    >
      {children}
    </button>
  )
}

function Trace({ coa, factors }: { coa: string; factors: string[] }) {
  return (
    <div style={{ fontSize: 12, color: '#8A8578', marginTop: 4, lineHeight: 1.4 }}>
      {coa && <div>{coa}</div>}
      <div>{factors.length ? factors.join(' · ') : 'No factors linked'}</div>
    </div>
  )
}

function PersonCommitments({
  person, items, isMe, stateCoas, stateLinks, stateFactors,
}: {
  person: Member
  items: Commitment[]
  isMe: boolean
  stateCoas: { id: string; do_text: string; in_order_to: string }[]
  stateLinks: { coa_id: string; factor_id: string }[]
  stateFactors: { id: string; title: string }[]
}) {
  const count = items.length
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
        {person.display_name} · {count} of 3
      </div>
      {items.length === 0 && <p style={{ fontSize: 13, color: '#8A8578', margin: '0 0 8px' }}>Nothing claimed.</p>}
      {items.map(item => {
        const coa = stateCoas.find(entry => entry.id === item.coa_id)
        const factorIds = new Set(stateLinks.filter(link => link.coa_id === item.coa_id).map(link => link.factor_id))
        const factors = stateFactors.filter(factor => factorIds.has(factor.id)).map(factor => factor.title)
        return (
            <CommitmentCard
            key={item.id}
            item={item}
            coa={coa ? coaPhrase(coa) : ''}
            factors={factors}
            isMe={isMe}
          />
        )
      })}
    </div>
  )
}

function CommitmentCard({ item, coa, factors, isMe }: { item: Commitment; coa: string; factors: string[]; isMe: boolean }) {
  const { act, setNotice } = useVd()
  const [note, setNote] = useState('')
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  async function finish(done: boolean) {
    setSaving(true)
    const result = await act({
      action: 'complete_action',
      commitment_id: item.id,
      version: item.version,
      done,
      note,
    })
    setSaving(false)
    if (result.ok) {
      setOpen(false)
      setNotice(done
        ? `Marked “${item.title}” done. It will show on Assessment with the factors it addressed.`
        : `Marked “${item.title}” not done. Assessment will ask what that means for the factors.`)
    }
  }

  const statusLabel = item.status === 'done' ? 'Done' : item.status === 'missed' ? 'Not done' : 'Claimed'
  return (
    <article style={cardStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>{item.title}</div>
        <div style={{ fontSize: 12, color: '#8A8578' }}>{statusLabel}</div>
      </div>
      <Trace coa={coa} factors={factors} />
      {item.note && <div style={{ fontSize: 13, marginTop: 6 }}>{item.note}</div>}
      {isMe && item.status === 'claimed' && !open && (
        <div style={{ marginTop: 8 }}>
          <button type="button" style={textButtonStyle} onClick={() => setOpen(true)}>Done</button>
        </div>
      )}
      {isMe && item.status === 'claimed' && open && (
        <div style={{ marginTop: 8 }}>
          <input
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Optional note"
            aria-label="Note"
            style={inputStyle}
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button type="button" style={primaryButtonStyle} disabled={saving} onClick={() => finish(true)}>Mark done</button>
            <button type="button" style={quietButtonStyle} disabled={saving} onClick={() => finish(false)}>Didn&apos;t do this</button>
          </div>
        </div>
      )}
    </article>
  )
}

function CallPrepCard({ person, editable }: { person: Member; editable: boolean }) {
  const { state, act, setNotice } = useVd()
  const prep = state?.call_prep.find(item => item.person_id === person.user_id && item.week_start === state.weeks.plan)
  const [read, setRead] = useState(prep?.read_text ?? '')
  const [consider, setConsider] = useState(prep?.consider_text ?? '')
  const [give, setGive] = useState(prep?.give_input_text ?? '')
  const [doText, setDoText] = useState(prep?.do_text ?? '')
  const [saving, setSaving] = useState(false)

  async function save() {
    if (!state) return
    setSaving(true)
    const result = await act({
      action: 'set_call_prep',
      week_start: state.weeks.plan,
      version: prep?.version,
      read,
      consider,
      give_input: give,
      do: doText,
    })
    setSaving(false)
    if (result.ok) setNotice('Call prep saved for this week.')
  }

  return (
    <article style={cardStyle}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>{person.display_name}</div>
      {editable ? (
        <>
          <PrepField label="Read" value={read} onChange={setRead} />
          <PrepField label="Consider" value={consider} onChange={setConsider} />
          <PrepField label="Give input" value={give} onChange={setGive} />
          <PrepField label="Do" value={doText} onChange={setDoText} />
          <button type="button" style={primaryButtonStyle} disabled={saving} onClick={save}>
            {saving ? 'Saving…' : 'Save call prep'}
          </button>
        </>
      ) : (
        <PrepRead label="Read" value={prep?.read_text} />
      )}
      {!editable && (
        <>
          <PrepRead label="Consider" value={prep?.consider_text} />
          <PrepRead label="Give input" value={prep?.give_input_text} />
          <PrepRead label="Do" value={prep?.do_text} />
        </>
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

function PrepRead({ label, value }: { label: string; value?: string }) {
  return (
    <div style={{ fontSize: 13, marginBottom: 6 }}>
      <span style={{ fontWeight: 600 }}>{label}. </span>
      <span style={{ color: '#8A8578' }}>{value || '—'}</span>
    </div>
  )
}
