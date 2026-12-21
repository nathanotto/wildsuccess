'use client'

import { useState } from 'react'
import { formatWhen } from '@/lib/vd/weeks'
import { useVd } from './VdProvider'
import { cardStyle, h1Style, inputStyle, ledeStyle, pageStyle, primaryButtonStyle, quietButtonStyle, sectionTitleStyle } from './ui'

type Kind = 'link' | 'note' | 'file'

export default function ResourcesScreen() {
  const { state, loading, me } = useVd()
  const [kind, setKind] = useState<Kind>('link')

  if (loading || !state) {
    return <main style={pageStyle}><p style={ledeStyle}>Loading the board.</p></main>
  }

  return (
    <main style={pageStyle}>
      <h1 style={h1Style}>Resources</h1>
      <p style={ledeStyle}>Documents, notes, and links for the people on this workspace and their agents.</p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        {(['link', 'note', 'file'] as Kind[]).map(item => (
          <button
            key={item}
            type="button"
            onClick={() => setKind(item)}
            style={{
              ...quietButtonStyle,
              borderColor: kind === item ? '#B8552E' : '#E8E4DC',
              color: kind === item ? '#B8552E' : '#2D2A26',
            }}
          >
            {item === 'link' ? 'Link' : item === 'note' ? 'Note' : 'File'}
          </button>
        ))}
      </div>
      {kind === 'file' ? <FileForm /> : <TextForm kind={kind} />}

      <h2 style={{ ...sectionTitleStyle, marginTop: 22 }}>On the board</h2>
      {state.resources.length === 0 && <p style={ledeStyle}>Nothing here yet.</p>}
      {state.resources.map(resource => {
        const who = state.members.find(member => member.user_id === resource.created_by)?.display_name || 'Someone'
        const href = resource.kind === 'file' ? resource.download_path : resource.url
        return (
          <article key={resource.id} style={cardStyle}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>
              {href ? <a href={href} style={{ color: '#2D2A26' }}>{resource.title}</a> : resource.title}
            </div>
            {resource.note && <div style={{ fontSize: 13, marginTop: 4 }}>{resource.note}</div>}
            <div style={{ fontSize: 12, color: '#8A8578', marginTop: 4 }}>
              {resource.kind} · {who} · {formatWhen(resource.created_at)}
            </div>
          </article>
        )
      })}
      <p style={{ ...ledeStyle, marginTop: 8 }}>Signed in as {me.displayName}. Agents read these through the board API.</p>
    </main>
  )
}

function TextForm({ kind }: { kind: 'link' | 'note' }) {
  const { act, setNotice } = useVd()
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [url, setUrl] = useState('')
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    const result = await act({ action: 'upload_resource', kind, title, note, url })
    setSaving(false)
    if (result.ok) {
      setTitle('')
      setNote('')
      setUrl('')
      setNotice(kind === 'link' ? 'Link added. People and agents can read it.' : 'Note added. People and agents can read it.')
    }
  }

  return (
    <div style={cardStyle}>
      <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title" aria-label="Title" style={{ ...inputStyle, marginBottom: 8 }} />
      {kind === 'link' && (
        <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://" aria-label="URL" style={{ ...inputStyle, marginBottom: 8 }} />
      )}
      <textarea value={note} onChange={e => setNote(e.target.value)} placeholder={kind === 'note' ? 'The note' : 'Optional note'} aria-label="Note" rows={3} style={{ ...inputStyle, resize: 'vertical', marginBottom: 8 }} />
      <button type="button" style={primaryButtonStyle} disabled={saving || !title.trim() || (kind === 'note' && !note.trim()) || (kind === 'link' && !url.trim())} onClick={save}>
        {saving ? 'Saving…' : kind === 'link' ? 'Add link' : 'Add note'}
      </button>
    </div>
  )
}

function FileForm() {
  const { setNotice, reload } = useVd()
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  async function upload() {
    if (!file) return
    const body = new FormData()
    body.set('title', title)
    body.set('note', note)
    body.set('file', file)
    setSaving(true)
    const res = await fetch('/api/vd/resources/upload', { method: 'POST', body })
    const data = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok) {
      setNotice(data.error || 'The file did not upload.')
      return
    }
    setTitle('')
    setNote('')
    setFile(null)
    await reload()
    setNotice('File added to the private workspace. People and agents can read it.')
  }

  return (
    <div style={cardStyle}>
      <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title" aria-label="Title" style={{ ...inputStyle, marginBottom: 8 }} />
      <textarea value={note} onChange={e => setNote(e.target.value)} placeholder="Optional note" aria-label="Note" rows={2} style={{ ...inputStyle, resize: 'vertical', marginBottom: 8 }} />
      <input type="file" onChange={e => setFile(e.target.files?.[0] ?? null)} aria-label="File" style={{ fontSize: 13, marginBottom: 8 }} />
      <div>
        <button type="button" style={primaryButtonStyle} disabled={saving || !file || !title.trim()} onClick={upload}>
          {saving ? 'Uploading…' : 'Upload'}
        </button>
      </div>
    </div>
  )
}
