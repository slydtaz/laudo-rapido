'use client'

import Link from 'next/link'

import Icon from '@/components/Icon'
import { useT } from '@/lib/i18n/useT'

type DocumentoLegal = 'privacidade' | 'termos' | 'cookies'

export default function NavegacaoDocumentosLegais({ atual }: { atual: DocumentoLegal }) {
  const t = useT()
  const documentos: Array<{ id: DocumentoLegal; href: string; label: string; icon: 'shield-check' | 'file-text' | 'cookie' }> = [
    { id: 'privacidade', href: '/privacidade', label: t('legalRodapePrivacidade'), icon: 'shield-check' },
    { id: 'termos', href: '/termos', label: t('legalRodapeTermos'), icon: 'file-text' },
    { id: 'cookies', href: '/cookies', label: t('legalRodapeCookies'), icon: 'cookie' },
  ]

  return (
    <nav aria-label={t('legalNavegacao')} className="legal-document-nav">
      {documentos.map((documento) => {
        const selecionado = documento.id === atual
        return (
          <Link
            key={documento.id}
            href={documento.href}
            aria-current={selecionado ? 'page' : undefined}
            className={selecionado ? 'legal-document-link is-active' : 'legal-document-link'}
          >
            <Icon name={documento.icon} size={16} />
            <span>{documento.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
