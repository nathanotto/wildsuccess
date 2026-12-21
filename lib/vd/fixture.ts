import { factorCoverage, weeklyAgenda } from './coverage'
import type { Board } from '@/components/vd/VdProvider'
import { VD_TIMEZONE } from './weeks'
import type { VdState } from './types'

const NOW = '2026-12-21T15:00:00.000Z'

export function previewBoard(): Board {
  const state: VdState = {
    goal: {
      id: 1,
      line1: 'Families can see a school choice clearly',
      line2: 'One school runs Vote Daily every day this spring',
      mission_name: 'Vote Daily',
      mission_description: 'A weekly rhythm for Nathan and Kurt.',
      baseline_set: false,
      baseline_set_at: null,
      next_milestone: 'Pilot brief in one principal’s hands',
      version: 3,
      updated_at: NOW,
    },
    members: [
      { id: 'm1', user_id: 'user-nathan', email: 'nathan@example.com', display_name: 'Nathan', status: 'active', vd_only: false, created_at: NOW },
      { id: 'm2', user_id: 'user-kurt', email: 'kurt@example.com', display_name: 'Kurt', status: 'active', vd_only: true, created_at: NOW },
    ],
    factors: [
      { id: 'f1', factor_type: 'wild_success', title: 'A school uses it every day', detail: '', status: 'active', assumption_state: null, version: 1, sort_order: 0, created_by: 'user-nathan', updated_by: 'user-nathan', created_at: NOW, updated_at: NOW },
      { id: 'f2', factor_type: 'driver', title: 'A teacher asked for a simpler loop', detail: '', status: 'active', assumption_state: null, version: 1, sort_order: 1, created_by: 'user-kurt', updated_by: 'user-kurt', created_at: NOW, updated_at: NOW },
      { id: 'f3', factor_type: 'constraint', title: 'Mondays are already full', detail: '', status: 'active', assumption_state: null, version: 1, sort_order: 2, created_by: 'user-nathan', updated_by: 'user-nathan', created_at: NOW, updated_at: NOW },
      { id: 'f4', factor_type: 'fact', title: 'The call is Thursday at 4', detail: '', status: 'active', assumption_state: null, version: 1, sort_order: 3, created_by: 'user-kurt', updated_by: 'user-kurt', created_at: NOW, updated_at: NOW },
      { id: 'f5', factor_type: 'assumption', title: 'The principal will reply this week', detail: '', status: 'active', assumption_state: 'untested', version: 1, sort_order: 4, created_by: 'user-nathan', updated_by: 'user-nathan', created_at: NOW, updated_at: NOW },
    ],
    coas: [
      { id: 'c1', do_text: 'send the one-page brief', in_order_to: 'get a yes or a no', placement: 'now', status: 'active', close_out_why: '', close_out_learned: '', resource_needs: 'An hour from Nathan', version: 1, sort_order: 0, created_by: 'user-nathan', updated_by: 'user-nathan', created_at: NOW, updated_at: NOW },
      { id: 'c2', do_text: 'sit with one teacher', in_order_to: 'see the daily loop', placement: 'next', status: 'active', close_out_why: '', close_out_learned: '', resource_needs: '', version: 1, sort_order: 1, created_by: 'user-kurt', updated_by: 'user-kurt', created_at: NOW, updated_at: NOW },
      { id: 'c3', do_text: 'write the parent note', in_order_to: 'explain the choice', placement: 'later', status: 'active', close_out_why: '', close_out_learned: '', resource_needs: '', version: 1, sort_order: 2, created_by: 'user-nathan', updated_by: 'user-nathan', created_at: NOW, updated_at: NOW },
    ],
    links: [
      { coa_id: 'c1', factor_id: 'f5' },
      { coa_id: 'c1', factor_id: 'f1' },
      { coa_id: 'c2', factor_id: 'f2' },
    ],
    commitments: [
      { id: 'k1', coa_id: 'c1', person_id: 'user-nathan', week_start: '2026-12-14', title: 'Draft the brief', status: 'done', note: 'Sent Thursday.', version: 3, created_by: 'user-nathan', created_at: NOW, updated_at: NOW, claimed_at: NOW, completed_at: NOW },
      { id: 'k2', coa_id: 'c1', person_id: 'user-kurt', week_start: '2026-12-14', title: 'Ask for the meeting', status: 'missed', note: 'No reply yet.', version: 3, created_by: 'user-kurt', created_at: NOW, updated_at: NOW, claimed_at: NOW, completed_at: NOW },
      { id: 'k3', coa_id: 'c1', person_id: 'user-nathan', week_start: '2026-12-21', title: 'Send the brief', status: 'claimed', note: '', version: 2, created_by: 'user-nathan', created_at: NOW, updated_at: NOW, claimed_at: NOW, completed_at: null },
      { id: 'k4', coa_id: 'c1', person_id: null, week_start: '2026-12-21', title: 'Book twenty minutes with the principal', status: 'open', note: '', version: 1, created_by: 'user-nathan', created_at: NOW, updated_at: NOW, claimed_at: null, completed_at: null },
    ],
    call_prep: [
      { id: 'p1', person_id: 'user-nathan', week_start: '2026-12-21', read_text: 'The brief', consider_text: 'Whether Monday still works', give_input_text: 'Kurt on the meeting', do_text: 'Send the agenda', version: 1, updated_at: NOW },
      { id: 'p2', person_id: 'user-kurt', week_start: '2026-12-21', read_text: 'Last week’s notes', consider_text: 'The uncovered Monday constraint', give_input_text: '', do_text: 'Follow up once', version: 1, updated_at: NOW },
    ],
    decisions: [
      { id: 'd1', body: 'Keep the call on Thursday at 4.', status: 'open', note: '', version: 1, created_by: 'user-kurt', decided_by: null, created_at: NOW, updated_at: NOW },
    ],
    resources: [
      { id: 'r1', title: 'Pilot notes', note: 'From Thursday.', kind: 'link', url: 'https://example.com/notes', storage_path: '', content_type: '', version: 1, created_by: 'user-nathan', created_at: NOW },
    ],
    log: [
      { id: 'l1', actor_user_id: 'user-nathan', actor_label: 'Nathan', via_agent: false, action: 'complete_action', summary: 'Marked "Draft the brief" done.', entity_type: 'commitment', entity_id: 'k1', created_at: NOW },
      { id: 'l2', actor_user_id: 'user-kurt', actor_label: "Kurt's agent for Kurt", via_agent: true, action: 'complete_action', summary: 'Marked "Ask for the meeting" not done.', entity_type: 'commitment', entity_id: 'k2', created_at: NOW },
    ],
  }
  const plan = '2026-12-21'
  const review = '2026-12-14'
  return {
    ...state,
    resources: state.resources.map(resource => ({ ...resource, download_path: null })),
    coverage: factorCoverage(state),
    agenda: weeklyAgenda(state, review, plan),
    weeks: { plan, review, timezone: VD_TIMEZONE },
  }
}
