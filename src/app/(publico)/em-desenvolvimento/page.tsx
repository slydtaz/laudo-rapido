'use client'

import Image from 'next/image'

import Icon from '@/components/Icon'
import { useT } from '@/lib/i18n/useT'

export default function PaginaEmDesenvolvimento() {
  const t = useT()

  const passos = [
    { titulo: t('desenvPasso1Titulo'), texto: t('desenvPasso1Texto') },
    { titulo: t('desenvPasso2Titulo'), texto: t('desenvPasso2Texto') },
    { titulo: t('desenvPasso3Titulo'), texto: t('desenvPasso3Texto') },
  ]

  return (
    <main className="dev-page">
      <section className="dev-shell" aria-labelledby="dev-title">
        <header className="dev-brand">
          <span className="dev-brand-mark" aria-hidden="true">
            <Image
              src="/brand/laudo-rapido-icon.webp"
              alt=""
              width={52}
              height={52}
              priority
            />
          </span>
          <span className="dev-brand-copy">
            <strong>{t('appNome')}</strong>
            <small>{t('homeEyebrow')}</small>
          </span>
          <span className="dev-status">
            <i aria-hidden="true" />
            {t('desenvStatus')}
          </span>
        </header>

        <div className="dev-grid">
          <section className="dev-copy">
            <p className="dev-eyebrow">{t('desenvEyebrow')}</p>
            <h1 id="dev-title">{t('desenvTitulo')}</h1>
            <p className="dev-text">{t('desenvTexto')}</p>

            <p className="dev-lock">
              <Icon name="lock-keyhole" size={17} />
              <span>{t('desenvAviso')}</span>
            </p>

            <button
              type="button"
              className="product-button product-button-primary dev-retry"
              onClick={() => window.location.reload()}
            >
              <Icon name="refresh-cw" size={16} />
              {t('desenvRecarregar')}
            </button>

            <p className="dev-foot">{t('desenvRodape')}</p>
          </section>

          <aside className="dev-panel" aria-label={t('desenvStatus')}>
            <div className="dev-panel-head">
              <span>{t('desenvStatus')}</span>
              <Icon name="sparkles" size={18} />
            </div>

            <ol className="dev-steps">
              {passos.map((passo, indice) => (
                <li key={passo.titulo}>
                  <span className="dev-step-number" aria-hidden="true">
                    {String(indice + 1).padStart(2, '0')}
                  </span>
                  <span>
                    <strong>{passo.titulo}</strong>
                    <small>{passo.texto}</small>
                  </span>
                </li>
              ))}
            </ol>

            <p className="dev-panel-note">
              <Icon name="shield-check" size={16} />
              <span>{t('desenvAviso')}</span>
            </p>
          </aside>
        </div>
      </section>
    </main>
  )
}
