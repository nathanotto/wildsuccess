import { factorCoverage, factorsForCoa } from './coverage'
import { FACTOR_LABEL, FACTOR_ORDER, coaPhrase } from './phrases'
import type { VdState } from './types'
import { formatWeek } from './weeks'

function memberName(state: VdState, userId: string | null): string {
  if (!userId) return 'Open'
  return state.members.find(member => member.user_id === userId)?.display_name || 'Someone'
}

export function renderBoardMarkdown(state: VdState, planWeek: string, reviewWeek: string): string {
  const coverage = factorCoverage(state)
  const lines: string[] = []
  lines.push(`# ${state.goal.mission_name || 'Vote Daily'}`)
  lines.push('')
  lines.push(state.goal.line1 || '_Value not set._')
  lines.push(state.goal.line2 || '_Concrete outcome not set._')
  if (state.goal.mission_description) {
    lines.push('')
    lines.push(state.goal.mission_description)
  }
  lines.push('')
  lines.push(`Goal version: ${state.goal.version}`)
  lines.push(`Baseline: ${state.goal.baseline_set ? 'set' : 'not set'}`)
  lines.push(`Next milestone: ${state.goal.next_milestone || 'none'}`)
  lines.push(`Plan week: ${formatWeek(planWeek)} (${planWeek})`)
  lines.push(`Review week: ${formatWeek(reviewWeek)} (${reviewWeek})`)
  lines.push('')
  lines.push(`## Coverage`)
  lines.push('')
  lines.push(`${coverage.accounted} of ${coverage.total} active factors have a course of action.`)
  if (coverage.uncovered.length === 0) {
    lines.push('Every active factor is accounted for.')
  } else {
    lines.push('Uncovered:')
    for (const factor of coverage.uncovered) {
      lines.push(`- ${factor.title} (${FACTOR_LABEL[factor.factor_type]}, v${factor.version})`)
    }
  }
  if (coverage.bare_constraints.length > 0) {
    lines.push('Constraints with no course of action:')
    for (const factor of coverage.bare_constraints) lines.push(`- ${factor.title}`)
  }
  lines.push('')
  lines.push('## Factors')
  lines.push('')
  for (const type of FACTOR_ORDER) {
    const group = state.factors.filter(factor => factor.factor_type === type)
    lines.push(`### ${FACTOR_LABEL[type]}`)
    if (group.length === 0) {
      lines.push('')
      lines.push('_None._')
      lines.push('')
      continue
    }
    lines.push('')
    for (const factor of group) {
      const stateLabel = factor.assumption_state ? `, ${factor.assumption_state}` : ''
      lines.push(`- ${factor.title} [${factor.status}${stateLabel}] (v${factor.version}) id:${factor.id}`)
      if (factor.detail) lines.push(`  ${factor.detail}`)
    }
    lines.push('')
  }
  lines.push('## Courses of action')
  lines.push('')
  for (const placement of ['now', 'next', 'later'] as const) {
    lines.push(`### ${placement[0].toUpperCase()}${placement.slice(1)}`)
    lines.push('')
    const group = state.coas.filter(coa => coa.placement === placement)
    if (group.length === 0) {
      lines.push('_None._')
      lines.push('')
      continue
    }
    for (const coa of group) {
      const factors = factorsForCoa(state, coa.id)
      lines.push(`- ${coaPhrase(coa)} [${coa.status}] (v${coa.version}) id:${coa.id}`)
      lines.push(`  Accounts for: ${factors.length ? factors.map(factor => `${factor.title} (${factor.id})`).join('; ') : 'nothing'}`)
      if (coa.resource_needs) lines.push(`  Needs: ${coa.resource_needs}`)
      if (coa.status === 'shelved') {
        lines.push(`  Why: ${coa.close_out_why}`)
        lines.push(`  Learned: ${coa.close_out_learned}`)
      }
    }
    lines.push('')
  }
  lines.push('## Commitments')
  lines.push('')
  if (state.commitments.length === 0) lines.push('_None._')
  for (const item of state.commitments) {
    const coa = state.coas.find(entry => entry.id === item.coa_id)
    const factors = factorsForCoa(state, item.coa_id)
    lines.push(`- ${item.title} [${item.status}] ${memberName(state, item.person_id)} week ${item.week_start} (v${item.version}) id:${item.id}`)
    lines.push(`  Course of action: ${coa ? coaPhrase(coa) : item.coa_id}`)
    lines.push(`  Factors: ${factors.length ? factors.map(factor => factor.title).join('; ') : 'none'}`)
    if (item.note) lines.push(`  Note: ${item.note}`)
  }
  lines.push('')
  lines.push('## Call prep')
  lines.push('')
  if (state.call_prep.length === 0) lines.push('_None._')
  for (const prep of state.call_prep) {
    lines.push(`### ${memberName(state, prep.person_id)} · week of ${formatWeek(prep.week_start)} (v${prep.version})`)
    lines.push(`- Read: ${prep.read_text || '—'}`)
    lines.push(`- Consider: ${prep.consider_text || '—'}`)
    lines.push(`- Give input: ${prep.give_input_text || '—'}`)
    lines.push(`- Do: ${prep.do_text || '—'}`)
    lines.push('')
  }
  lines.push('## Decisions')
  lines.push('')
  if (state.decisions.length === 0) lines.push('_None._')
  for (const decision of state.decisions) {
    lines.push(`- [${decision.status}] ${decision.body} (v${decision.version}) id:${decision.id}`)
    if (decision.note) lines.push(`  ${decision.note}`)
  }
  lines.push('')
  lines.push('## Resources')
  lines.push('')
  if (state.resources.length === 0) lines.push('_None._')
  for (const resource of state.resources) {
    const where = resource.kind === 'file' ? `/api/vd/resources/${resource.id}` : resource.url
    lines.push(`- ${resource.title} (${resource.kind}, v${resource.version}) ${where} id:${resource.id}`)
    if (resource.note) lines.push(`  ${resource.note}`)
  }
  lines.push('')
  lines.push('## Log')
  lines.push('')
  if (state.log.length === 0) lines.push('_None._')
  for (const entry of state.log) {
    lines.push(`- ${entry.created_at} · ${entry.actor_label} · ${entry.summary}`)
  }
  lines.push('')
  return lines.join('\n')
}
