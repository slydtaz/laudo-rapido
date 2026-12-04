'use client'

import { useT } from '@/lib/i18n/useT'

type EntregaPublicaProps = {
  cliente: string
  pdf: string
  nomeArquivo: string
}

export default function EntregaPublica({ cliente, pdf, nomeArquivo }: EntregaPublicaProps) {
  const t = useT()

  return (
    <main className="public-delivery-page">
      <header className="public-delivery-heading">
        <div className="space-y-2">
          <p className="eyebrow">{t('appNome')}</p>
          <h1>{t('relatorioTitulo')}</h1>
          <p className="public-delivery-subtitle">
            {t('relatorioSubtitulo')}{' '}
            <strong className="text-fg">{cliente || t('relatorioClienteDesconhecido')}</strong>.
          </p>
        </div>
        <a href={pdf} download={nomeArquivo} className="btn btn-primary public-delivery-download">
          ↓ {t('relatorioBaixar')}
        </a>
      </header>

      <section className="public-pdf-viewer-card">
        <iframe
          src={pdf}
          title={t('relatorioTitulo')}
          className="public-pdf-viewer"
        />
      </section>
    </main>
  )
}
