'use client'

import { useCallback } from 'react'
import { factorCoverage, weeklyAgenda } from '@/lib/vd/coverage'
import ActionScreen from './ActionScreen'
import AssessmentScreen from './AssessmentScreen'
import CallScreen from './CallScreen'
import MissionScreen from './MissionScreen'
import ResourcesScreen from './ResourcesScreen'
import { VdProvider, type Board } from './VdProvider'
import VdShell from './VdShell'

function refresh(board: Board): Board {
  return {
    ...board,
    coverage: factorCoverage(board),
    agenda: weeklyAgenda(board, board.weeks.review, board.weeks.plan),
  }
}

function simulate(body: Record<string, unknown>, board: Board): Board {
  const next = structuredClone(board) as Board
  if (body.action === 'commit_action' && typeof body.commitment_id === 'string') {
    const item = next.commitments.find(entry => entry.id === body.commitment_id)
    if (item) {
      item.status = 'claimed'
      item.person_id = 'user-nathan'
      item.version += 1
    }
  }
  if (body.action === 'complete_action' && typeof body.commitment_id === 'string') {
    const item = next.commitments.find(entry => entry.id === body.commitment_id)
    if (item) {
      item.status = body.done === false ? 'missed' : 'done'
      item.note = typeof body.note === 'string' ? body.note : ''
      item.version += 1
    }
  }
  if (body.action === 'resolve_assumption' && typeof body.factor_id === 'string') {
    const factor = next.factors.find(entry => entry.id === body.factor_id)
    if (factor) {
      if (body.result === 'disproven') {
        factor.assumption_state = 'disproven'
        factor.status = 'resolved'
      } else if (body.make_fact === true) {
        factor.factor_type = 'fact'
        factor.assumption_state = 'confirmed'
      } else if (body.result === 'confirmed') {
        factor.assumption_state = 'confirmed'
      } else {
        factor.status = 'resolved'
      }
      factor.version += 1
    }
  }
  if (body.action === 'upsert_action' && typeof body.do_text === 'string') {
    const id = `preview-${next.coas.length + 1}`
    next.coas.push({
      id,
      do_text: body.do_text,
      in_order_to: typeof body.in_order_to === 'string' ? body.in_order_to : '',
      placement: body.placement === 'next' || body.placement === 'later' ? body.placement : 'now',
      status: 'active',
      close_out_why: '',
      close_out_learned: '',
      resource_needs: typeof body.resource_needs === 'string' ? body.resource_needs : '',
      version: 1,
      sort_order: next.coas.length,
      created_by: 'user-nathan',
      updated_by: 'user-nathan',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    const ids = Array.isArray(body.factor_ids) ? body.factor_ids.filter((id): id is string => typeof id === 'string') : []
    for (const factorId of ids) next.links.push({ coa_id: id, factor_id: factorId })
  }
  if (body.action === 'create_steps' && typeof body.coa_id === 'string' && Array.isArray(body.steps)) {
    for (const step of body.steps) {
      if (typeof step !== 'string' || !step.trim()) continue
      next.commitments.push({
        id: `step-${next.commitments.length + 1}`,
        coa_id: body.coa_id,
        person_id: null,
        week_start: next.weeks.plan,
        title: step.trim(),
        status: 'open',
        note: '',
        version: 1,
        created_by: 'user-nathan',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        claimed_at: null,
        completed_at: null,
      })
    }
  }
  return refresh(next)
}

export default function PreviewApp({ screen, board }: { screen: string; board: Board }) {
  const run = useCallback((body: Record<string, unknown>, current: Board) => simulate(body, current), [])
  return (
    <VdProvider me={{ userId: 'user-nathan', displayName: 'Nathan', vdOnly: false }} initial={board} simulate={run}>
      <VdShell>
        {screen === 'mission' ? <MissionScreen /> : screen === 'assessment' ? <AssessmentScreen /> : screen === 'call' ? <CallScreen /> : screen === 'resources' ? <ResourcesScreen /> : <ActionScreen />}
      </VdShell>
    </VdProvider>
  )
}
