'use client'

import Icon from '@/components/Icon'
import { useT } from '@/lib/i18n/useT'

export type DocumentoLegalId = 'privacidade' | 'termos' | 'cookies'

export default function NavegacaoDocumentosLegais({
  atual,
  aoSelecionar,
}: {
  atual: DocumentoLegalId
  aoSelecionar: (id: DocumentoLegalId) => void
}) {
  const t = useT()
  const documentos: Array<{
    id: DocumentoLegalId
    label: string
    icon: 'shield-check' | 'file-text' | 'cookie'
  }> = [
    { id: 'privacidade', label: t('legalRodapePrivacidade'), icon: 'shield-check' },
    { id: 'termos', label: t('legalRodapeTermos'), icon: 'file-text' },
    { id: 'cookies', label: t('legalRodapeCookies'), icon: 'cookie' },
  ]
  const activeIndex = documentos.findIndex((documento) => documento.id === atual)

  return (
    <nav aria-label={t('legalNavegacao')} role="tablist" className="legal-document-nav" data-active-index={activeIndex}>
      {documentos.map((documento) => {
        const selecionado = documento.id === atual
        return (
          <button
            key={documento.id}
            type="button"
            role="tab"
            aria-selected={selecionado}
            aria-controls="legal-document-panel"
            className={selecionado ? 'legal-document-link is-active' : 'legal-document-link'}
            onClick={() => aoSelecionar(documento.id)}
          >
            <Icon name={documento.icon} size={16} />
            <span>{documento.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
