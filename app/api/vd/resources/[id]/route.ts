import { resolveActor } from '@/lib/vd/actor'
import { safeFileName, serviceClient } from '@/lib/vd/store'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolved = await resolveActor(request)
    if ('error' in resolved) return NextResponse.json({ error: resolved.error }, { status: resolved.status })
    const { id } = await params
    const sb = serviceClient()
    const { data: resource, error } = await sb.from('vd_resources').select('*').eq('id', id).maybeSingle()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (!resource) return NextResponse.json({ error: 'Resource not found.' }, { status: 404 })
    if (resource.kind === 'link' && resource.url) {
      let target: URL
      try {
        target = new URL(resource.url)
      } catch {
        return NextResponse.json({ error: 'This link cannot be opened.' }, { status: 400 })
      }
      if (target.protocol !== 'http:' && target.protocol !== 'https:') {
        return NextResponse.json({ error: 'This link cannot be opened.' }, { status: 400 })
      }
      return NextResponse.redirect(target)
    }
    if (!resource.storage_path) return NextResponse.json({ error: 'This resource has no file.' }, { status: 404 })
    const downloaded = await sb.storage.from('vd-resources').download(resource.storage_path)
    if (downloaded.error || !downloaded.data) {
      return NextResponse.json({ error: downloaded.error?.message || 'Could not read the file.' }, { status: 500 })
    }
    const bytes = new Uint8Array(await downloaded.data.arrayBuffer())
    const filename = safeFileName(resource.storage_path.split('/').pop() || resource.title)
    return new NextResponse(bytes, {
      headers: {
        'Content-Type': resource.content_type || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not read the file.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
