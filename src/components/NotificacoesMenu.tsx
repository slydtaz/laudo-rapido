'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'

import Icon from '@/components/Icon'
import { useT } from '@/lib/i18n/useT'

/**
 * Central de notificações do shell. Ainda não existe feed real no backend,
 * então o painel mostra um estado vazio honesto em vez de alertas fictícios.
 */
export default function NotificacoesMenu({ compacto = false }: { compacto?: boolean }) {
  const t = useT()
  const [aberto, setAberto] = useState(false)
  const painelId = useId()
  const raizRef = useRef<HTMLDivElement>(null)
  const botaoRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!aberto) return

    function aoClicarFora(evento: PointerEvent) {
      const alvo = evento.target
      if (alvo instanceof Element && !alvo.closest('[data-notificacoes]')) {
        setAberto(false)
      }
    }

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key !== 'Escape') return
      setAberto(false)
      botaoRef.current?.focus()
    }

    document.addEventListener('pointerdown', aoClicarFora)
    document.addEventListener('keydown', aoTeclar)
    return () => {
      document.removeEventListener('pointerdown', aoClicarFora)
      document.removeEventListener('keydown', aoTeclar)
    }
  }, [aberto])

  return (
    <div className="notificacoes" data-notificacoes ref={raizRef}>
      <button
        ref={botaoRef}
        type="button"
        className={compacto ? 'app-control-button notificacoes-trigger is-compact' : 'app-control-button notificacoes-trigger'}
        aria-label={t('navNotificacoes')}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls={painelId}
        title={t('navNotificacoes')}
        onClick={() => setAberto((valor) => !valor)}
      >
        <Icon name="bell" size={18} />
      </button>

      {aberto && (
        <section
          id={painelId}
          className="notificacoes-painel"
          role="dialog"
          aria-label={t('navNotificacoes')}
        >
          <header className="notificacoes-cabecalho">
            <div>
              <strong>{t('navNotificacoes')}</strong>
              <small>{t('navOrganizacaoAtiva')}</small>
            </div>
            <button
              type="button"
              className="notificacoes-fechar"
              aria-label="Fechar"
              onClick={() => {
                setAberto(false)
                botaoRef.current?.focus()
              }}
            >
              <Icon name="x" size={15} />
            </button>
          </header>

          <div className="notificacoes-vazio">
            <span className="notificacoes-vazio-icone"><Icon name="check-circle" size={20} /></span>
            <p>{t('navSemNotificacoes')}</p>
            <small>
              Avisos de convites, revisão e compartilhamento aparecerão aqui quando o backend de
              atividade estiver conectado.
            </small>
          </div>

          <Link href="/organizacao/atividade" className="notificacoes-link" onClick={() => setAberto(false)}>
            {t('navVerAtividade')}
            <Icon name="arrow-right" size={14} />
          </Link>
        </section>
      )}
    </div>
  )
}
