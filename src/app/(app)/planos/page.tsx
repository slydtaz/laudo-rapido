'use client'

import Link from 'next/link'

import Icon from '@/components/Icon'
import { useT } from '@/lib/i18n/useT'
import { CATALOGO_PLANOS } from '@/lib/saas/planos'
import { usePlano } from '@/lib/saas/usePlano'

/**
 * A contratação de planos pagos ainda não está disponível. A tela fica
 * bloqueada por um card informativo, sem preços, checkout ou pedido de plano.
 */
export default function PlanosPage() {
  const t = useT()
  const { dados, carregando } = usePlano()
  const planoAtual = dados?.plano.id ?? null
  const nomeAtual = CATALOGO_PLANOS.find((plano) => plano.id === planoAtual)?.nome

  return (
    <main className="plans-page">
      <header className="plans-page-heading">
        <div>
          <p className="eyebrow">{t('appNome')}</p>
          <h1>{t('planosTitulo')}</h1>
          <p>{t('planosSubtitulo')}</p>
        </div>
      </header>

      <section className="plans-blocked" aria-labelledby="planos-em-breve-titulo">
        <span className="plans-blocked-icon" aria-hidden="true">
          <Icon name="lock-keyhole" size={26} />
        </span>
        <p className="plans-card-kicker">{t('planosEmBreveSelo')}</p>
        <h2 id="planos-em-breve-titulo">{t('planosEmBreveTitulo')}</h2>
        <p className="plans-blocked-text">{t('planosEmBreveTexto')}</p>
        <p className="plans-blocked-text">{t('planosEmBreveGratuito')}</p>
        {!carregando && nomeAtual && (
          <p className="plans-blocked-current">
            {t('planosEmBreveAtual', { plano: t(nomeAtual) })}
          </p>
        )}
        <Link href="/" className="btn btn-primary plans-blocked-back">
          {t('planosEmBreveVoltar')}
        </Link>
      </section>
    </main>
  )
}
