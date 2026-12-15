import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import './admin.css'

export const metadata: Metadata = {
  title: 'Admin · LaudoRápido',
  robots: { index: false, follow: false, nocache: true },
}

export const dynamic = 'force-dynamic'

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className="admin-root">{children}</div>
}
