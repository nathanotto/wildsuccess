'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { Agenda, Coverage, Resource, VdState } from '@/lib/vd/types'

export interface VdMe {
  userId: string
  displayName: string
  vdOnly: boolean
}

export interface Board extends Omit<VdState, 'resources'> {
  resources: (Resource & { download_path: string | null })[]
  coverage: Coverage
  agenda: Agenda
  weeks: { plan: string; review: string; timezone: string }
}

interface VdContextValue {
  me: VdMe
  state: Board | null
  loading: boolean
  notice: string
  setNotice: (value: string) => void
  reload: () => Promise<void>
  act: (body: Record<string, unknown>) => Promise<{ ok: boolean; data: Record<string, unknown> }>
}

const VdContext = createContext<VdContextValue | null>(null)

export function VdProvider({ me, children }: { me: VdMe; children: React.ReactNode }) {
  const [state, setState] = useState<Board | null>(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')

  const reload = useCallback(async () => {
    const res = await fetch('/api/vd/state')
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      setNotice(data.error || 'The board could not be loaded.')
      setLoading(false)
      return
    }
    setState(data as Board)
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch('/api/vd/state').then(async res => {
      const data = await res.json().catch(() => ({}))
      if (cancelled) return
      if (!res.ok) setNotice(data.error || 'The board could not be loaded.')
      else setState(data as Board)
      setLoading(false)
    }).catch(() => {
      if (!cancelled) {
        setNotice('The board could not be loaded.')
        setLoading(false)
      }
    })
    return () => { cancelled = true }
  }, [])

  const act = useCallback(async (body: Record<string, unknown>) => {
    const res = await fetch('/api/vd/actions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (res.status === 409) {
      setNotice('That changed while you were looking. The board is refreshed.')
      await reload()
      return { ok: false, data }
    }
    if (!res.ok) {
      setNotice(typeof data.error === 'string' ? data.error : 'That did not save.')
      return { ok: false, data }
    }
    await reload()
    return { ok: true, data }
  }, [reload])

  return (
    <VdContext.Provider value={{ me, state, loading, notice, setNotice, reload, act }}>
      {children}
    </VdContext.Provider>
  )
}

export function useVd() {
  const value = useContext(VdContext)
  if (!value) throw new Error('useVd must be used inside the Vote Daily workspace.')
  return value
}
