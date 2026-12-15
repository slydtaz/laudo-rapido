'use client'

import Link from 'next/link'
import { useState } from 'react'

import Icon from '@/components/Icon'
import { useT } from '@/lib/i18n/useT'

export default function PaginaManutencao() {
  const t = useT()
  const [verificando, setVerificando] = useState(false)
  const [ainda, setAinda] = useState(false)

  async function verificar() {
    if (verificando) return
    setVerificando(true)
    setAinda(false)
    try {
      const resposta = await fetch('/api/health', { cache: 'no-store' })
      const corpo = (await resposta.json().catch(() => ({}))) as { db?: string; status?: string }
      if (resposta.ok && corpo.db === 'up') {
        window.location.reload()
        return
      }
    } catch {
      // Sem rede: continua na tela de manutenção.
    } finally {
      setVerificando(false)
    }
    setAinda(true)
  }

  return (
    <main className="state-page state-page-development">
      <section className="state-card">
        <span className="state-icon state-icon-development" aria-hidden="true">
          <Icon name="clock-3" size={30} />
        </span>
        <p className="eyebrow">{t('manutencaoSiteSelo')}</p>
        <h1 className="state-title">{t('manutencaoSiteTitulo')}</h1>
        <p className="state-description">{t('manutencaoSiteTexto')}</p>

        <div className="dev-lock" role="note">
          <Icon name="wifi-off" size={17} />
          <span>{t('manutencaoSiteAviso')}</span>
        </div>

        {ainda && (
          <p role="status" className="state-description">
            {t('manutencaoSiteAinda')}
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
            {verificando ? t('carregando') : t('manutencaoSiteBotao')}
          </button>
          <Link href="/" className="product-button">
            {t('manutencaoVoltar')}
          </Link>
        </div>
      </section>
    </main>
  )
}
