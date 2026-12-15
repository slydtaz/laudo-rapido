'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

import Icon from '@/components/Icon'
import MarcaLaudo from '@/components/MarcaLaudo'
import NavegacaoDocumentosLegais, { type DocumentoLegalId } from '@/components/NavegacaoDocumentosLegais'
import { DOCUMENTOS } from '@/lib/legal/conteudo'
import { useT } from '@/lib/i18n/useT'

const IDS: DocumentoLegalId[] = ['privacidade', 'termos', 'cookies']

function lerDocumentoDaUrl(): DocumentoLegalId {
  if (typeof window === 'undefined') return 'privacidade'
  const valor = new URLSearchParams(window.location.search).get('doc')
  return IDS.includes(valor as DocumentoLegalId) ? valor as DocumentoLegalId : 'privacidade'
}

export default function DocumentosLegais({
  logado = false,
  inicial = 'privacidade',
}: {
  logado?: boolean
  inicial?: DocumentoLegalId
}) {
  const t = useT()
  const [atual, setAtual] = useState<DocumentoLegalId>(inicial)
  const documento = DOCUMENTOS[atual]

  useEffect(() => {
    setAtual(lerDocumentoDaUrl())
    const sincronizar = () => setAtual(lerDocumentoDaUrl())
    window.addEventListener('popstate', sincronizar)
    return () => window.removeEventListener('popstate', sincronizar)
  }, [])

  const selecionar = useCallback((id: DocumentoLegalId) => {
    if (id === atual) return
    setAtual(id)
    const url = new URL(window.location.href)
    url.searchParams.set('doc', id)
    window.history.pushState({ documento: id }, '', url)
  }, [atual])

  return (
    <>
      <header className="legal-app-header">
        <div className="legal-app-brand">
          <span className="legal-app-brand-mark">
            <MarcaLaudo />
          </span>
          <span>{t('appNome')}</span>
        </div>
        {logado ? (
          <nav className="legal-app-links" aria-label={t('appNome')}>
            <Link href="/"><Icon name="layout-dashboard" size={14} />{t('dashboard')}</Link>
            <Link href="/visitas"><Icon name="history" size={14} />{t('historicoHome')}</Link>
            <Link href="/visitas/nova"><Icon name="plus" size={14} />{t('homeAcao')}</Link>
            <Link href="/planos"><Icon name="layers-3" size={14} />{t('planos')}</Link>
            <Link href="/conta"><Icon name="user-round" size={14} />{t('contaTitulo')}</Link>
            <Link href="/configuracoes"><Icon name="sliders-horizontal" size={14} />{t('configuracoes')}</Link>
          </nav>
        ) : (
          <nav className="legal-app-links" aria-label="Acesso">
            <Link href="/login"><Icon name="user-round" size={14} />Entrar</Link>
          </nav>
        )}
      </header>

      <main className="legal-page">
        <header className="legal-page-heading">
          <p className="eyebrow">{t('appNome')}</p>
          <h1>{documento.titulo}</h1>
          <p className="legal-effective-label">Vigência</p>
          <p className="legal-effective-date">{documento.vigencia}</p>
          <p className="legal-precedence-note">{documento.aviso}</p>
        </header>
        <NavegacaoDocumentosLegais atual={atual} aoSelecionar={selecionar} />
        <section
          id="legal-document-panel"
          role="tabpanel"
          aria-labelledby={`legal-tab-${atual}`}
          aria-live="polite"
          className="legal-document-content is-transitioning"
          key={atual}
        >
          {documento.secoes.map((secao) => (
            <article key={secao.titulo} className="legal-section-card">
              <h2>{secao.titulo}</h2>
              {secao.paragrafos.map((paragrafo) => (
                <p key={paragrafo} className="legal-section-paragraph">{paragrafo}</p>
              ))}
            </article>
          ))}
        </section>
      </main>
    </>
  )
}
