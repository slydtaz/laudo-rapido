'use client'

import { useT } from '@/lib/i18n/useT'

export default function PaginaEmDesenvolvimento() {
  const t = useT()

  return (
    <main className="state-page state-page-development">
      <section className="state-card">
        <span className="state-icon state-icon-development" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9L12 3Z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
        </span>
        <div className="state-divider" />
        <h1 className="state-title">{t('desenvTitulo')}</h1>
        <p className="state-description">{t('desenvTexto')}</p>
      </section>
    </main>
  )
}
