import { applyAction } from './engine'
import { serviceClient, loadState, persistWrites, storeFile } from './store'
import type { Actor } from './types'
import { previousWeek, weekStart } from './weeks'

export async function prepareActionBody(userId: string, action: Record<string, unknown>) {
  if (action.action !== 'upload_resource' || typeof action.content_base64 !== 'string') return action
  const bytes = Buffer.from(action.content_base64, 'base64')
  if (bytes.length === 0) throw new Error('The file was empty.')
  const sb = serviceClient()
  const storagePath = await storeFile(
    sb,
    userId,
    bytes,
    typeof action.filename === 'string' ? action.filename : 'file',
    typeof action.content_type === 'string' ? action.content_type : 'application/octet-stream',
  )
  const next: Record<string, unknown> = {
    ...action,
    kind: 'file',
    storage_path: storagePath,
    content_type: typeof action.content_type === 'string' ? action.content_type : 'application/octet-stream',
  }
  delete next.content_base64
  delete next.filename
  return next
}

export async function runBoardAction(actor: Actor, action: Record<string, unknown>) {
  const sb = serviceClient()
  const state = await loadState(sb)
  const planWeek = weekStart(new Date())
  const result = applyAction({
    state,
    actor,
    action,
    now: new Date(),
    newId: () => crypto.randomUUID(),
    planWeek,
    reviewWeek: previousWeek(planWeek),
  })
  if (!result.ok) {
    const body: Record<string, unknown> = { error: result.error }
    if (result.item !== undefined) body.item = result.item
    return { status: result.status, body }
  }
  const persisted = await persistWrites(sb, result.writes)
  if (!persisted.ok) {
    return { status: 409, body: { error: persisted.error, item: persisted.item } }
  }
  return { status: 200, body: result.response }
}
