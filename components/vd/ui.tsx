import type { CSSProperties } from 'react'

export const pageStyle: CSSProperties = {
  maxWidth: 720,
  margin: '0 auto',
  padding: '4px 20px 72px',
}

export const h1Style: CSSProperties = {
  fontSize: 16,
  fontWeight: 600,
  margin: '18px 0 4px',
  color: '#2D2A26',
}

export const ledeStyle: CSSProperties = {
  fontSize: 13,
  color: '#8A8578',
  margin: '0 0 18px',
  lineHeight: 1.45,
}

export const sectionStyle: CSSProperties = { marginTop: 26 }

export const sectionTitleStyle: CSSProperties = {
  fontSize: 13,
  fontWeight: 600,
  color: '#2D2A26',
  margin: '0 0 8px',
}

export const cardStyle: CSSProperties = {
  background: '#FFFFFF',
  border: '1px solid #F0EDE6',
  borderRadius: 12,
  padding: '12px 14px',
  marginBottom: 8,
}

export const inputStyle: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid #E8E4DC',
  fontSize: 13,
  fontFamily: 'inherit',
  color: '#2D2A26',
  background: '#FFFFFF',
}

export const primaryButtonStyle: CSSProperties = {
  background: '#B8552E',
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
  background: 'transparent',
  color: '#2D2A26',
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
  color: '#B8552E',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'inherit',
}

export const labelStyle: CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 600,
  color: '#2D2A26',
  marginBottom: 4,
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'block', marginBottom: 10 }}>
      <span style={labelStyle}>{label}</span>
      {children}
    </label>
  )
}
