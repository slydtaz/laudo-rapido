'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'

import Icon from '@/components/Icon'
import { useT } from '@/lib/i18n/useT'

type Evento = {
  id: string
  tipo: string
  titulo: string
  detalhe: string | null
  criadoEm: string
}

function formatarData(valor: string): string {
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return ''
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

/**
 * Central de notificações do shell. O feed vem da trilha de atividade da
 * organização; sem eventos, o painel mostra um estado vazio honesto.
 */
export default function NotificacoesMenu({ compacto = false }: { compacto?: boolean }) {
  const t = useT()
  const [aberto, setAberto] = useState(false)
  const [eventos, setEventos] = useState<Evento[]>([])
  const [carregando, setCarregando] = useState(false)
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

  useEffect(() => {
    if (!aberto) return
    let ativo = true
    setCarregando(true)

    fetch('/api/v1/organizacao/atividade?limite=5')
      .then((resposta) => (resposta.ok ? resposta.json() : Promise.reject(new Error('feed'))))
      .then((corpo: { eventos?: Evento[] }) => {
        if (ativo) setEventos(Array.isArray(corpo.eventos) ? corpo.eventos : [])
      })
      .catch(() => {
        if (ativo) setEventos([])
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })

    return () => {
      ativo = false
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

          {carregando ? (
            <div className="notificacoes-vazio">
              <p>Carregando atividade…</p>
            </div>
          ) : eventos.length === 0 ? (
            <div className="notificacoes-vazio">
              <span className="notificacoes-vazio-icone"><Icon name="check-circle" size={20} /></span>
              <p>{t('navSemNotificacoes')}</p>
              <small>
                Convites, laudos e concessões aparecem aqui assim que a organização registrar
                atividade.
              </small>
            </div>
          ) : (
            <ul className="notificacoes-lista">
              {eventos.map((evento) => (
                <li key={evento.id}>
                  <span className="notificacoes-lista-icone">
                    <Icon
                      name={
                        evento.tipo.startsWith('convite') || evento.tipo.startsWith('membro')
                          ? 'user-plus'
                          : evento.tipo.startsWith('permissao')
                            ? 'shield-check'
                            : 'file-text'
                      }
                      size={15}
                    />
                  </span>
                  <span className="notificacoes-lista-copia">
                    <strong>{evento.titulo}</strong>
                    <small>{evento.detalhe ?? evento.tipo}</small>
                  </span>
                  <time dateTime={evento.criadoEm}>{formatarData(evento.criadoEm)}</time>
                </li>
              ))}
            </ul>
          )}

          <Link href="/organizacao/atividade" className="notificacoes-link" onClick={() => setAberto(false)}>
            {t('navVerAtividade')}
            <Icon name="arrow-right" size={14} />
          </Link>
        </section>
      )}
    </div>
  )
}
