import assert from 'node:assert/strict'
import { test } from 'node:test'
import { factorCoverage } from './coverage'
import { applyAction } from './engine'
import { renderBoardMarkdown } from './markdown'
import { agentLabel, personLabel } from './phrases'
import type { Actor, VdState } from './types'
import { previousWeek, weekStart } from './weeks'

const NOW = new Date('2026-12-21T15:00:00.000Z')
const PLAN = '2026-12-21'
const REVIEW = '2026-12-14'

const nathan: Actor = { userId: 'user-nathan', label: 'Nathan', viaAgent: false }
const kurtAgent: Actor = { userId: 'user-kurt', label: "Kurt's agent for Kurt", viaAgent: true }

let seq = 0

function blank(): VdState {
  return {
    goal: {
      id: 1,
      line1: 'Families have a real choice',
      line2: 'A school uses Vote Daily every day this spring',
      mission_name: 'Vote Daily',
      mission_description: 'Ship the weekly call.',
      baseline_set: false,
      baseline_set_at: null,
      next_milestone: '',
      version: 1,
      updated_at: NOW.toISOString(),
    },
    members: [
      { id: 'm1', user_id: 'user-nathan', email: 'nathan@nathanotto.com', display_name: 'Nathan', status: 'active', vd_only: false, created_at: NOW.toISOString() },
      { id: 'm2', user_id: 'user-kurt', email: 'kurt@example.com', display_name: 'Kurt', status: 'active', vd_only: true, created_at: NOW.toISOString() },
    ],
    factors: [],
    coas: [],
    links: [],
    commitments: [],
    call_prep: [],
    decisions: [],
    resources: [],
    log: [],
  }
}

function run(state: VdState, action: Record<string, unknown>, actor: Actor = nathan) {
  return applyAction({
    state,
    actor,
    action,
    now: NOW,
    newId: () => `id-${++seq}`,
    planWeek: PLAN,
    reviewWeek: REVIEW,
  })
}

function ok(result: ReturnType<typeof run>) {
  if (!result.ok) throw new Error(result.error)
  return result
}

test('weeks land on Monday in the board timezone', () => {
  assert.equal(weekStart(NOW), PLAN)
  assert.equal(previousWeek(PLAN), REVIEW)
  assert.equal(weekStart(new Date('2026-12-21T03:00:00.000Z')), REVIEW)
})

test('attribution labels name the person and, for an agent, who it acts for', () => {
  assert.equal(personLabel('Nathan'), 'Nathan')
  assert.equal(agentLabel('Kurt'), "Kurt's agent for Kurt")
})

test('a write that sends a person id is refused', () => {
  const result = run(blank(), {
    action: 'upsert_factor',
    factor_type: 'fact',
    title: 'The pilot starts in January',
    person_id: 'user-kurt',
  })
  assert.equal(result.ok, false)
  if (!result.ok) assert.equal(result.status, 400)
})

test('factors, courses of action, coverage, and version conflicts', () => {
  let state = blank()
  const factor = ok(run(state, {
    action: 'upsert_factor',
    factor_type: 'assumption',
    title: 'The principal will reply',
  }))
  state = factor.state
  const created = factor.response.factor as { id: string; version: number; assumption_state: string }
  assert.equal(created.version, 1)
  assert.equal(created.assumption_state, 'untested')

  const stale = run(state, {
    action: 'upsert_factor',
    id: created.id,
    version: 0,
    factor_type: 'assumption',
    title: 'The principal will reply this week',
  })
  assert.equal(stale.ok, false)
  if (!stale.ok) {
    assert.equal(stale.status, 409)
    assert.equal(stale.error, 'version_conflict')
    assert.equal((stale.item as { version: number }).version, 1)
  }

  const coa = ok(run(state, {
    action: 'upsert_action',
    do_text: 'send the one-page brief',
    in_order_to: 'get a yes or a no',
    placement: 'now',
    factor_ids: [created.id],
    resource_needs: 'An hour of Nathan',
  }))
  state = coa.state
  assert.equal(factorCoverage(state).accounted, 1)
  assert.equal(factorCoverage(state).uncovered.length, 0)

  const shelved = ok(run(state, {
    action: 'close_experiment',
    coa_id: (coa.response.coa as { id: string }).id,
    version: 1,
    why: 'The brief assumed a meeting we do not have.',
    learned: 'Ask for the meeting before writing more.',
  }, kurtAgent))
  state = shelved.state
  assert.equal(factorCoverage(state).uncovered.length, 1)
  assert.equal(state.log[0].actor_label, "Kurt's agent for Kurt")
  assert.equal(state.log[0].via_agent, true)
})

test('claim limit, completion, and the factors a commitment addressed', () => {
  let state = blank()
  const factor = ok(run(state, { action: 'upsert_factor', factor_type: 'constraint', title: 'Too busy on Mondays' }))
  state = factor.state
  const factorId = (factor.response.factor as { id: string }).id
  const coa = ok(run(state, {
    action: 'upsert_action',
    do_text: 'block Monday morning',
    in_order_to: 'protect the build',
    placement: 'now',
    factor_ids: [factorId],
  }))
  state = coa.state
  const coaId = (coa.response.coa as { id: string }).id
  const steps = ok(run(state, { action: 'create_steps', coa_id: coaId, steps: ['Block 8–10', 'Decline the extra call', 'Leave a note', 'One more'] }))
  state = steps.state
  const open = steps.response.commitments as { id: string; version: number; status: string }[]
  assert.equal(open.length, 4)
  assert.equal(open[0].status, 'open')

  for (let i = 0; i < 3; i++) {
    const claimed = ok(run(state, { action: 'commit_action', commitment_id: open[i].id, version: 1 }))
    state = claimed.state
    assert.equal(claimed.response.claimed_count, i + 1)
  }
  const fourth = run(state, { action: 'commit_action', commitment_id: open[3].id, version: 1 })
  assert.equal(fourth.ok, false)
  if (!fourth.ok) assert.match(fourth.error, /3 commitments/)

  const claimedId = (state.commitments.find(item => item.title === 'Block 8–10')!).id
  const other = run(state, { action: 'complete_action', commitment_id: claimedId, version: 2, done: true }, kurtAgent)
  assert.equal(other.ok, false)
  if (!other.ok) assert.equal(other.status, 403)

  const done = ok(run(state, { action: 'complete_action', commitment_id: claimedId, version: 2, done: true, note: 'Calendar is blocked.' }))
  const factors = done.response.factors as { title: string }[]
  assert.equal(factors[0].title, 'Too busy on Mondays')
  assert.equal((done.response.commitment as { status: string; note: string }).status, 'done')
})

test('confirm an assumption and turn it into a fact', () => {
  let state = blank()
  const created = ok(run(state, { action: 'upsert_factor', factor_type: 'assumption', title: 'Parents will open the email' }))
  state = created.state
  const id = (created.response.factor as { id: string }).id
  const confirmed = ok(run(state, { action: 'resolve_assumption', factor_id: id, version: 1, result: 'confirmed', make_fact: true }))
  const factor = confirmed.response.factor as { factor_type: string; assumption_state: string; status: string }
  assert.equal(factor.factor_type, 'fact')
  assert.equal(factor.assumption_state, 'confirmed')
  assert.equal(factor.status, 'active')

  const driver = ok(run(confirmed.state, { action: 'upsert_factor', factor_type: 'driver', title: 'A teacher asked for this' }))
  const driverId = (driver.response.factor as { id: string }).id
  const resolved = ok(run(driver.state, { action: 'resolve_assumption', factor_id: driverId, version: 1, result: 'resolved' }))
  assert.equal((resolved.response.factor as { status: string }).status, 'resolved')

  const again = ok(run(state, { action: 'upsert_factor', factor_type: 'assumption', title: 'The board meets Tuesdays' }))
  const disproved = ok(run(again.state, {
    action: 'resolve_assumption',
    factor_id: (again.response.factor as { id: string }).id,
    version: 1,
    result: 'disproven',
  }))
  assert.equal((disproved.response.factor as { status: string; assumption_state: string }).status, 'resolved')
  assert.equal((disproved.response.factor as { assumption_state: string }).assumption_state, 'disproven')
})

test('call prep, decisions, resources, and close-out stay with the actor', () => {
  let state = blank()
  const prep = ok(run(state, {
    action: 'set_call_prep',
    read: 'The pilot notes',
    consider: 'Whether Monday still works',
    give_input: 'Kurt on the brief',
    do: 'Send the agenda',
  }))
  state = prep.state
  const saved = prep.response.call_prep as { person_id: string; read_text: string; version: number }
  assert.equal(saved.person_id, nathan.userId)
  assert.equal(saved.read_text, 'The pilot notes')

  const decision = ok(run(state, { action: 'log_decision', body: 'Call is Thursday at 4.', status: 'open' }, kurtAgent))
  state = decision.state
  assert.equal((decision.response.decision as { created_by: string }).created_by, kurtAgent.userId)
  assert.equal(state.log[0].actor_label, "Kurt's agent for Kurt")

  const made = ok(run(state, {
    action: 'log_decision',
    id: (decision.response.decision as { id: string }).id,
    version: 1,
    status: 'made',
    body: 'Call is Thursday at 4.',
  }))
  assert.equal((made.response.decision as { decided_by: string }).decided_by, nathan.userId)

  const resource = ok(run(state, { action: 'upload_resource', kind: 'link', title: 'Pilot notes', url: 'https://example.com/notes', note: 'From Thursday.' }))
  assert.equal((resource.response.resource as { created_by: string }).created_by, nathan.userId)

  const missing = run(state, { action: 'close_experiment', coa_id: 'missing', version: 1, why: 'Because.', learned: '' })
  assert.equal(missing.ok, false)
})

test('markdown includes versions, links, and coverage', () => {
  let state = blank()
  const factor = ok(run(state, { action: 'upsert_factor', factor_type: 'wild_success', title: 'A school runs Vote Daily daily' }))
  state = factor.state
  const id = (factor.response.factor as { id: string }).id
  const coa = ok(run(state, {
    action: 'upsert_action',
    do_text: 'sit with one teacher',
    in_order_to: 'see the daily loop',
    placement: 'next',
    factor_ids: [id],
  }))
  const md = renderBoardMarkdown(coa.state, PLAN, REVIEW)
  assert.match(md, /v1/)
  assert.match(md, /Accounts for: A school runs Vote Daily daily/)
  assert.match(md, /1 of 1 active factors/)
  assert.match(md, /Nathan/)
})

test('a factor can be removed and a claim can be released', () => {
  let state = blank()
  const factor = ok(run(state, { action: 'upsert_factor', factor_type: 'driver', title: 'A free Thursday' }))
  state = factor.state
  const id = (factor.response.factor as { id: string }).id
  const removed = ok(run(state, { action: 'delete_factor', factor_id: id, version: 1 }))
  assert.equal(removed.state.factors.length, 0)

  const again = ok(run(blank(), { action: 'upsert_factor', factor_type: 'fact', title: 'The call is Thursday' }))
  const coa = ok(run(again.state, {
    action: 'upsert_action', do_text: 'send the note', in_order_to: 'confirm the time', placement: 'now',
    factor_ids: [(again.response.factor as { id: string }).id],
  }))
  const claimed = ok(run(coa.state, {
    action: 'commit_action', coa_id: (coa.response.coa as { id: string }).id, title: 'Send the note',
  }))
  const commitment = claimed.response.commitment as { id: string; version: number }
  const released = ok(run(claimed.state, { action: 'unclaim_action', commitment_id: commitment.id, version: commitment.version }))
  assert.equal((released.response.commitment as { status: string; person_id: string | null }).status, 'open')
  assert.equal((released.response.commitment as { person_id: string | null }).person_id, null)
})

test('baseline set keeps the factors and records who set it', () => {
  let state = blank()
  const factor = ok(run(state, { action: 'upsert_factor', factor_type: 'fact', title: 'There are 12 principles' }))
  state = factor.state
  const goal = ok(run(state, { action: 'update_goal', version: 1, baseline_set: true }))
  assert.equal(goal.state.factors.length, 1)
  assert.equal(goal.state.goal.baseline_set, true)
  assert.equal(goal.state.goal.version, 2)
  assert.match(goal.state.log[0].summary, /baseline/)
  assert.equal(goal.state.log[0].actor_label, 'Nathan')
})
