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
  if (body.action === 'upsert_factor' && typeof body.title === 'string' && typeof body.id !== 'string') {
    next.factors.push({
      id: `f-${next.factors.length + 1}`,
      factor_type: body.factor_type === 'driver' || body.factor_type === 'constraint' || body.factor_type === 'fact' || body.factor_type === 'assumption' ? body.factor_type : 'wild_success',
      title: body.title, detail: '', status: 'active', assumption_state: body.factor_type === 'assumption' ? 'untested' : null,
      version: 1, sort_order: next.factors.length, created_by: 'user-nathan', updated_by: 'user-nathan',
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    })
  }
  if (body.action === 'delete_factor' && typeof body.factor_id === 'string') {
    next.factors = next.factors.filter(factor => factor.id !== body.factor_id)
    next.links = next.links.filter(link => link.factor_id !== body.factor_id)
  }
  if (body.action === 'unclaim_action' && typeof body.commitment_id === 'string') {
    const item = next.commitments.find(entry => entry.id === body.commitment_id)
    if (item) { item.status = 'open'; item.person_id = null; item.version += 1 }
  }
  if (body.action === 'upsert_factor' && typeof body.id === 'string') {
    const factor = next.factors.find(entry => entry.id === body.id)
    if (factor && typeof body.title === 'string') { factor.title = body.title; factor.version += 1 }
  }
  if (body.action === 'upsert_action' && typeof body.id === 'string') {
    const coa = next.coas.find(entry => entry.id === body.id)
    if (coa) {
      if (body.placement === 'now' || body.placement === 'next' || body.placement === 'later') coa.placement = body.placement
      if (typeof body.resource_needs === 'string') coa.resource_needs = body.resource_needs
      coa.version += 1
      if (Array.isArray(body.factor_ids)) {
        next.links = next.links.filter(link => link.coa_id !== coa.id)
        for (const factorId of body.factor_ids) if (typeof factorId === 'string') next.links.push({ coa_id: coa.id, factor_id: factorId })
      }
    }
  }
  if (body.action === 'set_call_prep') {
    const week = next.weeks.plan
    let prep = next.call_prep.find(item => item.person_id === 'user-nathan' && item.week_start === week)
    if (!prep) {
      prep = { id: 'prep-new', person_id: 'user-nathan', week_start: week, read_text: '', consider_text: '', give_input_text: '', do_text: '', version: 1, updated_at: new Date().toISOString() }
      next.call_prep.push(prep)
    } else prep.version += 1
    if (typeof body.read === 'string') prep.read_text = body.read
    if (typeof body.consider === 'string') prep.consider_text = body.consider
    if (typeof body.give_input === 'string') prep.give_input_text = body.give_input
    if (typeof body.do === 'string') prep.do_text = body.do
  }
  if (body.action === 'update_goal') {
    if (typeof body.line1 === 'string') next.goal.line1 = body.line1
    if (typeof body.line2 === 'string') next.goal.line2 = body.line2
    if (typeof body.next_milestone === 'string') next.goal.next_milestone = body.next_milestone
    if (typeof body.baseline_set === 'boolean') next.goal.baseline_set = body.baseline_set
    if (typeof body.mission_name === 'string') next.goal.mission_name = body.mission_name
    if (typeof body.mission_description === 'string') next.goal.mission_description = body.mission_description
    next.goal.version += 1
  }
  if (body.action === 'log_decision' && typeof body.body === 'string' && !body.id) {
    next.decisions.push({ id: `d-${next.decisions.length + 1}`, body: body.body, status: 'open', note: '', version: 1, created_by: 'user-nathan', decided_by: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() })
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
