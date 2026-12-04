'use client'

import Icon from '@/components/Icon'
import { useT } from '@/lib/i18n/useT'

export default function PaginaOffline() {
  const t = useT()

  return (
    <main className="state-page state-page-offline">
      <section className="state-card">
        <span className="state-icon state-icon-offline" aria-hidden="true">
          <Icon name="wifi-off" size={30} />
        </span>
        <div className="state-divider" />
        <h1 className="state-title">{t('offlineTitulo')}</h1>
        <p className="state-description">{t('offlineTexto')}</p>
      </section>
    </main>
  )
}
