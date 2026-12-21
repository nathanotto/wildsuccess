import { resolveActor } from '@/lib/vd/actor'
import { prepareActionBody, runBoardAction } from '@/lib/vd/run-action'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const resolved = await resolveActor(request)
    if ('error' in resolved) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status })
    }
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Send JSON.' }, { status: 400 })
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Send a JSON object.' }, { status: 400 })
    }
    const action = await prepareActionBody(resolved.actor.userId, body as Record<string, unknown>)
    const result = await runBoardAction(resolved.actor, action)
    return NextResponse.json(result.body, { status: result.status })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not save.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
