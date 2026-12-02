'use client'

import { useT } from '@/lib/i18n/useT'

export default function PaginaOffline() {
  const t = useT()

  return (
    <main className="state-page state-page-offline">
      <section className="state-card">
        <span className="state-icon state-icon-offline" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 7v5h-5M4 17v-5h5" />
            <path d="M5.5 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.5-3" />
          </svg>
        </span>
        <div className="state-divider" />
        <h1 className="state-title">{t('offlineTitulo')}</h1>
        <p className="state-description">{t('offlineTexto')}</p>
      </section>
    </main>
  )
}
