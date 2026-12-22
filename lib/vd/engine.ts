import { factorCoverage, factorsForCoa, takenCount } from './coverage'
import { coaPhrase } from './phrases'
import type {
  Actor,
  CallPrep,
  Coa,
  Commitment,
  Decision,
  Factor,
  FactorType,
  Goal,
  LogEntry,
  Placement,
  Resource,
  VdState,
} from './types'
import { FACTOR_TYPES, PLACEMENTS } from './types'
import { isMonday } from './weeks'

const CLAIM_LIMIT = 3
const FORBIDDEN_KEYS = ['person_id', 'user_id', 'actor', 'actor_label', 'via_agent', 'for_user_id']

export type Write =
  | { kind: 'update_goal'; goal: Goal; expectedVersion: number }
  | { kind: 'insert_factor'; factor: Factor }
  | { kind: 'update_factor'; factor: Factor; expectedVersion: number }
  | { kind: 'delete_factor'; id: string; expectedVersion: number }
  | { kind: 'insert_coa'; coa: Coa }
  | { kind: 'update_coa'; coa: Coa; expectedVersion: number }
  | { kind: 'set_links'; coa_id: string; factor_ids: string[] }
  | { kind: 'insert_commitment'; commitment: Commitment }
  | { kind: 'update_commitment'; commitment: Commitment; expectedVersion: number }
  | { kind: 'insert_call_prep'; prep: CallPrep }
  | { kind: 'update_call_prep'; prep: CallPrep; expectedVersion: number }
  | { kind: 'insert_decision'; decision: Decision }
  | { kind: 'update_decision'; decision: Decision; expectedVersion: number }
  | { kind: 'insert_resource'; resource: Resource }
  | { kind: 'insert_log'; entry: LogEntry }

export type ActionSuccess = {
  ok: true
  state: VdState
  writes: Write[]
  response: Record<string, unknown>
}

export type ActionFailure = {
  ok: false
  status: number
  error: string
  item?: unknown
}

export type ActionResult = ActionSuccess | ActionFailure

function fail(status: number, error: string, item?: unknown): ActionFailure {
  return item === undefined ? { ok: false, status, error } : { ok: false, status, error, item }
}

function text(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, max)
}

function assumptionState(
  factorType: FactorType,
  sent: unknown,
  previous: Factor['assumption_state'],
): Factor['assumption_state'] {
  if (factorType === 'assumption') {
    if (sent === 'confirmed' || sent === 'disproven' || sent === 'untested') return sent
    return previous && previous !== null ? previous : 'untested'
  }
  if (factorType === 'fact' && previous) return previous
  return null
}

function versionError(current: { version: number }, sent: unknown): ActionFailure | null {
  if (typeof sent !== 'number' || !Number.isInteger(sent)) {
    return fail(400, 'Send the version you read.')
  }
  if (sent !== current.version) {
    return fail(409, 'version_conflict', current)
  }
  return null
}

export function applyAction(input: {
  state: VdState
  actor: Actor
  action: Record<string, unknown>
  now: Date
  newId: () => string
  planWeek: string
  reviewWeek: string
}): ActionResult {
  const state = structuredClone(input.state) as VdState
  const { actor, action, now, newId, planWeek } = input
  const iso = now.toISOString()
  const writes: Write[] = []

  for (const key of FORBIDDEN_KEYS) {
    if (action[key] != null) {
      return fail(400, 'Attribution comes from the signed-in person or their token.')
    }
  }

  const name = action.action
  if (typeof name !== 'string' || !name) return fail(400, 'Name the action.')

  function log(actionName: string, summary: string, entityType: string | null, entityId: string | null) {
    const entry: LogEntry = {
      id: newId(),
      actor_user_id: actor.userId,
      actor_label: actor.label,
      via_agent: actor.viaAgent,
      action: actionName,
      summary,
      entity_type: entityType,
      entity_id: entityId,
      created_at: iso,
    }
    state.log = [entry, ...state.log]
    writes.push({ kind: 'insert_log', entry })
  }

  function succeed(response: Record<string, unknown>): ActionSuccess {
    return { ok: true, state, writes, response: { ok: true, action: name, ...response } }
  }

  if (name === 'upsert_factor') return upsertFactor()
  if (name === 'upsert_action') return upsertAction()
  if (name === 'commit_action') return commitAction()
  if (name === 'complete_action') return completeAction()
  if (name === 'resolve_assumption') return resolveAssumption()
  if (name === 'set_call_prep') return setCallPrep()
  if (name === 'log_decision') return logDecision()
  if (name === 'upload_resource') return uploadResource()
  if (name === 'close_experiment') return closeExperiment()
  if (name === 'update_goal') return updateGoal()
  if (name === 'create_steps') return createSteps()
  if (name === 'delete_factor') return deleteFactor()
  if (name === 'unclaim_action') return unclaimAction()
  return fail(400, 'Unknown action.')

  function upsertFactor(): ActionResult {
    const factorType = action.factor_type
    if (!FACTOR_TYPES.includes(factorType as FactorType)) return fail(400, 'Choose a factor type.')
    const title = text(action.title, 200)
    if (!title) return fail(400, 'Give the factor a title.')
    const detail = text(action.detail, 4000)
    const status = action.status === 'resolved' ? 'resolved' : 'active'

    if (typeof action.id === 'string' && action.id) {
      const current = state.factors.find(factor => factor.id === action.id)
      if (!current) return fail(404, 'Factor not found.')
      const conflict = versionError(current, action.version)
      if (conflict) return conflict
      const expected = current.version
      const assumption = assumptionState(factorType as FactorType, action.assumption_state, current.assumption_state)
      current.factor_type = factorType as FactorType
      current.title = title
      current.detail = detail
      current.status = status
      current.assumption_state = assumption
      current.version += 1
      current.updated_by = actor.userId
      current.updated_at = iso
      writes.push({ kind: 'update_factor', factor: { ...current }, expectedVersion: expected })
      log('upsert_factor', `Edited ${title}.`, 'factor', current.id)
      return succeed({ factor: current })
    }

    const factor: Factor = {
      id: newId(),
      factor_type: factorType as FactorType,
      title,
      detail,
      status,
      assumption_state: assumptionState(factorType as FactorType, action.assumption_state, null),
      version: 1,
      sort_order: state.factors.length,
      created_by: actor.userId,
      updated_by: actor.userId,
      created_at: iso,
      updated_at: iso,
    }
    state.factors.push(factor)
    writes.push({ kind: 'insert_factor', factor })
    log('upsert_factor', `Added ${title}.`, 'factor', factor.id)
    return succeed({ factor })
  }

  function factorIds(required: boolean, existing: string[]): ActionResult | string[] {
    if (action.factor_ids == null) {
      if (required) return fail(400, 'List the factors this course of action accounts for.')
      return existing
    }
    if (!Array.isArray(action.factor_ids)) return fail(400, 'factor_ids must be a list.')
    const ids = [...new Set(action.factor_ids.filter((id): id is string => typeof id === 'string' && id.length > 0))]
    const known = new Set(state.factors.map(factor => factor.id))
    if (ids.some(id => !known.has(id))) return fail(400, 'One of those factors is not on the board.')
    return ids
  }

  function upsertAction(): ActionResult {
    const doText = text(action.do_text, 300)
    const inOrderTo = text(action.in_order_to, 300)
    if (!doText || !inOrderTo) return fail(400, 'Say what to do, and what it is in order to.')
    if (!PLACEMENTS.includes(action.placement as Placement)) return fail(400, 'Place it in Now, Next, or Later.')
    if (action.status === 'shelved') return fail(400, 'Use close_experiment to shelve a path.')
    const placement = action.placement as Placement
    const resourceNeeds = text(action.resource_needs, 2000)

    if (typeof action.id === 'string' && action.id) {
      const current = state.coas.find(coa => coa.id === action.id)
      if (!current) return fail(404, 'Course of action not found.')
      const conflict = versionError(current, action.version)
      if (conflict) return conflict
      const existingLinks = state.links.filter(link => link.coa_id === current.id).map(link => link.factor_id)
      const ids = factorIds(false, existingLinks)
      if (!Array.isArray(ids)) return ids
      const expected = current.version
      current.do_text = doText
      current.in_order_to = inOrderTo
      current.placement = placement
      if (action.resource_needs != null) current.resource_needs = resourceNeeds
      current.version += 1
      current.updated_by = actor.userId
      current.updated_at = iso
      state.links = state.links.filter(link => link.coa_id !== current.id)
      for (const factorId of ids) state.links.push({ coa_id: current.id, factor_id: factorId })
      writes.push({ kind: 'update_coa', coa: { ...current }, expectedVersion: expected })
      writes.push({ kind: 'set_links', coa_id: current.id, factor_ids: ids })
      log('upsert_action', `Edited ${coaPhrase(current)}.`, 'coa', current.id)
      return succeed({ coa: current, factor_ids: ids })
    }

    const ids = factorIds(true, [])
    if (!Array.isArray(ids)) return ids
    const coa: Coa = {
      id: newId(),
      do_text: doText,
      in_order_to: inOrderTo,
      placement,
      status: 'active',
      close_out_why: '',
      close_out_learned: '',
      resource_needs: resourceNeeds,
      version: 1,
      sort_order: state.coas.length,
      created_by: actor.userId,
      updated_by: actor.userId,
      created_at: iso,
      updated_at: iso,
    }
    state.coas.push(coa)
    for (const factorId of ids) state.links.push({ coa_id: coa.id, factor_id: factorId })
    writes.push({ kind: 'insert_coa', coa })
    writes.push({ kind: 'set_links', coa_id: coa.id, factor_ids: ids })
    log('upsert_action', `Added ${coaPhrase(coa)}.`, 'coa', coa.id)
    return succeed({ coa, factor_ids: ids })
  }

  function commitAction(): ActionResult {
    const week = typeof action.week_start === 'string' && action.week_start ? action.week_start : planWeek
    if (!isMonday(week)) return fail(400, 'week_start must be a Monday.')

    if (typeof action.commitment_id === 'string' && action.commitment_id) {
      const current = state.commitments.find(item => item.id === action.commitment_id)
      if (!current) return fail(404, 'Commitment not found.')
      const conflict = versionError(current, action.version)
      if (conflict) return conflict
      if (current.status !== 'open') return fail(400, 'That step is already claimed.')
      const coa = state.coas.find(item => item.id === current.coa_id)
      if (!coa || coa.status !== 'active' || coa.placement !== 'now') {
        return fail(400, 'Only a step from a Now course of action can be claimed.')
      }
      const targetWeek = current.week_start >= planWeek ? current.week_start : planWeek
      if (takenCount(state.commitments, actor.userId, targetWeek) >= CLAIM_LIMIT) {
        return fail(400, 'You already have 3 commitments that week.')
      }
      const expected = current.version
      current.person_id = actor.userId
      current.status = 'claimed'
      current.week_start = targetWeek
      current.claimed_at = iso
      current.updated_at = iso
      current.version += 1
      writes.push({ kind: 'update_commitment', commitment: { ...current }, expectedVersion: expected })
      const count = takenCount(state.commitments, actor.userId, targetWeek)
      log('commit_action', `Claimed "${current.title}".`, 'commitment', current.id)
      return succeed({ commitment: current, claimed_count: count, limit: CLAIM_LIMIT, factors: factorsForCoa(state, current.coa_id) })
    }

    if (typeof action.coa_id !== 'string' || !action.coa_id) {
      return fail(400, 'Send a commitment_id or a coa_id.')
    }
    const coa = state.coas.find(item => item.id === action.coa_id)
    if (!coa) return fail(404, 'Course of action not found.')
    if (coa.status !== 'active' || coa.placement !== 'now') {
      return fail(400, 'Only a Now course of action can be claimed.')
    }
    if (takenCount(state.commitments, actor.userId, week) >= CLAIM_LIMIT) {
      return fail(400, 'You already have 3 commitments that week.')
    }
    const title = text(action.title, 300) || coaPhrase(coa)
    const commitment: Commitment = {
      id: newId(),
      coa_id: coa.id,
      person_id: actor.userId,
      week_start: week,
      title,
      status: 'claimed',
      note: '',
      version: 1,
      created_by: actor.userId,
      created_at: iso,
      updated_at: iso,
      claimed_at: iso,
      completed_at: null,
    }
    state.commitments.push(commitment)
    writes.push({ kind: 'insert_commitment', commitment })
    const count = takenCount(state.commitments, actor.userId, week)
    log('commit_action', `Claimed "${title}".`, 'commitment', commitment.id)
    return succeed({ commitment, claimed_count: count, limit: CLAIM_LIMIT, factors: factorsForCoa(state, coa.id) })
  }

  function completeAction(): ActionResult {
    if (typeof action.commitment_id !== 'string' || !action.commitment_id) return fail(400, 'Send a commitment_id.')
    const current = state.commitments.find(item => item.id === action.commitment_id)
    if (!current) return fail(404, 'Commitment not found.')
    const conflict = versionError(current, action.version)
    if (conflict) return conflict
    if (current.person_id !== actor.userId) return fail(403, 'You can only record your own commitment.')
    if (current.status !== 'claimed') return fail(400, 'Claim it before recording what happened.')
    if (typeof action.done !== 'boolean') return fail(400, 'Say whether it was done.')
    const expected = current.version
    const done = action.done
    current.status = done ? 'done' : 'missed'
    current.note = text(action.note, 2000)
    current.completed_at = iso
    current.updated_at = iso
    current.version += 1
    writes.push({ kind: 'update_commitment', commitment: { ...current }, expectedVersion: expected })
    const factors = factorsForCoa(state, current.coa_id)
    log(
      'complete_action',
      done ? `Marked "${current.title}" done.` : `Marked "${current.title}" not done.`,
      'commitment',
      current.id,
    )
    return succeed({ commitment: current, factors })
  }

  function resolveAssumption(): ActionResult {
    if (typeof action.factor_id !== 'string' || !action.factor_id) return fail(400, 'Send a factor_id.')
    const current = state.factors.find(factor => factor.id === action.factor_id)
    if (!current) return fail(404, 'Factor not found.')
    const conflict = versionError(current, action.version)
    if (conflict) return conflict
    const result = action.result
    if (result !== 'confirmed' && result !== 'disproven' && result !== 'resolved') {
      return fail(400, 'Result must be confirmed, disproven, or resolved.')
    }
    const makeFact = action.make_fact === true
    if (makeFact && result === 'disproven') return fail(400, 'A disproven assumption does not become a fact.')
    if ((result === 'confirmed' || result === 'disproven' || makeFact) && current.factor_type !== 'assumption') {
      return fail(400, 'Only an assumption can be confirmed, disproven, or turned into a fact.')
    }
    const expected = current.version
    let summary = `Resolved "${current.title}".`
    if (result === 'confirmed' || makeFact) {
      current.assumption_state = 'confirmed'
      current.status = 'active'
      summary = `Confirmed assumption "${current.title}".`
      if (makeFact) {
        current.factor_type = 'fact'
        summary = `Turned assumption "${current.title}" into a fact.`
      }
    } else if (result === 'disproven') {
      current.assumption_state = 'disproven'
      current.status = 'resolved'
      summary = `Disproved assumption "${current.title}".`
    } else {
      current.status = 'resolved'
    }
    current.version += 1
    current.updated_by = actor.userId
    current.updated_at = iso
    writes.push({ kind: 'update_factor', factor: { ...current }, expectedVersion: expected })
    log('resolve_assumption', summary, 'factor', current.id)
    return succeed({ factor: current })
  }

  function setCallPrep(): ActionResult {
    const week = typeof action.week_start === 'string' && action.week_start ? action.week_start : planWeek
    if (!isMonday(week)) return fail(400, 'week_start must be a Monday.')
    const existing = state.call_prep.find(prep => prep.person_id === actor.userId && prep.week_start === week)
    const read = action.read != null ? text(action.read, 2000) : undefined
    const consider = action.consider != null ? text(action.consider, 2000) : undefined
    const give = action.give_input != null ? text(action.give_input, 2000) : undefined
    const doText = action.do != null ? text(action.do, 2000) : undefined

    if (existing) {
      const conflict = versionError(existing, action.version)
      if (conflict) return conflict
      const expected = existing.version
      if (read !== undefined) existing.read_text = read
      if (consider !== undefined) existing.consider_text = consider
      if (give !== undefined) existing.give_input_text = give
      if (doText !== undefined) existing.do_text = doText
      existing.version += 1
      existing.updated_at = iso
      writes.push({ kind: 'update_call_prep', prep: { ...existing }, expectedVersion: expected })
      log('set_call_prep', `Set call prep for the week of ${week}.`, 'call_prep', existing.id)
      return succeed({ call_prep: existing })
    }

    const prep: CallPrep = {
      id: newId(),
      person_id: actor.userId,
      week_start: week,
      read_text: read ?? '',
      consider_text: consider ?? '',
      give_input_text: give ?? '',
      do_text: doText ?? '',
      version: 1,
      updated_at: iso,
    }
    state.call_prep.push(prep)
    writes.push({ kind: 'insert_call_prep', prep })
    log('set_call_prep', `Set call prep for the week of ${week}.`, 'call_prep', prep.id)
    return succeed({ call_prep: prep })
  }

  function logDecision(): ActionResult {
    const body = text(action.body, 2000)
    const note = text(action.note, 2000)
    const status = action.status === 'made' ? 'made' : action.status === 'open' ? 'open' : null

    if (typeof action.id === 'string' && action.id) {
      const current = state.decisions.find(decision => decision.id === action.id)
      if (!current) return fail(404, 'Decision not found.')
      const conflict = versionError(current, action.version)
      if (conflict) return conflict
      const expected = current.version
      if (body) current.body = body
      if (action.note != null) current.note = note
      if (status) current.status = status
      if (current.status === 'made') current.decided_by = actor.userId
      current.version += 1
      current.updated_at = iso
      writes.push({ kind: 'update_decision', decision: { ...current }, expectedVersion: expected })
      log('log_decision', `Recorded a decision: ${current.body}`, 'decision', current.id)
      return succeed({ decision: current })
    }

    if (!body) return fail(400, 'Write the decision.')
    const decision: Decision = {
      id: newId(),
      body,
      status: status ?? 'open',
      note,
      version: 1,
      created_by: actor.userId,
      decided_by: status === 'made' ? actor.userId : null,
      created_at: iso,
      updated_at: iso,
    }
    state.decisions.push(decision)
    writes.push({ kind: 'insert_decision', decision })
    log('log_decision', `Recorded a decision: ${body}`, 'decision', decision.id)
    return succeed({ decision })
  }

  function uploadResource(): ActionResult {
    const title = text(action.title, 200)
    if (!title) return fail(400, 'Give the resource a title.')
    const kind = action.kind
    if (kind !== 'file' && kind !== 'link' && kind !== 'note') return fail(400, 'Kind must be file, link, or note.')
    const note = text(action.note, 4000)
    const url = text(action.url, 2000)
    const storagePath = text(action.storage_path, 500)
    const contentType = text(action.content_type, 200)
    if (kind === 'link') {
      if (!url) return fail(400, 'A link needs a url.')
      try {
        const parsed = new URL(url)
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return fail(400, 'Use an http or https link.')
      } catch {
        return fail(400, 'That link is not a URL.')
      }
    }
    if (kind === 'note' && !note) return fail(400, 'A note needs text.')
    if (kind === 'file' && !storagePath && !url) return fail(400, 'A file needs a storage path.')
    const resource: Resource = {
      id: newId(),
      title,
      note,
      kind,
      url,
      storage_path: storagePath,
      content_type: contentType,
      version: 1,
      created_by: actor.userId,
      created_at: iso,
    }
    state.resources.unshift(resource)
    writes.push({ kind: 'insert_resource', resource })
    log('upload_resource', `Added ${kind === 'link' ? 'a link' : kind === 'note' ? 'a note' : 'a file'}: ${title}.`, 'resource', resource.id)
    return succeed({ resource })
  }

  function closeExperiment(): ActionResult {
    if (typeof action.coa_id !== 'string' || !action.coa_id) return fail(400, 'Send a coa_id.')
    const current = state.coas.find(coa => coa.id === action.coa_id)
    if (!current) return fail(404, 'Course of action not found.')
    const conflict = versionError(current, action.version)
    if (conflict) return conflict
    const why = text(action.why, 2000)
    const learned = text(action.learned, 2000)
    if (!why || !learned) return fail(400, 'A close-out needs why, and what was learned.')
    const expected = current.version
    current.status = 'shelved'
    current.close_out_why = why
    current.close_out_learned = learned
    current.version += 1
    current.updated_by = actor.userId
    current.updated_at = iso
    writes.push({ kind: 'update_coa', coa: { ...current }, expectedVersion: expected })
    log('close_experiment', `Shelved ${coaPhrase(current)}. Why: ${why} Learned: ${learned}`, 'coa', current.id)
    return succeed({ coa: current, coverage: factorCoverage(state) })
  }

  function updateGoal(): ActionResult {
    const conflict = versionError(state.goal, action.version)
    if (conflict) return conflict
    const before = JSON.stringify({
      line1: state.goal.line1,
      line2: state.goal.line2,
      mission_name: state.goal.mission_name,
      mission_description: state.goal.mission_description,
      next_milestone: state.goal.next_milestone,
      baseline_set: state.goal.baseline_set,
    })
    if (action.line1 != null) state.goal.line1 = text(action.line1, 300)
    if (action.line2 != null) state.goal.line2 = text(action.line2, 400)
    if (action.mission_name != null) state.goal.mission_name = text(action.mission_name, 200) || state.goal.mission_name
    if (action.mission_description != null) state.goal.mission_description = text(action.mission_description, 2000)
    if (action.next_milestone != null) state.goal.next_milestone = text(action.next_milestone, 300)
    if (typeof action.baseline_set === 'boolean') {
      state.goal.baseline_set = action.baseline_set
      state.goal.baseline_set_at = action.baseline_set ? iso : null
    }
    const after = JSON.stringify({
      line1: state.goal.line1,
      line2: state.goal.line2,
      mission_name: state.goal.mission_name,
      mission_description: state.goal.mission_description,
      next_milestone: state.goal.next_milestone,
      baseline_set: state.goal.baseline_set,
    })
    if (before === after) return fail(400, 'Nothing to change.')
    const expected = state.goal.version
    state.goal.version += 1
    state.goal.updated_at = iso
    writes.push({ kind: 'update_goal', goal: { ...state.goal }, expectedVersion: expected })
    const summary = typeof action.baseline_set === 'boolean'
      ? (state.goal.baseline_set ? 'Marked the baseline set.' : 'Cleared the baseline.')
      : action.next_milestone != null && action.line1 == null && action.line2 == null
        ? 'Set the next milestone.'
        : 'Updated the goal.'
    log('update_goal', summary, 'goal', null)
    return succeed({ goal: state.goal })
  }

  function createSteps(): ActionResult {
    if (typeof action.coa_id !== 'string' || !action.coa_id) return fail(400, 'Send a coa_id.')
    const coa = state.coas.find(item => item.id === action.coa_id)
    if (!coa) return fail(404, 'Course of action not found.')
    if (coa.status !== 'active' || coa.placement !== 'now') {
      return fail(400, 'Only a Now course of action can be broken into steps.')
    }
    if (!Array.isArray(action.steps)) return fail(400, 'Send steps, one line each.')
    const lines = action.steps
      .filter((step): step is string => typeof step === 'string')
      .map(step => step.trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, 12)
    if (lines.length === 0) return fail(400, 'Add at least one step.')
    const week = typeof action.week_start === 'string' && action.week_start ? action.week_start : planWeek
    if (!isMonday(week)) return fail(400, 'week_start must be a Monday.')
    const created: Commitment[] = []
    for (const title of lines) {
      const commitment: Commitment = {
        id: newId(),
        coa_id: coa.id,
        person_id: null,
        week_start: week,
        title,
        status: 'open',
        note: '',
        version: 1,
        created_by: actor.userId,
        created_at: iso,
        updated_at: iso,
        claimed_at: null,
        completed_at: null,
      }
      state.commitments.push(commitment)
      writes.push({ kind: 'insert_commitment', commitment })
      created.push(commitment)
    }
    log('create_steps', `Added ${created.length} open ${created.length === 1 ? 'step' : 'steps'} under ${coaPhrase(coa)}.`, 'coa', coa.id)
    return succeed({ commitments: created, factors: factorsForCoa(state, coa.id) })
  }

  function deleteFactor(): ActionResult {
    if (typeof action.factor_id !== 'string' || !action.factor_id) return fail(400, 'Send a factor_id.')
    const current = state.factors.find(factor => factor.id === action.factor_id)
    if (!current) return fail(404, 'Factor not found.')
    const conflict = versionError(current, action.version)
    if (conflict) return conflict
    state.factors = state.factors.filter(factor => factor.id !== current.id)
    state.links = state.links.filter(link => link.factor_id !== current.id)
    writes.push({ kind: 'delete_factor', id: current.id, expectedVersion: current.version })
    log('delete_factor', `Removed ${current.title}.`, 'factor', current.id)
    return succeed({ factor_id: current.id })
  }

  function unclaimAction(): ActionResult {
    if (typeof action.commitment_id !== 'string' || !action.commitment_id) return fail(400, 'Send a commitment_id.')
    const current = state.commitments.find(item => item.id === action.commitment_id)
    if (!current) return fail(404, 'Commitment not found.')
    const conflict = versionError(current, action.version)
    if (conflict) return conflict
    if (current.person_id !== actor.userId) return fail(403, 'You can only release your own commitment.')
    if (current.status !== 'claimed') return fail(400, 'Only a claimed step can be released.')
    const expected = current.version
    current.person_id = null
    current.status = 'open'
    current.claimed_at = null
    current.version += 1
    current.updated_at = iso
    writes.push({ kind: 'update_commitment', commitment: { ...current }, expectedVersion: expected })
    log('unclaim_action', `Released "${current.title}".`, 'commitment', current.id)
    return succeed({ commitment: current })
  }
}
