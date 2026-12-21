import { resolveActor } from '@/lib/vd/actor'
import { runBoardAction } from '@/lib/vd/run-action'
import { serviceClient, storeFile } from '@/lib/vd/store'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const resolved = await resolveActor(request)
    if ('error' in resolved) return NextResponse.json({ error: resolved.error }, { status: resolved.status })
    const form = await request.formData()
    const file = form.get('file')
    const title = String(form.get('title') || '').trim()
    const note = String(form.get('note') || '').trim()
    if (!(file instanceof File)) return NextResponse.json({ error: 'Choose a file.' }, { status: 400 })
    if (!title) return NextResponse.json({ error: 'Give the file a title.' }, { status: 400 })
    const bytes = Buffer.from(await file.arrayBuffer())
    const storagePath = await storeFile(
      serviceClient(),
      resolved.actor.userId,
      bytes,
      file.name,
      file.type || 'application/octet-stream',
    )
    const result = await runBoardAction(resolved.actor, {
      action: 'upload_resource',
      kind: 'file',
      title,
      note,
      storage_path: storagePath,
      content_type: file.type || 'application/octet-stream',
    })
    return NextResponse.json(result.body, { status: result.status })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not upload the file.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
