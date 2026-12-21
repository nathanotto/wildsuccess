import { factorCoverage, weeklyAgenda } from '@/lib/vd/coverage'
import { renderBoardMarkdown } from '@/lib/vd/markdown'
import { resolveActor } from '@/lib/vd/actor'
import { loadState, serviceClient } from '@/lib/vd/store'
import { previousWeek, VD_TIMEZONE, weekStart } from '@/lib/vd/weeks'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const resolved = await resolveActor(request)
    if ('error' in resolved) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status })
    }
    const state = await loadState(serviceClient())
    const plan = weekStart(new Date())
    const review = previousWeek(plan)
    const format = request.nextUrl.searchParams.get('format')
    const accept = request.headers.get('accept') || ''
    if (format === 'md' || accept.includes('text/markdown')) {
      return new NextResponse(renderBoardMarkdown(state, plan, review), {
        headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
      })
    }
    return NextResponse.json({
      ...state,
      resources: state.resources.map(resource => ({
        ...resource,
        download_path: resource.kind === 'file' ? `/api/vd/resources/${resource.id}` : null,
      })),
      coverage: factorCoverage(state),
      agenda: weeklyAgenda(state, review, plan),
      weeks: { plan, review, timezone: VD_TIMEZONE },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not load the board.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
