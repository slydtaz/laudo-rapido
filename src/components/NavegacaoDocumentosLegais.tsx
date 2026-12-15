'use client'

import { useRef, type KeyboardEvent } from 'react'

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
  const botoes = useRef<Array<HTMLButtonElement | null>>([])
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

  function aoTeclar(evento: KeyboardEvent<HTMLButtonElement>, indice: number) {
    const teclas = ['ArrowRight', 'ArrowLeft', 'Home', 'End']
    if (!teclas.includes(evento.key)) return
    evento.preventDefault()

    let proximo = indice
    if (evento.key === 'ArrowRight') proximo = (indice + 1) % documentos.length
    if (evento.key === 'ArrowLeft') proximo = (indice - 1 + documentos.length) % documentos.length
    if (evento.key === 'Home') proximo = 0
    if (evento.key === 'End') proximo = documentos.length - 1

    aoSelecionar(documentos[proximo].id)
    botoes.current[proximo]?.focus()
  }

  return (
    <nav
      aria-label={t('legalNavegacao')}
      aria-orientation="horizontal"
      role="tablist"
      className="legal-document-nav"
      data-active-index={activeIndex}
    >
      {documentos.map((documento, indice) => {
        const selecionado = documento.id === atual
        return (
          <button
            key={documento.id}
            ref={(elemento) => {
              botoes.current[indice] = elemento
            }}
            type="button"
            role="tab"
            id={`legal-tab-${documento.id}`}
            aria-selected={selecionado}
            aria-controls="legal-document-panel"
            tabIndex={selecionado ? 0 : -1}
            className={selecionado ? 'legal-document-link is-active' : 'legal-document-link'}
            onClick={() => aoSelecionar(documento.id)}
            onKeyDown={(evento) => aoTeclar(evento, indice)}
          >
            <Icon name={documento.icon} size={16} />
            <span>{documento.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
