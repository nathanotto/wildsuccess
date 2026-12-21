import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Vote Daily · Wild Success',
  description: 'The Vote Daily collaboration workspace.',
}

export default function VdRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: '100vh', background: '#FAFAF7', color: '#2D2A26' }}>
      {children}
    </div>
  )
}
