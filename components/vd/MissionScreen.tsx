'use client'

import { useState } from 'react'
import { factorsForCoa } from '@/lib/vd/coverage'
import { FACTOR_LABEL, FACTOR_ORDER, coaPhrase } from '@/lib/vd/phrases'
import type { Factor, FactorType, Placement } from '@/lib/vd/types'
import { useVd } from './VdProvider'
import { cardStyle, h1Style, inputStyle, ledeStyle, pageStyle, primaryButtonStyle, quietButtonStyle, sectionStyle, sectionTitleStyle, textButtonStyle } from './ui'

export default function MissionScreen() {
  const { state, loading, act, setNotice } = useVd()
  const [draftFactor, setDraftFactor] = useState<string | null>(null)
  const [missionOpen, setMissionOpen] = useState(false)

  if (loading || !state) {
    return <main style={pageStyle}><p style={ledeStyle}>Loading the board.</p></main>
  }

  const { goal, coverage } = state
  const uncoveredIds = new Set(coverage.uncovered.map(factor => factor.id))

  async function toggleBaseline() {
    const result = await act({ action: 'update_goal', version: goal.version, baseline_set: !goal.baseline_set })
    if (result.ok) {
      setNotice(goal.baseline_set
        ? 'Baseline cleared. Factors are open for editing.'
        : 'Baseline set. Factors stay folded until something changes.')
    }
  }

  return (
    <main style={pageStyle}>
      <h1 style={h1Style}>Mission</h1>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{goal.mission_name || 'Vote Daily'}</div>
          <p style={{ ...ledeStyle, marginTop: 4 }}>{goal.mission_description || 'Add a short description.'}</p>
        </div>
        <button type="button" style={textButtonStyle} onClick={() => setMissionOpen(value => !value)}>
          {missionOpen ? 'Close' : 'Edit'}
        </button>
      </div>
      {missionOpen && (
        <MissionEditor />
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', marginBottom: 8 }}>
        <p style={{ ...ledeStyle, margin: 0 }}>
          {coverage.total === 0
            ? 'No active factors yet.'
            : coverage.uncovered.length === 0
              ? `All ${coverage.total} active factors have a course of action.`
              : `${coverage.accounted} of ${coverage.total} factors accounted for. ${coverage.uncovered.length} uncovered.`}
        </p>
        <button type="button" style={quietButtonStyle} onClick={toggleBaseline}>
          {goal.baseline_set ? 'Baseline set' : 'Mark baseline set'}
        </button>
      </div>
      {goal.baseline_set && (
        <p style={{ ...ledeStyle, marginTop: 0 }}>Factors stay folded until something changes.</p>
      )}

      <AddFactor />

      {FACTOR_ORDER.map(type => (
        <FactorGroup
          key={`${type}-${goal.baseline_set}`}
          type={type}
          factors={state.factors.filter(factor => factor.factor_type === type)}
          baseline={goal.baseline_set}
          baselineAt={goal.baseline_set_at}
          uncoveredIds={uncoveredIds}
          onAddCoa={setDraftFactor}
        />
      ))}

      <CourseForm seedFactorId={draftFactor} onDone={() => setDraftFactor(null)} />

      {(['now', 'next', 'later'] as Placement[]).map(placement => (
        <CoaColumn key={placement} placement={placement} />
      ))}

      <section style={sectionStyle}>
        <h2 style={sectionTitleStyle}>Decisions for the next call</h2>
        {state.decisions.filter(decision => decision.status === 'open').length === 0 && (
          <p style={ledeStyle}>None yet.</p>
        )}
        {state.decisions.filter(decision => decision.status === 'open').map(decision => (
          <article key={decision.id} style={cardStyle}>
            <div style={{ fontSize: 14 }}>{decision.body}</div>
          </article>
        ))}
        <AddDecision />
      </section>
    </main>
  )
}

function MissionEditor() {
  const { state, act, setNotice } = useVd()
  const [name, setName] = useState(state?.goal.mission_name ?? '')
  const [description, setDescription] = useState(state?.goal.mission_description ?? '')
  const [saving, setSaving] = useState(false)
  if (!state) return null
  const goal = state.goal

  async function save() {
    setSaving(true)
    const result = await act({
      action: 'update_goal',
      version: goal.version,
      mission_name: name,
      mission_description: description,
    })
    setSaving(false)
    if (result.ok) setNotice('Mission overview saved.')
  }

  return (
    <div style={{ ...cardStyle, marginBottom: 16 }}>
      <label style={{ display: 'block', marginBottom: 8 }}>
        <span style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Name</span>
        <input value={name} onChange={e => setName(e.target.value)} style={inputStyle} />
      </label>
      <label style={{ display: 'block', marginBottom: 8 }}>
        <span style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Short description</span>
        <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
      </label>
      <button type="button" style={primaryButtonStyle} disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save'}</button>
    </div>
  )
}

function AddFactor() {
  const { act, setNotice } = useVd()
  const [type, setType] = useState<FactorType>('assumption')
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [saving, setSaving] = useState(false)

  async function add() {
    setSaving(true)
    const result = await act({ action: 'upsert_factor', factor_type: type, title, detail })
    setSaving(false)
    if (result.ok) {
      setTitle('')
      setDetail('')
      setNotice(`Added “${title.trim()}”. Link a course of action if nothing accounts for it yet.`)
    }
  }

  return (
    <section style={sectionStyle}>
      <h2 style={sectionTitleStyle}>Add a factor</h2>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <select value={type} onChange={e => setType(e.target.value as FactorType)} aria-label="Factor type" style={{ ...inputStyle, width: 220 }}>
          {FACTOR_ORDER.map(item => <option key={item} value={item}>{FACTOR_LABEL[item]}</option>)}
        </select>
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title" aria-label="Factor title" style={inputStyle} />
      </div>
      <textarea value={detail} onChange={e => setDetail(e.target.value)} placeholder="Optional detail" aria-label="Factor detail" rows={2} style={{ ...inputStyle, resize: 'vertical', marginBottom: 8 }} />
      <button type="button" style={primaryButtonStyle} disabled={saving || !title.trim()} onClick={add}>Add factor</button>
    </section>
  )
}

function FactorGroup({
  type, factors, baseline, baselineAt, uncoveredIds, onAddCoa,
}: {
  type: FactorType
  factors: Factor[]
  baseline: boolean
  baselineAt: string | null
  uncoveredIds: Set<string>
  onAddCoa: (id: string) => void
}) {
  const changed = factors.some(factor => baselineAt && factor.updated_at > baselineAt)
  const [open, setOpen] = useState(!baseline || changed)
  return (
    <section style={sectionStyle}>
        <button type="button" onClick={() => setOpen(value => !value)} style={{ ...sectionTitleStyle, background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
        {FACTOR_LABEL[type]} · {factors.length} · {open ? 'hide' : 'show'}
      </button>
      {open && factors.length === 0 && <p style={ledeStyle}>None yet.</p>}
      {open && factors.map(factor => (
        <FactorRow
          key={factor.id}
          factor={factor}
          uncovered={uncoveredIds.has(factor.id)}
          changed={!!baselineAt && factor.updated_at > baselineAt}
          onAddCoa={() => onAddCoa(factor.id)}
        />
      ))}
    </section>
  )
}

function FactorRow({ factor, uncovered, changed, onAddCoa }: { factor: Factor; uncovered: boolean; changed: boolean; onAddCoa: () => void }) {
  const { act, setNotice } = useVd()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(factor.title)
  const [detail, setDetail] = useState(factor.detail)
  const [saving, setSaving] = useState(false)
  const stateLabel = factor.assumption_state ? ` · ${factor.assumption_state}` : ''

  async function save() {
    setSaving(true)
    const result = await act({
      action: 'upsert_factor',
      id: factor.id,
      version: factor.version,
      factor_type: factor.factor_type,
      title,
      detail,
      status: factor.status,
      assumption_state: factor.assumption_state,
    })
    setSaving(false)
    if (result.ok) {
      setEditing(false)
      setNotice(`Updated “${title.trim()}”.`)
    }
  }

  return (
    <article style={cardStyle}>
      {editing ? (
        <>
          <input value={title} onChange={e => setTitle(e.target.value)} aria-label="Title" style={{ ...inputStyle, marginBottom: 8 }} />
          <textarea value={detail} onChange={e => setDetail(e.target.value)} aria-label="Detail" rows={2} style={{ ...inputStyle, resize: 'vertical', marginBottom: 8 }} />
          <button type="button" style={primaryButtonStyle} disabled={saving} onClick={save}>Save</button>
          <button type="button" style={{ ...textButtonStyle, marginLeft: 10 }} onClick={() => setEditing(false)}>Cancel</button>
        </>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ fontSize: 14 }}>{factor.title}</div>
            <div style={{ fontSize: 12, color: '#8A8578', whiteSpace: 'nowrap' }}>
              {factor.status}{stateLabel}{uncovered && factor.status === 'active' ? ' · uncovered' : ''}{changed ? ' · updated' : ''}
            </div>
          </div>
          {factor.detail && <div style={{ fontSize: 13, color: '#8A8578', marginTop: 4 }}>{factor.detail}</div>}
          <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
            <button type="button" style={textButtonStyle} onClick={() => setEditing(true)}>Edit</button>
            {uncovered && factor.status === 'active' && (
              <button type="button" style={textButtonStyle} onClick={onAddCoa}>Add course of action</button>
            )}
          </div>
        </>
      )}
    </article>
  )
}

function CourseForm({ seedFactorId, onDone }: { seedFactorId: string | null; onDone: () => void }) {
  const { state, act, setNotice } = useVd()
  const [doText, setDoText] = useState('')
  const [inOrderTo, setInOrderTo] = useState('')
  const [placement, setPlacement] = useState<Placement>('now')
  const [needs, setNeeds] = useState('')
  const [extra, setExtra] = useState<string[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const factors = state?.factors ?? []
  const selected = [
    ...(seedFactorId && !removed.includes(seedFactorId) ? [seedFactorId] : []),
    ...extra.filter(id => id !== seedFactorId),
  ]

  if (!state) return null

  function toggle(id: string) {
    const on = selected.includes(id)
    if (id === seedFactorId) {
      setRemoved(current => on ? [...current, id] : current.filter(item => item !== id))
      return
    }
    setExtra(current => on ? current.filter(item => item !== id) : [...current, id])
  }

  async function add() {
    setSaving(true)
    const result = await act({
      action: 'upsert_action',
      do_text: doText,
      in_order_to: inOrderTo,
      placement,
      factor_ids: selected,
      resource_needs: needs,
    })
    setSaving(false)
    if (result.ok) {
      setDoText('')
      setInOrderTo('')
      setNeeds('')
      setExtra([])
      setRemoved([])
      onDone()
      setNotice('Course of action added. It now accounts for the factors you linked.')
    }
  }

  return (
    <section style={sectionStyle}>
      <h2 style={sectionTitleStyle}>Add a course of action</h2>
      <p style={ledeStyle}>Do X in order to Y. It is linked to the factors it accounts for.</p>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 13 }}>Do</span>
        <input value={doText} onChange={e => setDoText(e.target.value)} aria-label="Do" style={{ ...inputStyle, flex: 1, minWidth: 160 }} />
        <span style={{ fontSize: 13 }}>in order to</span>
        <input value={inOrderTo} onChange={e => setInOrderTo(e.target.value)} aria-label="In order to" style={{ ...inputStyle, flex: 1, minWidth: 160 }} />
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        {(['now', 'next', 'later'] as Placement[]).map(item => (
          <button key={item} type="button" onClick={() => setPlacement(item)} style={{ ...quietButtonStyle, borderColor: placement === item ? '#B8552E' : '#E8E4DC', color: placement === item ? '#B8552E' : '#2D2A26' }}>
            {item[0].toUpperCase()}{item.slice(1)}
          </button>
        ))}
      </div>
      <div style={{ marginBottom: 8 }}>
        {factors.filter(factor => factor.status === 'active').map(factor => (
          <label key={factor.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, marginBottom: 4 }}>
            <input type="checkbox" checked={selected.includes(factor.id)} onChange={() => toggle(factor.id)} />
            <span>{factor.title}</span>
          </label>
        ))}
      </div>
      <input value={needs} onChange={e => setNeeds(e.target.value)} placeholder="Resource needs: time, money, people, tools" aria-label="Resource needs" style={{ ...inputStyle, marginBottom: 8 }} />
      <button type="button" style={primaryButtonStyle} disabled={saving || !doText.trim() || !inOrderTo.trim()} onClick={add}>
        {saving ? 'Adding…' : 'Add course of action'}
      </button>
    </section>
  )
}

function CoaColumn({ placement }: { placement: Placement }) {
  const { state, act, setNotice } = useVd()
  const [stepsFor, setStepsFor] = useState<string | null>(null)
  const [lines, setLines] = useState('')
  const [saving, setSaving] = useState(false)
  if (!state) return null
  const board = state
  const items = board.coas.filter(coa => coa.placement === placement && coa.status === 'active')
  const label = placement === 'now' ? 'Now' : placement === 'next' ? 'Next' : 'Later'

  async function addSteps(coaId: string) {
    const steps = lines.split('\n').map(line => line.trim()).filter(Boolean)
    setSaving(true)
    const result = await act({ action: 'create_steps', coa_id: coaId, steps })
    setSaving(false)
    if (result.ok) {
      setStepsFor(null)
      setLines('')
      setNotice('Steps are open to claim on Action. Each one keeps its course of action and factors.')
    }
  }

  async function moveToNow(coaId: string) {
    const coa = board.coas.find(item => item.id === coaId)
    if (!coa) return
    const result = await act({
      action: 'upsert_action',
      id: coa.id,
      version: coa.version,
      do_text: coa.do_text,
      in_order_to: coa.in_order_to,
      placement: 'now',
      factor_ids: factorsForCoa(board, coa.id).map(factor => factor.id),
      resource_needs: coa.resource_needs,
    })
    if (result.ok) setNotice('Moved to Now. Break it into steps when you are ready to claim them.')
  }

  return (
    <section style={sectionStyle}>
      <h2 style={sectionTitleStyle}>{label}</h2>
      {items.length === 0 && <p style={ledeStyle}>None.</p>}
      {items.map(coa => {
        const factors = factorsForCoa(board, coa.id)
        return (
          <article key={coa.id} style={cardStyle}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{coaPhrase(coa)}</div>
            <div style={{ fontSize: 12, color: '#8A8578', marginTop: 4 }}>
              {factors.length ? factors.map(factor => factor.title).join(' · ') : 'No factors linked'}
            </div>
            {coa.resource_needs && <div style={{ fontSize: 13, marginTop: 6 }}>Needs: {coa.resource_needs}</div>}
            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
              {placement === 'now' && (
                <button type="button" style={textButtonStyle} onClick={() => { setStepsFor(coa.id); setLines('') }}>Break into steps</button>
              )}
              {placement !== 'now' && (
                <button type="button" style={textButtonStyle} onClick={() => moveToNow(coa.id)}>Move to now</button>
              )}
            </div>
            {stepsFor === coa.id && (
              <div style={{ marginTop: 8 }}>
                <textarea value={lines} onChange={e => setLines(e.target.value)} rows={4} placeholder="One step per line" aria-label="Steps" style={{ ...inputStyle, resize: 'vertical', marginBottom: 8 }} />
                <button type="button" style={primaryButtonStyle} disabled={saving} onClick={() => addSteps(coa.id)}>Add to open</button>
              </div>
            )}
          </article>
        )
      })}
    </section>
  )
}

function AddDecision() {
  const { act, setNotice } = useVd()
  const [body, setBody] = useState('')
  const [saving, setSaving] = useState(false)

  async function add() {
    setSaving(true)
    const result = await act({ action: 'log_decision', body, status: 'open' })
    setSaving(false)
    if (result.ok) {
      setBody('')
      setNotice('Decision added for the next call.')
    }
  }

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <input value={body} onChange={e => setBody(e.target.value)} placeholder="A decision to make" aria-label="Decision" style={inputStyle} />
      <button type="button" style={primaryButtonStyle} disabled={saving || !body.trim()} onClick={add}>Add</button>
    </div>
  )
}
