import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Write } from './engine'
import type { Actor, VdState } from './types'

export function serviceClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    throw new Error('Supabase service role is not configured.')
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function must<T>(label: string, result: { data: T | null; error: { message: string } | null }): T {
  if (result.error || result.data == null) {
    throw new Error(result.error?.message || `${label} could not be read. Apply supabase/migrations/043_vd.sql.`)
  }
  return result.data
}

export async function loadState(sb: SupabaseClient): Promise<VdState> {
  const [goal, members, factors, coas, links, commitments, callPrep, decisions, resources, log] = await Promise.all([
    sb.from('vd_goal').select('*').eq('id', 1).maybeSingle(),
    sb.from('vd_members').select('id, user_id, email, display_name, status, vd_only, created_at').order('created_at'),
    sb.from('vd_factors').select('*').order('sort_order'),
    sb.from('vd_coas').select('*').order('sort_order'),
    sb.from('vd_coa_factor_links').select('coa_id, factor_id'),
    sb.from('vd_commitments').select('*').order('created_at'),
    sb.from('vd_call_prep').select('*'),
    sb.from('vd_decisions').select('*').order('created_at'),
    sb.from('vd_resources').select('*').order('created_at', { ascending: false }),
    sb.from('vd_log').select('*').order('created_at', { ascending: false }).limit(200),
  ])

  return {
    goal: must('Vote Daily goal', goal),
    members: members.data ?? [],
    factors: factors.data ?? [],
    coas: coas.data ?? [],
    links: links.data ?? [],
    commitments: (commitments.data ?? []).map(row => ({
      ...row,
      week_start: String(row.week_start).slice(0, 10),
    })),
    call_prep: (callPrep.data ?? []).map(row => ({
      ...row,
      week_start: String(row.week_start).slice(0, 10),
    })),
    decisions: decisions.data ?? [],
    resources: resources.data ?? [],
    log: log.data ?? [],
  }
}

async function versionedUpdate(
  sb: SupabaseClient,
  table: string,
  idColumn: string,
  id: string | number,
  expectedVersion: number,
  patch: Record<string, unknown>,
): Promise<{ ok: true } | { ok: false; item: unknown }> {
  const { data, error } = await sb
    .from(table)
    .update(patch)
    .eq(idColumn, id)
    .eq('version', expectedVersion)
    .select('*')
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) {
    const current = await sb.from(table).select('*').eq(idColumn, id).maybeSingle()
    return { ok: false, item: current.data }
  }
  return { ok: true }
}

export async function persistWrites(
  sb: SupabaseClient,
  writes: Write[],
): Promise<{ ok: true } | { ok: false; error: string; item: unknown }> {
  for (const write of writes) {
    if (write.kind === 'update_goal') {
      const saved = await versionedUpdate(sb, 'vd_goal', 'id', 1, write.expectedVersion, {
        line1: write.goal.line1,
        line2: write.goal.line2,
        mission_name: write.goal.mission_name,
        mission_description: write.goal.mission_description,
        baseline_set: write.goal.baseline_set,
        baseline_set_at: write.goal.baseline_set_at,
        next_milestone: write.goal.next_milestone,
        version: write.goal.version,
      })
      if (!saved.ok) return { ok: false, error: 'version_conflict', item: saved.item }
    } else if (write.kind === 'insert_factor') {
      const { error } = await sb.from('vd_factors').insert(write.factor)
      if (error) throw new Error(error.message)
    } else if (write.kind === 'delete_factor') {
      const current = await sb.from('vd_factors').select('*').eq('id', write.id).maybeSingle()
      if (current.error) throw new Error(current.error.message)
      if (!current.data || current.data.version !== write.expectedVersion) {
        return { ok: false, error: 'version_conflict', item: current.data }
      }
      const removed = await sb.from('vd_factors').delete().eq('id', write.id).eq('version', write.expectedVersion)
      if (removed.error) throw new Error(removed.error.message)
    } else if (write.kind === 'update_factor') {
      const saved = await versionedUpdate(sb, 'vd_factors', 'id', write.factor.id, write.expectedVersion, {
        factor_type: write.factor.factor_type,
        title: write.factor.title,
        detail: write.factor.detail,
        status: write.factor.status,
        assumption_state: write.factor.assumption_state,
        version: write.factor.version,
        sort_order: write.factor.sort_order,
        updated_by: write.factor.updated_by,
      })
      if (!saved.ok) return { ok: false, error: 'version_conflict', item: saved.item }
    } else if (write.kind === 'insert_coa') {
      const { error } = await sb.from('vd_coas').insert(write.coa)
      if (error) throw new Error(error.message)
    } else if (write.kind === 'update_coa') {
      const saved = await versionedUpdate(sb, 'vd_coas', 'id', write.coa.id, write.expectedVersion, {
        do_text: write.coa.do_text,
        in_order_to: write.coa.in_order_to,
        placement: write.coa.placement,
        status: write.coa.status,
        close_out_why: write.coa.close_out_why,
        close_out_learned: write.coa.close_out_learned,
        resource_needs: write.coa.resource_needs,
        version: write.coa.version,
        sort_order: write.coa.sort_order,
        updated_by: write.coa.updated_by,
      })
      if (!saved.ok) return { ok: false, error: 'version_conflict', item: saved.item }
    } else if (write.kind === 'set_links') {
      const removed = await sb.from('vd_coa_factor_links').delete().eq('coa_id', write.coa_id)
      if (removed.error) throw new Error(removed.error.message)
      if (write.factor_ids.length > 0) {
        const inserted = await sb.from('vd_coa_factor_links').insert(
          write.factor_ids.map(factorId => ({ coa_id: write.coa_id, factor_id: factorId })),
        )
        if (inserted.error) throw new Error(inserted.error.message)
      }
    } else if (write.kind === 'insert_commitment') {
      const { error } = await sb.from('vd_commitments').insert(write.commitment)
      if (error) throw new Error(error.message)
    } else if (write.kind === 'update_commitment') {
      const saved = await versionedUpdate(sb, 'vd_commitments', 'id', write.commitment.id, write.expectedVersion, {
        person_id: write.commitment.person_id,
        week_start: write.commitment.week_start,
        title: write.commitment.title,
        status: write.commitment.status,
        note: write.commitment.note,
        version: write.commitment.version,
        claimed_at: write.commitment.claimed_at,
        completed_at: write.commitment.completed_at,
      })
      if (!saved.ok) return { ok: false, error: 'version_conflict', item: saved.item }
    } else if (write.kind === 'insert_call_prep') {
      const { error } = await sb.from('vd_call_prep').insert(write.prep)
      if (error) throw new Error(error.message)
    } else if (write.kind === 'update_call_prep') {
      const saved = await versionedUpdate(sb, 'vd_call_prep', 'id', write.prep.id, write.expectedVersion, {
        read_text: write.prep.read_text,
        consider_text: write.prep.consider_text,
        give_input_text: write.prep.give_input_text,
        do_text: write.prep.do_text,
        version: write.prep.version,
      })
      if (!saved.ok) return { ok: false, error: 'version_conflict', item: saved.item }
    } else if (write.kind === 'insert_decision') {
      const { error } = await sb.from('vd_decisions').insert(write.decision)
      if (error) throw new Error(error.message)
    } else if (write.kind === 'update_decision') {
      const saved = await versionedUpdate(sb, 'vd_decisions', 'id', write.decision.id, write.expectedVersion, {
        body: write.decision.body,
        status: write.decision.status,
        note: write.decision.note,
        version: write.decision.version,
        decided_by: write.decision.decided_by,
      })
      if (!saved.ok) return { ok: false, error: 'version_conflict', item: saved.item }
    } else if (write.kind === 'insert_resource') {
      const { error } = await sb.from('vd_resources').insert(write.resource)
      if (error) throw new Error(error.message)
    } else if (write.kind === 'insert_log') {
      const { error } = await sb.from('vd_log').insert(write.entry)
      if (error) throw new Error(error.message)
    }
  }
  return { ok: true }
}

export async function writeLog(sb: SupabaseClient, actor: Actor, action: string, summary: string, entityId: string | null = null) {
  const { error } = await sb.from('vd_log').insert({
    actor_user_id: actor.userId,
    actor_label: actor.label,
    via_agent: actor.viaAgent,
    action,
    summary,
    entity_type: entityId ? 'member' : null,
    entity_id: entityId,
  })
  if (error) throw new Error(error.message)
}

export function safeFileName(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_').slice(0, 80)
  return cleaned || 'file'
}

export async function storeFile(
  sb: SupabaseClient,
  userId: string,
  bytes: Buffer,
  filename: string,
  contentType: string,
): Promise<string> {
  if (bytes.length > 15 * 1024 * 1024) {
    throw new Error('Files must be 15 MB or smaller.')
  }
  const path = `${userId}/${crypto.randomUUID()}-${safeFileName(filename)}`
  const { error } = await sb.storage.from('vd-resources').upload(path, bytes, {
    contentType: contentType || 'application/octet-stream',
    upsert: false,
  })
  if (error) throw new Error(error.message)
  return path
}
