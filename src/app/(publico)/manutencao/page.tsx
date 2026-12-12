'use client'

import Link from 'next/link'
import { useState } from 'react'

import Icon from '@/components/Icon'
import { useT } from '@/lib/i18n/useT'

export default function PaginaManutencao() {
  const t = useT()
  const [verificando, setVerificando] = useState(false)
  const [online, setOnline] = useState(false)

  async function verificar() {
    if (verificando) return
    setVerificando(true)
    try {
      const resposta = await fetch('/api/health', { cache: 'no-store' })
      const corpo = (await resposta.json().catch(() => ({}))) as { db?: string }
      setOnline(corpo.db === 'up')
    } catch {
      setOnline(false)
    } finally {
      setVerificando(false)
    }
  }

  return (
    <main className="state-page state-page-development">
      <section className="state-card">
        <span className="state-icon state-icon-development" aria-hidden="true">
          <Icon name="layers-3" size={30} />
        </span>
        <div className="state-divider" />
        <h1 className="state-title">{t('manutencaoTitulo')}</h1>
        <p className="state-description">{t('manutencaoTexto')}</p>

        <div className="dev-lock" role="note">
          <Icon name="wifi-off" size={17} />
          <span>{t('manutencaoAviso')}</span>
        </div>

        <span className="product-status product-status-warning">
          {verificando ? t('carregando') : t('manutencaoStatus')}
        </span>

        {online && (
          <p role="status" className="state-description">
            {t('dbOnlineTitulo')} {t('dbOnlineTexto')}
          </p>
        )}

        <div className="dev-actions">
          <button
            type="button"
            className="product-button product-button-primary"
            onClick={() => void verificar()}
            disabled={verificando}
          >
            <Icon name="refresh-cw" size={16} />
            {verificando ? t('carregando') : t('manutencaoRecarregar')}
          </button>
          <Link href="/" className="product-button">
            {t('manutencaoVoltar')}
          </Link>
        </div>
      </section>
    </main>
  )
}
