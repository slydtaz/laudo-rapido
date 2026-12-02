'use client'

import Link from 'next/link'

import { useConfiguracao } from '@/components/ProvedorConfiguracao'
import type { ChaveTexto } from '@/lib/i18n/dicionario'
import { useT } from '@/lib/i18n/useT'
import { CATALOGO_PLANOS, ID_CONFIG_POR_PLANO, textoPlano } from '@/lib/saas/planos'

const FAQ: Array<[ChaveTexto, ChaveTexto]> = [
  ['planosFaq1P', 'planosFaq1R'],
  ['planosFaq2P', 'planosFaq2R'],
  ['planosFaq3P', 'planosFaq3R'],
]

export default function PlanosPage() {
  const t = useT()
  const { configuracao } = useConfiguracao()

  return (
    <main className="plans-page">
      <header className="plans-page-heading">
        <div>
          <p className="eyebrow">{t('appNome')}</p>
          <h1>{t('planosTitulo')}</h1>
          <p>{t('planosSubtitulo')}</p>
        </div>
        <Link href="/" className="btn btn-ghost plans-home-link">{t('voltarInicio')}</Link>
      </header>

      <div className="plans-reference-note" role="note">
        <span aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5m0-8h.01" />
          </svg>
        </span>
        <p>{t('planosAviso')}</p>
      </div>

      <section className="plans-grid" aria-label={t('planosTitulo')}>
        {CATALOGO_PLANOS.map((plano, indice) => {
          const sobreposicao = configuracao?.planos?.find(
            (item) => item.id === ID_CONFIG_POR_PLANO[plano.id],
          )
          return (
            <article
              key={plano.id}
              className={plano.destaque ? 'plans-card is-featured' : 'plans-card'}
            >
              {plano.destaque && <span className="plans-ribbon">{t('planoMais')}</span>}
              <div className="plans-card-top">
                <p className="plans-card-kicker">{t('planosTitulo')}</p>
                <h2>{textoPlano(plano, 'nome', sobreposicao, t)}</h2>
                <p className="plans-description">{textoPlano(plano, 'dica', sobreposicao, t)}</p>
              </div>
              <div className="plans-price">
                <strong>{t(plano.preco)}</strong>
                {!plano.semPeriodo && <span>{t('planoPorMes')}</span>}
              </div>
              <div className="plans-included-label">{plano.id === 'gratuito' ? t('planosIncluido') : t('planosIncluiMais')}</div>
              <ul className="plans-features">
                {textoPlano(plano, 'itens', sobreposicao, t).split(';').filter(Boolean).map((item) => (
                  <li key={item}>
                    <span aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m5 12 4 4L19 6" />
                      </svg>
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
              <Link
                href="/login"
                className={plano.destaque ? 'btn btn-primary plans-cta' : 'btn btn-soft plans-cta'}
              >
                {t('planosCta')}
              </Link>
            </article>
          )
        })}
      </section>

      <section className="plans-faq-card">
        <div className="plans-faq-heading">
          <p className="plans-card-kicker">{t('planosTitulo')}</p>
          <h2>{t('planosFaq')}</h2>
        </div>
        <div className="plans-faq-list">
          {FAQ.map(([pergunta, resposta]) => (
            <details key={pergunta}>
              <summary>{t(pergunta)}<span aria-hidden="true">+</span></summary>
              <p>{t(resposta)}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="plans-footer-links">
        <Link href="/termos" className="link">{t('legalRodapeTermos')}</Link>
        <Link href="/privacidade" className="link">{t('legalRodapePrivacidade')}</Link>
      </footer>
    </main>
  )
