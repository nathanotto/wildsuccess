'use client'

import { useState } from 'react'
import { formatWhen } from '@/lib/vd/weeks'
import { COLORS } from '@/lib/theme'
import { useVd } from './VdProvider'
import { cardStyle, inputStyle, pageStyle, primaryButtonStyle, quietButtonStyle } from './ui'

export default function ResourcesScreen() {
  const { state, loading, act, reload, setNotice } = useVd()
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  const [file, setFile] = useState<File | null>(null)

  if (loading || !state) return <main style={pageStyle}><p style={{ fontSize: 13, color: COLORS.muted }}>Loading…</p></main>

  async function addLink() {
    if (!title.trim() || !url.trim()) return
    const result = await act({ action: 'upload_resource', kind: 'link', title, url, note })
    if (result.ok) { setTitle(''); setUrl(''); setNote('') }
  }

  async function addNote() {
    if (!title.trim() || !note.trim()) return
    const result = await act({ action: 'upload_resource', kind: 'note', title, note })
    if (result.ok) { setTitle(''); setNote('') }
  }

  async function upload() {
    if (!file || !title.trim()) return
    const body = new FormData()
    body.set('title', title)
    body.set('note', note)
    body.set('file', file)
    const res = await fetch('/api/vd/resources/upload', { method: 'POST', body })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) { setNotice(data.error || 'The file did not upload.'); return }
    setTitle(''); setNote(''); setFile(null)
    await reload()
  }

  return (
    <main style={pageStyle}>
      <h1 style={{ fontSize: 20, fontWeight: 700, margin: '16px 0 12px' }}>Resources</h1>
      <div style={{ ...cardStyle, display: 'grid', gap: 8, marginBottom: 16 }}>
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title" aria-label="Title" style={inputStyle} />
        <input value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addLink() }} placeholder="https://" aria-label="Link" style={inputStyle} />
        <input value={note} onChange={e => setNote(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { if (url.trim()) addLink(); else addNote() } }} placeholder="Note" aria-label="Note" style={inputStyle} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" style={primaryButtonStyle} onClick={addLink}>Add link</button>
          <button type="button" style={quietButtonStyle} onClick={addNote}>Add note</button>
          <input type="file" onChange={e => setFile(e.target.files?.[0] ?? null)} aria-label="File" style={{ fontSize: 13 }} />
          <button type="button" style={quietButtonStyle} onClick={upload} disabled={!file}>Upload</button>
        </div>
      </div>
      {state.resources.map(resource => {
        const who = state.members.find(member => member.user_id === resource.created_by)?.display_name
        const href = resource.kind === 'file' ? resource.download_path : resource.url
        return (
          <article key={resource.id} style={{ ...cardStyle, marginBottom: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{href ? <a href={href} style={{ color: COLORS.text }}>{resource.title}</a> : resource.title}</div>
            {resource.note && <div style={{ fontSize: 13, marginTop: 3 }}>{resource.note}</div>}
            <div style={{ fontSize: 12, color: COLORS.muted, marginTop: 3 }}>{who} · {formatWhen(resource.created_at)}</div>
          </article>
        )
      })}
    </main>
  )
}
