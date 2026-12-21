import { notFound } from 'next/navigation'
import PreviewApp from '@/components/vd/PreviewApp'
import { previewBoard } from '@/lib/vd/fixture'

export const dynamic = 'force-dynamic'

export default async function PreviewPage({ searchParams }: { searchParams: Promise<{ screen?: string }> }) {
  if (process.env.VD_UI_PREVIEW !== '1') notFound()
  const { screen } = await searchParams
  return <PreviewApp screen={screen || 'action'} board={previewBoard()} />
}
