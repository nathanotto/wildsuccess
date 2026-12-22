'use client'

import { useState } from 'react'
import { factorsForCoa } from '@/lib/vd/coverage'
import { coaPhrase } from '@/lib/vd/phrases'
import type { Coa, Factor, FactorType, Placement } from '@/lib/vd/types'
import { COLORS } from '@/lib/theme'
import { useVd } from './VdProvider'
import { cardStyle, inputStyle, pageStyle, primaryButtonStyle, quietButtonStyle, textButtonStyle } from './ui'

const BANDS: { type: FactorType; label: string; placeholder: string; color: string }[] = [
  { type: 'wild_success', label: 'Wild Successes', placeholder: 'Add a wild success…', color: COLORS.primary },
  { type: 'driver', label: 'Drivers', placeholder: 'Add a driver…', color: COLORS.green },
  { type: 'constraint', label: 'Constraints', placeholder: 'Add a constraint…', color: COLORS.red },
  { type: 'fact', label: 'Facts', placeholder: 'Add a fact…', color: COLORS.blue },
  { type: 'assumption', label: 'Assumptions', placeholder: 'Add an assumption…', color: '#9B7EC8' },
]

export default function MissionScreen() {
  const { state, loading, act } = useVd()
  const [expanded, setExpanded] = useState(false)
  const [seed, setSeed] = useState<{ factorId: string; placement: Placement } | null>(null)

  if (loading || !state) return <main style={pageStyle}><p style={quiet}>Loading…</p></main>

  const folded = state.goal.baseline_set && !expanded
  const uncovered = new Set(state.coverage.uncovered.map(factor => factor.id))

  return (
    <main style={pageStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', marginTop: 16 }}>
        <MissionTitle />
        <button type="button" style={{ ...(state.goal.baseline_set ? primaryButtonStyle : quietButtonStyle), whiteSpace: 'nowrap' }} onClick={() => act({ action: 'update_goal', version: state.goal.version, baseline_set: !state.goal.baseline_set })}>
          {state.goal.baseline_set ? 'Baseline set' : 'Mark baseline set'}
        </button>
      </div>
      <p style={{ ...quiet, margin: '8px 0 14px' }}>
        {state.coverage.accounted} of {state.coverage.total} factors accounted for
        {state.coverage.uncovered.length > 0 ? ` · ${state.coverage.uncovered.length} uncovered` : ''}
      </p>

      {folded ? (
        <button type="button" onClick={() => setExpanded(true)} style={{ ...cardStyle, width: '100%', textAlign: 'left', cursor: 'pointer', marginBottom: 16, fontFamily: 'inherit' }}>
          {BANDS.map(band => `${band.label} ${state.factors.filter(factor => factor.factor_type === band.type && factor.status === 'active').length}`).join(' · ')}
        </button>
      ) : (
        <>
          <FactorBand band={BANDS[0]} uncovered={uncovered} onAddCoa={id => setSeed({ factorId: id, placement: 'now' })} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginTop: 10 }}>
            {BANDS.slice(1).map(band => (
              <FactorBand key={band.type} band={band} uncovered={uncovered} onAddCoa={id => setSeed({ factorId: id, placement: 'now' })} />
            ))}
          </div>
          {state.goal.baseline_set && <button type="button" style={{ ...textButtonStyle, marginTop: 8 }} onClick={() => setExpanded(false)}>Fold factors</button>}
        </>
      )}

      <h2 style={heading}>Courses of action</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
        {(['now', 'next', 'later'] as Placement[]).map(placement => (
          <CoaColumn key={placement} placement={placement} seed={seed?.placement === placement ? seed.factorId : null} onSeeded={() => setSeed(null)} />
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16, marginTop: 22 }}>
        <Decisions />
        <ResourceNeeds />
      </div>
    </main>
  )
}

const quiet = { fontSize: 13, color: COLORS.muted, margin: 0 }
const heading = { fontSize: 14, fontWeight: 700, margin: '22px 0 8px' }

function MissionTitle() {
  const { state, act } = useVd()
  const [editing, setEditing] = useState<'name' | 'desc' | null>(null)
  const [draft, setDraft] = useState('')
  if (!state) return null

  async function save() {
    if (!state) return
    const body = editing === 'name'
      ? { action: 'update_goal', version: state.goal.version, mission_name: draft }
      : { action: 'update_goal', version: state.goal.version, mission_description: draft }
    await act(body)
    setEditing(null)
  }

  return (
    <div style={{ flex: 1 }}>
      {editing === 'name' ? (
        <input value={draft} onChange={e => setDraft(e.target.value)} onBlur={save} onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(null) }} autoFocus aria-label="Mission name" style={{ ...inputStyle, fontSize: 18, fontWeight: 700 }} />
      ) : (
        <h1 onClick={() => { setDraft(state.goal.mission_name); setEditing('name') }} style={{ fontSize: 20, fontWeight: 700, margin: 0, cursor: 'text' }}>{state.goal.mission_name || 'Vote Daily'}</h1>
      )}
      {editing === 'desc' ? (
        <input value={draft} onChange={e => setDraft(e.target.value)} onBlur={save} onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(null) }} autoFocus aria-label="Mission description" style={{ ...inputStyle, marginTop: 6 }} />
      ) : (
        <p onClick={() => { setDraft(state.goal.mission_description); setEditing('desc') }} style={{ ...quiet, marginTop: 4, cursor: 'text' }}>{state.goal.mission_description || 'Add a description…'}</p>
      )}
    </div>
  )
}

function FactorBand({ band, uncovered, onAddCoa }: { band: typeof BANDS[number]; uncovered: Set<string>; onAddCoa: (id: string) => void }) {
  const { state, act } = useVd()
  const [draft, setDraft] = useState('')
  if (!state) return null
  const factors = state.factors.filter(factor => factor.factor_type === band.type)

  async function add() {
    const title = draft.trim()
    if (!title) return
    const result = await act({ action: 'upsert_factor', factor_type: band.type, title })
    if (result.ok) setDraft('')
  }

  return (
    <section style={{ ...cardStyle, borderTop: `3px solid ${band.color}` }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: band.color, marginBottom: 8 }}>{band.label}</div>
      {factors.map(factor => (
        <FactorRow key={factor.id} factor={factor} uncovered={uncovered.has(factor.id)} onAddCoa={() => onAddCoa(factor.id)} />
      ))}
      <input
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') add() }}
        placeholder={band.placeholder}
        aria-label={band.placeholder}
        style={{ ...inputStyle, marginTop: 8 }}
      />
    </section>
  )
}

function FactorRow({ factor, uncovered, onAddCoa }: { factor: Factor; uncovered: boolean; onAddCoa: () => void }) {
  const { state, act } = useVd()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(factor.title)
  const [confirm, setConfirm] = useState(false)
  const author = state?.members.find(member => member.user_id === factor.created_by)?.display_name

  async function save() {
    const title = draft.trim()
    if (!title || title === factor.title) { setEditing(false); setDraft(factor.title); return }
    const result = await act({
      action: 'upsert_factor', id: factor.id, version: factor.version, factor_type: factor.factor_type,
      title, detail: factor.detail, status: factor.status, assumption_state: factor.assumption_state,
    })
    if (result.ok) setEditing(false)
  }

  return (
    <div style={{ padding: '6px 0', borderTop: '1px solid #F0EDE6' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {editing ? (
          <input value={draft} onChange={e => setDraft(e.target.value)} onBlur={save} onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { setDraft(factor.title); setEditing(false) } }} autoFocus aria-label="Factor" style={{ ...inputStyle, flex: 1 }} />
        ) : (
          <button type="button" onClick={() => { setDraft(factor.title); setEditing(true) }} style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', fontSize: 13, color: COLORS.text, cursor: 'text', fontFamily: 'inherit', flex: 1 }}>{factor.title}</button>
        )}
        {confirm ? (
          <span style={{ display: 'inline-flex', gap: 4 }}>
            <button type="button" style={{ ...textButtonStyle, color: COLORS.red, fontSize: 12 }} onClick={() => act({ action: 'delete_factor', factor_id: factor.id, version: factor.version })}>yes</button>
            <button type="button" style={{ ...textButtonStyle, color: COLORS.muted, fontSize: 12 }} onClick={() => setConfirm(false)}>no</button>
          </span>
        ) : (
          <button type="button" style={{ ...textButtonStyle, color: COLORS.muted, fontSize: 12 }} onClick={() => setConfirm(true)}>del</button>
        )}
      </div>
      <div style={{ fontSize: 11, color: COLORS.muted, marginTop: 2 }}>
        {author}{factor.assumption_state ? ` · ${factor.assumption_state}` : ''}{uncovered && factor.status === 'active' ? ' · uncovered' : ''}
      </div>
      {uncovered && factor.status === 'active' && (
        <button type="button" style={{ ...textButtonStyle, fontSize: 12, marginTop: 2 }} onClick={onAddCoa}>Add course of action</button>
      )}
    </div>
  )
}

function CoaColumn({ placement, seed, onSeeded }: { placement: Placement; seed: string | null; onSeeded: () => void }) {
  const { state, act } = useVd()
  const [doText, setDoText] = useState('')
  const [outcome, setOutcome] = useState('')
  const label = placement === 'now' ? 'Now' : placement === 'next' ? 'Next' : 'Later'
  const color = placement === 'now' ? COLORS.green : placement === 'next' ? COLORS.blue : '#9B7EC8'
  if (!state) return null
  const items = state.coas.filter(coa => coa.placement === placement && coa.status === 'active')

  async function add() {
    if (!doText.trim() || !outcome.trim()) return
    const result = await act({
      action: 'upsert_action', do_text: doText.trim(), in_order_to: outcome.trim(), placement,
      factor_ids: seed ? [seed] : [],
    })
    if (result.ok) {
      setDoText('')
      setOutcome('')
      onSeeded()
    }
  }

  return (
    <section style={{ background: '#F8F7F4', borderRadius: 12, padding: 10 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color, marginBottom: 8 }}>{label}</div>
      {items.map(coa => <CoaCard key={coa.id} coa={coa} />)}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
        <input value={doText} onChange={e => setDoText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add() }} placeholder="Do what?" aria-label={`Do, ${label}`} style={inputStyle} />
        <input value={outcome} onChange={e => setOutcome(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add() }} placeholder="In order to…" aria-label={`In order to, ${label}`} style={inputStyle} />
        {seed && <div style={{ fontSize: 11, color: COLORS.muted }}>Linked to {state.factors.find(factor => factor.id === seed)?.title}</div>}
      </div>
    </section>
  )
}

function CoaCard({ coa }: { coa: Coa }) {
  const { state, act } = useVd()
  const [linking, setLinking] = useState(false)
  const [step, setStep] = useState('')
  const [needs, setNeeds] = useState(coa.resource_needs)
  if (!state) return null
  const linked = new Set(factorsForCoa(state, coa.id).map(factor => factor.id))

  async function move(placement: Placement) {
    await act({
      action: 'upsert_action', id: coa.id, version: coa.version, do_text: coa.do_text, in_order_to: coa.in_order_to,
      placement, factor_ids: [...linked], resource_needs: coa.resource_needs,
    })
  }

  async function toggle(factorId: string) {
    const next = new Set(linked)
    if (next.has(factorId)) next.delete(factorId)
    else next.add(factorId)
    await act({
      action: 'upsert_action', id: coa.id, version: coa.version, do_text: coa.do_text, in_order_to: coa.in_order_to,
      placement: coa.placement, factor_ids: [...next], resource_needs: coa.resource_needs,
    })
  }

  async function addStep() {
    const title = step.trim()
    if (!title) return
    const result = await act({ action: 'create_steps', coa_id: coa.id, steps: [title] })
    if (result.ok) setStep('')
  }

  async function saveNeeds() {
    if (needs === coa.resource_needs) return
    await act({
      action: 'upsert_action', id: coa.id, version: coa.version, do_text: coa.do_text, in_order_to: coa.in_order_to,
      placement: coa.placement, factor_ids: [...linked], resource_needs: needs,
    })
  }

  return (
    <article style={{ ...cardStyle, marginBottom: 8 }}>
      <div style={{ fontSize: 13, fontWeight: 600 }}>{coaPhrase(coa)}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
        {state.factors.filter(factor => factor.status === 'active').map(factor => {
          const on = linked.has(factor.id)
          if (!linking && !on) return null
          return (
            <button key={factor.id} type="button" onClick={() => toggle(factor.id)} style={{
              border: `1px solid ${on ? COLORS.primary : '#E8E4DC'}`, background: on ? '#FDF6F3' : '#fff',
              color: on ? COLORS.primary : COLORS.muted, borderRadius: 999, fontSize: 11, padding: '2px 7px', cursor: 'pointer', fontFamily: 'inherit',
            }}>{factor.title}</button>
          )
        })}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
        <button type="button" style={{ ...textButtonStyle, fontSize: 12 }} onClick={() => setLinking(value => !value)}>{linking ? 'Done linking' : 'Link factors'}</button>
        {coa.placement !== 'now' && <button type="button" style={{ ...textButtonStyle, fontSize: 12 }} onClick={() => move('now')}>Now</button>}
        {coa.placement !== 'next' && <button type="button" style={{ ...textButtonStyle, fontSize: 12 }} onClick={() => move('next')}>Next</button>}
        {coa.placement !== 'later' && <button type="button" style={{ ...textButtonStyle, fontSize: 12 }} onClick={() => move('later')}>Later</button>}
      </div>
      {coa.placement === 'now' && (
        <input value={step} onChange={e => setStep(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addStep() }} placeholder="Add a step…" aria-label="Add a step" style={{ ...inputStyle, marginTop: 8 }} />
      )}
      <input value={needs} onChange={e => setNeeds(e.target.value)} onBlur={saveNeeds} onKeyDown={e => { if (e.key === 'Enter') saveNeeds() }} placeholder="Resource needs…" aria-label="Resource needs" style={{ ...inputStyle, marginTop: 6 }} />
    </article>
  )
}

function Decisions() {
  const { state, act } = useVd()
  const [draft, setDraft] = useState('')
  if (!state) return null
  async function add() {
    const body = draft.trim()
    if (!body) return
    const result = await act({ action: 'log_decision', body, status: 'open' })
    if (result.ok) setDraft('')
  }
  return (
    <section>
      <h2 style={heading}>Decisions</h2>
      {state.decisions.filter(decision => decision.status === 'open').map(decision => (
        <div key={decision.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', borderTop: '1px solid #F0EDE6', fontSize: 13 }}>
          <span>{decision.body}</span>
          <button type="button" style={{ ...textButtonStyle, fontSize: 12 }} onClick={() => act({ action: 'log_decision', id: decision.id, version: decision.version, status: 'made', body: decision.body })}>Made</button>
        </div>
      ))}
      <input value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add() }} placeholder="Add a decision…" aria-label="Add a decision" style={{ ...inputStyle, marginTop: 8 }} />
    </section>
  )
}

function ResourceNeeds() {
  const { state } = useVd()
  if (!state) return null
  const rows = state.coas.filter(coa => coa.status === 'active' && coa.resource_needs)
  return (
    <section>
      <h2 style={heading}>Resource needs</h2>
      {rows.length === 0 && <p style={quiet}>None yet.</p>}
      {rows.map(coa => (
        <div key={coa.id} style={{ fontSize: 13, padding: '6px 0', borderTop: '1px solid #F0EDE6' }}>
          <div style={{ fontWeight: 600 }}>{coaPhrase(coa)}</div>
          <div style={{ color: COLORS.muted }}>{coa.resource_needs}</div>
        </div>
      ))}
    </section>
  )
}
