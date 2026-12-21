export const FACTOR_TYPES = ['wild_success', 'driver', 'constraint', 'fact', 'assumption'] as const
export type FactorType = (typeof FACTOR_TYPES)[number]

export const PLACEMENTS = ['now', 'next', 'later'] as const
export type Placement = (typeof PLACEMENTS)[number]

export const NAMED_ACTIONS = [
  'upsert_factor',
  'upsert_action',
  'commit_action',
  'complete_action',
  'resolve_assumption',
  'set_call_prep',
  'log_decision',
  'upload_resource',
  'close_experiment',
] as const

export type NamedAction = (typeof NAMED_ACTIONS)[number]

export interface Actor {
  userId: string
  label: string
  viaAgent: boolean
}

export interface Member {
  id: string
  user_id: string | null
  email: string
  display_name: string
  status: 'pending' | 'active' | 'revoked'
  vd_only: boolean
  created_at: string
}

export interface Goal {
  id: number
  line1: string
  line2: string
  mission_name: string
  mission_description: string
  baseline_set: boolean
  baseline_set_at: string | null
  next_milestone: string
  version: number
  updated_at: string
}

export interface Factor {
  id: string
  factor_type: FactorType
  title: string
  detail: string
  status: 'active' | 'resolved'
  assumption_state: 'untested' | 'confirmed' | 'disproven' | null
  version: number
  sort_order: number
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
}

export interface Coa {
  id: string
  do_text: string
  in_order_to: string
  placement: Placement
  status: 'active' | 'shelved'
  close_out_why: string
  close_out_learned: string
  resource_needs: string
  version: number
  sort_order: number
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
}

export interface FactorLink {
  coa_id: string
  factor_id: string
}

export interface Commitment {
  id: string
  coa_id: string
  person_id: string | null
  week_start: string
  title: string
  status: 'open' | 'claimed' | 'done' | 'missed'
  note: string
  version: number
  created_by: string | null
  created_at: string
  updated_at: string
  claimed_at: string | null
  completed_at: string | null
}

export interface CallPrep {
  id: string
  person_id: string
  week_start: string
  read_text: string
  consider_text: string
  give_input_text: string
  do_text: string
  version: number
  updated_at: string
}

export interface Decision {
  id: string
  body: string
  status: 'open' | 'made'
  note: string
  version: number
  created_by: string | null
  decided_by: string | null
  created_at: string
  updated_at: string
}

export interface Resource {
  id: string
  title: string
  note: string
  kind: 'file' | 'link' | 'note'
  url: string
  storage_path: string
  content_type: string
  version: number
  created_by: string | null
  created_at: string
}

export interface LogEntry {
  id: string
  actor_user_id: string | null
  actor_label: string
  via_agent: boolean
  action: string
  summary: string
  entity_type: string | null
  entity_id: string | null
  created_at: string
}

export interface VdState {
  goal: Goal
  members: Member[]
  factors: Factor[]
  coas: Coa[]
  links: FactorLink[]
  commitments: Commitment[]
  call_prep: CallPrep[]
  decisions: Decision[]
  resources: Resource[]
  log: LogEntry[]
}

export interface Coverage {
  total: number
  accounted: number
  uncovered: Factor[]
  bare_constraints: Factor[]
}

export interface AgendaCommitment {
  commitment: Commitment
  coa: Coa | null
  factors: Factor[]
  person_name: string
}

export interface Agenda {
  review_week: string
  plan_week: string
  my_commitments: AgendaCommitment[]
  uncovered: Factor[]
  bare_constraints: Factor[]
  close_outs: Coa[]
  open_decisions: Decision[]
  next_coas: Coa[]
  later_coas: Coa[]
  proposed: AgendaCommitment[]
}
