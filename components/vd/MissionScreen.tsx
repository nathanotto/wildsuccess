'use client'

import { useState } from 'react'
import { factorsForCoa } from '@/lib/vd/coverage'
import { FACTOR_LABEL, coaPhrase } from '@/lib/vd/phrases'
import type { Factor, FactorType, Placement } from '@/lib/vd/types'
import { COLORS } from '@/lib/theme'
import { useVd } from './VdProvider'
import { Modal, Pill, cardStyle, h1Style, inputStyle, ledeStyle, pageStyle, primaryButtonStyle, quietButtonStyle, textButtonStyle } from './ui'

const KIND_COLOR: Record<FactorType, string> = {
  wild_success: COLORS.primary,
  driver: COLORS.green,
  constraint: COLORS.red,
  fact: COLORS.blue,
  assumption: '#9B7EC8',
}

export default function MissionScreen() {
  const { state, loading, act, setNotice } = useVd()
  const [expanded, setExpanded] = useState(false)
  const [factorOpen, setFactorOpen] = useState(false)
  const [coaSeed, setCoaSeed] = useState<string | null>(null)
  const [missionOpen, setMissionOpen] = useState(false)
  const [stepsFor, setStepsFor] = useState<string | null>(null)

  if (loading || !state) return <main style={pageStyle}><p style={ledeStyle}>Loading the board.</p></main>

  const folded = state.goal.baseline_set && !expanded
  const uncovered = new Set(state.coverage.uncovered.map(factor => factor.id))

  return (
    <main style={pageStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
        <div>
          <h1 style={h1Style}>{state.goal.mission_name || 'Vote Daily'}</h1>
          <p style={ledeStyle}>{state.goal.mission_description || 'Planning for this mission.'}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 18, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <button type="button" style={{ ...quietButtonStyle, whiteSpace: 'nowrap' }} onClick={() => setMissionOpen(true)}>Edit</button>
          <button type="button" style={{ ...(state.goal.baseline_set ? primaryButtonStyle : quietButtonStyle), whiteSpace: 'nowrap' }} onClick={async () => {
            const result = await act({ action: 'update_goal', version: state.goal.version, baseline_set: !state.goal.baseline_set })
            if (result.ok) setNotice(state.goal.baseline_set ? 'Baseline cleared.' : 'Baseline set. Factors stay folded until something changes.')
          }}>
            {state.goal.baseline_set ? 'Baseline set' : 'Mark baseline set'}
          </button>
        </div>
      </div>

      <p style={ledeStyle}>
        {state.coverage.total === 0
          ? 'No active factors yet.'
          : state.coverage.uncovered.length === 0
            ? `All ${state.coverage.total} active factors have a course of action.`
            : `${state.coverage.accounted} of ${state.coverage.total} factors accounted for. ${state.coverage.uncovered.length} uncovered.`}
      </p>

      {folded ? (
        <button type="button" onClick={() => setExpanded(true)} style={{ ...cardStyle, width: '100%', textAlign: 'left', cursor: 'pointer', marginBottom: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700 }}>Factors are folded</div>
          <div style={{ fontSize: 13, color: COLORS.muted, marginTop: 4 }}>
            {(['wild_success', 'driver', 'constraint', 'fact', 'assumption'] as FactorType[]).map(type => (
              `${FACTOR_LABEL[type]} ${state.factors.filter(factor => factor.factor_type === type && factor.status === 'active').length}`
            )).join(' · ')}
          </div>
          <div style={{ ...textButtonStyle, marginTop: 8 }}>Show factors</div>
        </button>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <h2 style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>Factors</h2>
            <button type="button" style={primaryButtonStyle} onClick={() => setFactorOpen(true)}>Add factor</button>
          </div>
          <FactorBand type="wild_success" uncovered={uncovered} onAddCoa={setCoaSeed} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10, marginTop: 10 }}>
            {(['driver', 'constraint', 'fact', 'assumption'] as FactorType[]).map(type => (
              <FactorBand key={type} type={type} uncovered={uncovered} onAddCoa={setCoaSeed} />
            ))}
          </div>
          {state.goal.baseline_set && (
            <button type="button" style={{ ...textButtonStyle, marginTop: 8 }} onClick={() => setExpanded(false)}>Fold factors</button>
          )}
        </>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '22px 0 8px' }}>
        <h2 style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>Courses of action</h2>
        <button type="button" style={quietButtonStyle} onClick={() => setCoaSeed('')}>Add course of action</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
        {(['now', 'next', 'later'] as Placement[]).map(placement => (
          <CoaColumn key={placement} placement={placement} onSteps={setStepsFor} />
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12, marginTop: 22 }}>
        <section>
          <h2 style={{ fontSize: 14, fontWeight: 700, margin: '0 0 8px' }}>Decisions for the next call</h2>
          {state.decisions.filter(decision => decision.status === 'open').length === 0 && <p style={ledeStyle}>None yet.</p>}
          {state.decisions.filter(decision => decision.status === 'open').map(decision => (
            <article key={decision.id} style={{ ...cardStyle, marginBottom: 8, fontSize: 14 }}>{decision.body}</article>
          ))}
          <AddDecision />
        </section>
        <section>
          <h2 style={{ fontSize: 14, fontWeight: 700, margin: '0 0 8px' }}>Resource needs</h2>
          {state.coas.filter(coa => coa.status === 'active' && coa.resource_needs).length === 0 && <p style={ledeStyle}>None noted.</p>}
          {state.coas.filter(coa => coa.status === 'active' && coa.resource_needs).map(coa => (
            <article key={coa.id} style={{ ...cardStyle, marginBottom: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{coaPhrase(coa)}</div>
              <div style={{ fontSize: 13, color: COLORS.muted, marginTop: 4 }}>{coa.resource_needs}</div>
            </article>
          ))}
        </section>
      </div>

      {factorOpen && <FactorModal onClose={() => setFactorOpen(false)} />}
      {coaSeed !== null && <CoaModal seedFactorId={coaSeed || null} onClose={() => setCoaSeed(null)} />}
      {missionOpen && <MissionModal onClose={() => setMissionOpen(false)} />}
      {stepsFor && <StepsModal coaId={stepsFor} onClose={() => setStepsFor(null)} />}
    </main>
  )
}

function FactorBand({ type, uncovered, onAddCoa }: { type: FactorType; uncovered: Set<string>; onAddCoa: (id: string) => void }) {
  const { state } = useVd()
  if (!state) return null
  const factors = state.factors.filter(factor => factor.factor_type === type)
  return (
    <section style={{ ...cardStyle, borderTop: `3px solid ${KIND_COLOR[type]}` }}>
      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>{FACTOR_LABEL[type]}</div>
      {factors.length === 0 && <p style={{ ...ledeStyle, margin: 0 }}>None yet.</p>}
      {factors.map(factor => (
        <FactorCard key={factor.id} factor={factor} uncovered={uncovered.has(factor.id)} onAddCoa={() => onAddCoa(factor.id)} />
      ))}
    </section>
  )
}

function FactorCard({ factor, uncovered, onAddCoa }: { factor: Factor; uncovered: boolean; onAddCoa: () => void }) {
  const { state } = useVd()
  const author = state?.members.find(member => member.user_id === factor.created_by)?.display_name
  return (
    <article style={{ padding: '8px 0', borderTop: '1px solid #F0EDE6' }}>
      <div style={{ fontSize: 14 }}>{factor.title}</div>
      <div style={{ marginTop: 2 }}>
        {factor.assumption_state && <Pill color="#9B7EC8">{factor.assumption_state}</Pill>}
        {factor.status === 'resolved' && <Pill>Resolved</Pill>}
        {uncovered && factor.status === 'active' && <Pill color={COLORS.primary}>Uncovered</Pill>}
        {author && <span style={{ fontSize: 11, color: COLORS.muted }}>{author}</span>}
      </div>
      {uncovered && factor.status === 'active' && (
        <button type="button" style={{ ...textButtonStyle, marginTop: 6 }} onClick={onAddCoa}>Add course of action</button>
      )}
    </article>
  )
}

function CoaColumn({ placement, onSteps }: { placement: Placement; onSteps: (id: string) => void }) {
  const { state, act, setNotice } = useVd()
  if (!state) return null
  const label = placement === 'now' ? 'Now' : placement === 'next' ? 'Next' : 'Later'
  const color = placement === 'now' ? COLORS.green : placement === 'next' ? COLORS.blue : '#9B7EC8'
  const items = state.coas.filter(coa => coa.placement === placement && coa.status === 'active')
  return (
    <section style={{ background: '#F8F7F4', borderRadius: 12, padding: 10, minHeight: 120 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color, marginBottom: 8 }}>{label}</div>
      {items.length === 0 && <p style={{ ...ledeStyle, margin: 0 }}>None.</p>}
      {items.map(coa => {
        const factors = factorsForCoa(state, coa.id)
        return (
          <article key={coa.id} style={{ ...cardStyle, marginBottom: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{coaPhrase(coa)}</div>
            <div style={{ marginTop: 4 }}>
              {factors.map(factor => <Pill key={factor.id}>{factor.title}</Pill>)}
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              {placement === 'now' && <button type="button" style={textButtonStyle} onClick={() => onSteps(coa.id)}>Break into steps</button>}
              {placement !== 'now' && (
                <button type="button" style={textButtonStyle} onClick={async () => {
                  const result = await act({
                    action: 'upsert_action', id: coa.id, version: coa.version,
                    do_text: coa.do_text, in_order_to: coa.in_order_to, placement: 'now',
                    factor_ids: factors.map(factor => factor.id), resource_needs: coa.resource_needs,
                  })
                  if (result.ok) setNotice('Moved to Now.')
                }}>Move to now</button>
              )}
            </div>
          </article>
        )
      })}
    </section>
  )
}

function FactorModal({ onClose }: { onClose: () => void }) {
  const { act, setNotice } = useVd()
  const [type, setType] = useState<FactorType>('assumption')
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  return (
    <Modal title="Add factor" onClose={onClose}>
      <select value={type} onChange={e => setType(e.target.value as FactorType)} aria-label="Factor type" style={{ ...inputStyle, marginBottom: 8 }}>
        {(Object.keys(FACTOR_LABEL) as FactorType[]).map(item => <option key={item} value={item}>{FACTOR_LABEL[item]}</option>)}
      </select>
      <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title" aria-label="Title" style={{ ...inputStyle, marginBottom: 8 }} />
      <textarea value={detail} onChange={e => setDetail(e.target.value)} placeholder="Optional detail" aria-label="Detail" rows={3} style={{ ...inputStyle, marginBottom: 12, resize: 'vertical' }} />
      <button type="button" style={primaryButtonStyle} disabled={!title.trim()} onClick={async () => {
        const result = await act({ action: 'upsert_factor', factor_type: type, title, detail })
        if (result.ok) {
          setNotice(`Added “${title.trim()}”.`)
          onClose()
        }
      }}>Add factor</button>
    </Modal>
  )
}

function CoaModal({ seedFactorId, onClose }: { seedFactorId: string | null; onClose: () => void }) {
  const { state, act, setNotice } = useVd()
  const [doText, setDoText] = useState('')
  const [inOrderTo, setInOrderTo] = useState('')
  const [placement, setPlacement] = useState<Placement>('now')
  const [needs, setNeeds] = useState('')
  const [selected, setSelected] = useState<string[]>(seedFactorId ? [seedFactorId] : [])
  if (!state) return null
  return (
    <Modal title="Add course of action" onClose={onClose}>
      <p style={ledeStyle}>Do X in order to Y.</p>
      <input value={doText} onChange={e => setDoText(e.target.value)} placeholder="Do" aria-label="Do" style={{ ...inputStyle, marginBottom: 8 }} />
      <input value={inOrderTo} onChange={e => setInOrderTo(e.target.value)} placeholder="In order to" aria-label="In order to" style={{ ...inputStyle, marginBottom: 8 }} />
      <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
        {(['now', 'next', 'later'] as Placement[]).map(item => (
          <button key={item} type="button" onClick={() => setPlacement(item)} style={{ ...quietButtonStyle, borderColor: placement === item ? COLORS.primary : '#E8E4DC', color: placement === item ? COLORS.primary : COLORS.text }}>
            {item === 'now' ? 'Now' : item === 'next' ? 'Next' : 'Later'}
          </button>
        ))}
      </div>
      {state.factors.filter(factor => factor.status === 'active').map(factor => (
        <label key={factor.id} style={{ display: 'flex', gap: 8, fontSize: 13, marginBottom: 4 }}>
          <input type="checkbox" checked={selected.includes(factor.id)} onChange={() => setSelected(current => current.includes(factor.id) ? current.filter(id => id !== factor.id) : [...current, factor.id])} />
          {factor.title}
        </label>
      ))}
      <input value={needs} onChange={e => setNeeds(e.target.value)} placeholder="Resource needs" aria-label="Resource needs" style={{ ...inputStyle, margin: '8px 0 12px' }} />
      <button type="button" style={primaryButtonStyle} disabled={!doText.trim() || !inOrderTo.trim()} onClick={async () => {
        const result = await act({ action: 'upsert_action', do_text: doText, in_order_to: inOrderTo, placement, factor_ids: selected, resource_needs: needs })
        if (result.ok) {
          setNotice('Course of action added.')
          onClose()
        }
      }}>Add course of action</button>
    </Modal>
  )
}

function MissionModal({ onClose }: { onClose: () => void }) {
  const { state, act, setNotice } = useVd()
  const [name, setName] = useState(state?.goal.mission_name ?? '')
  const [description, setDescription] = useState(state?.goal.mission_description ?? '')
  if (!state) return null
  return (
    <Modal title="Mission" onClose={onClose}>
      <input value={name} onChange={e => setName(e.target.value)} aria-label="Mission name" style={{ ...inputStyle, marginBottom: 8 }} />
      <textarea value={description} onChange={e => setDescription(e.target.value)} aria-label="Description" rows={3} style={{ ...inputStyle, marginBottom: 12, resize: 'vertical' }} />
      <button type="button" style={primaryButtonStyle} onClick={async () => {
        const result = await act({ action: 'update_goal', version: state.goal.version, mission_name: name, mission_description: description })
        if (result.ok) {
          setNotice('Mission overview saved.')
          onClose()
        }
      }}>Save</button>
    </Modal>
  )
}

function StepsModal({ coaId, onClose }: { coaId: string; onClose: () => void }) {
  const { act, setNotice } = useVd()
  const [lines, setLines] = useState('')
  return (
    <Modal title="Break into steps" onClose={onClose}>
      <p style={ledeStyle}>One step per line. They open on Action, linked to this course of action and its factors.</p>
      <textarea value={lines} onChange={e => setLines(e.target.value)} rows={5} aria-label="Steps" style={{ ...inputStyle, marginBottom: 12, resize: 'vertical' }} />
      <button type="button" style={primaryButtonStyle} onClick={async () => {
        const steps = lines.split('\n').map(line => line.trim()).filter(Boolean)
        const result = await act({ action: 'create_steps', coa_id: coaId, steps })
        if (result.ok) {
          setNotice('Steps are open to claim on Action.')
          onClose()
        }
      }}>Add to open</button>
    </Modal>
  )
}

function AddDecision() {
  const { act, setNotice } = useVd()
  const [open, setOpen] = useState(false)
  const [body, setBody] = useState('')
  return (
    <>
      <button type="button" style={quietButtonStyle} onClick={() => setOpen(true)}>Add decision</button>
      {open && (
        <Modal title="Decision for the next call" onClose={() => setOpen(false)}>
          <input value={body} onChange={e => setBody(e.target.value)} aria-label="Decision" style={{ ...inputStyle, marginBottom: 12 }} />
          <button type="button" style={primaryButtonStyle} disabled={!body.trim()} onClick={async () => {
            const result = await act({ action: 'log_decision', body, status: 'open' })
            if (result.ok) {
              setNotice('Decision added for the next call.')
              setOpen(false)
              setBody('')
            }
          }}>Add</button>
        </Modal>
      )}
    </>
  )
}
