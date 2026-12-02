'use client'

import Icon from '@/components/Icon'
import { useT } from '@/lib/i18n/useT'

export default function PaginaEmDesenvolvimento() {
  const t = useT()

  return (
    <main className="state-page state-page-development">
      <section className="state-card">
        <span className="state-icon state-icon-development" aria-hidden="true">
          <Icon name="blocks" size={30} />
        </span>
        <div className="state-divider" />
        <h1 className="state-title">{t('desenvTitulo')}</h1>
        <p className="state-description">{t('desenvTexto')}</p>
      </section>
    </main>
  )
}
