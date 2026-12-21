import type { Agenda, AgendaCommitment, Commitment, Coverage, Factor, VdState } from './types'

export function factorsForCoa(state: VdState, coaId: string): Factor[] {
  const ids = new Set(state.links.filter(link => link.coa_id === coaId).map(link => link.factor_id))
  return state.factors.filter(factor => ids.has(factor.id))
}

export function activeCoaIds(state: VdState): Set<string> {
  return new Set(state.coas.filter(coa => coa.status === 'active').map(coa => coa.id))
}

export function factorCoverage(state: VdState): Coverage {
  const active = state.factors.filter(factor => factor.status === 'active')
  const covering = activeCoaIds(state)
  const coveredIds = new Set(
    state.links.filter(link => covering.has(link.coa_id)).map(link => link.factor_id),
  )
  const uncovered = active.filter(factor => !coveredIds.has(factor.id))
  return {
    total: active.length,
    accounted: active.length - uncovered.length,
    uncovered,
    bare_constraints: uncovered.filter(factor => factor.factor_type === 'constraint'),
  }
}

export function takenCount(commitments: Commitment[], personId: string, week: string): number {
  return commitments.filter(item =>
    item.person_id === personId && item.week_start === week && item.status !== 'open',
  ).length
}

function memberName(state: VdState, userId: string | null): string {
  if (!userId) return 'Open'
  return state.members.find(member => member.user_id === userId)?.display_name || 'Someone'
}

function withContext(state: VdState, commitment: Commitment): AgendaCommitment {
  return {
    commitment,
    coa: state.coas.find(coa => coa.id === commitment.coa_id) ?? null,
    factors: factorsForCoa(state, commitment.coa_id),
    person_name: memberName(state, commitment.person_id),
  }
}

export function weeklyAgenda(state: VdState, reviewWeek: string, planWeek: string): Agenda {
  const coverage = factorCoverage(state)
  const review = state.commitments
    .filter(item => item.week_start === reviewWeek && item.status !== 'open')
    .map(item => withContext(state, item))
  const proposed = state.commitments
    .filter(item => item.week_start === planWeek)
    .map(item => withContext(state, item))
  return {
    review_week: reviewWeek,
    plan_week: planWeek,
    my_commitments: review,
    uncovered: coverage.uncovered,
    bare_constraints: coverage.bare_constraints,
    close_outs: state.coas.filter(coa => coa.status === 'shelved'),
    open_decisions: state.decisions.filter(decision => decision.status === 'open'),
    next_coas: state.coas.filter(coa => coa.status === 'active' && coa.placement === 'next'),
    later_coas: state.coas.filter(coa => coa.status === 'active' && coa.placement === 'later'),
    proposed,
  }
}
