'use client'

import type { CSSProperties, ReactNode } from 'react'
import { COLORS } from '@/lib/theme'

export const pageStyle: CSSProperties = {
  maxWidth: 1080,
  margin: '0 auto',
  padding: '8px 20px 80px',
}

export const h1Style: CSSProperties = {
  fontSize: 20,
  fontWeight: 700,
  margin: '18px 0 4px',
  color: COLORS.text,
}

export const sectionStyle: CSSProperties = { marginTop: 22 }

export const sectionTitleStyle: CSSProperties = {
  fontSize: 14,
  fontWeight: 700,
  color: COLORS.text,
  margin: '0 0 8px',
}

export const ledeStyle: CSSProperties = {
  fontSize: 13,
  color: COLORS.muted,
  margin: '0 0 16px',
  lineHeight: 1.45,
}

export const cardStyle: CSSProperties = {
  background: '#FFFFFF',
  border: '1px solid #E8E4DC',
  borderRadius: 12,
  padding: '12px 14px',
  boxShadow: '0 1px 2px rgba(45,42,38,0.04)',
}

export const inputStyle: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid #E8E4DC',
  fontSize: 13,
  fontFamily: 'inherit',
  color: COLORS.text,
  background: '#FFFFFF',
}

export const primaryButtonStyle: CSSProperties = {
  background: COLORS.primary,
  color: '#FFFFFF',
  border: 'none',
  borderRadius: 8,
  padding: '7px 12px',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'inherit',
}

export const quietButtonStyle: CSSProperties = {
  background: '#FFFFFF',
  color: COLORS.text,
  border: '1px solid #E8E4DC',
  borderRadius: 8,
  padding: '6px 10px',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'inherit',
}

export const textButtonStyle: CSSProperties = {
  background: 'none',
  border: 'none',
  padding: 0,
  color: COLORS.primary,
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'inherit',
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(45,42,38,0.28)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16, zIndex: 40,
      }}
    >
      <div
        role="dialog"
        aria-label={title}
        onClick={event => event.stopPropagation()}
        style={{
          width: 'min(520px, 100%)', background: '#FFFFFF', borderRadius: 16,
          border: '1px solid #E8E4DC', padding: '18px 18px 16px',
          boxShadow: '0 12px 40px rgba(45,42,38,0.12)', maxHeight: '90vh', overflow: 'auto',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</h2>
          <button type="button" onClick={onClose} style={textButtonStyle}>Close</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Pill({ children, color = COLORS.muted }: { children: ReactNode; color?: string }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', borderRadius: 999,
      border: `1px solid ${color}33`, background: `${color}12`, color,
      fontSize: 11, fontWeight: 600, padding: '2px 8px', marginRight: 6, marginTop: 4,
    }}>
      {children}
    </span>
  )
}
