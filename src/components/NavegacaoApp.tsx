'use client'

import Link from 'next/link'
import Icon, { type IconName } from '@/components/Icon'
import { usePathname } from 'next/navigation'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { usePreferencias } from '@/components/ProvedorPreferencias'
import { IDIOMAS, type Idioma, type Movimento, type Tema } from '@/lib/config/preferencias'
import { useT } from '@/lib/i18n/useT'
import { rotaMaisEspecifica } from '@/lib/navegacao/rota-ativa'

type IconeNome = 'nova' | 'historico' | 'configuracoes' | 'conta' | 'planos'
type Controle = 'tema' | 'efeitos' | 'idioma'
type PerfilMenu = { nome: string; empresa: string }

const ICONES: Record<IconeNome, ReactNode> = {
  nova: <path d="M12 5v14M5 12h14" />,
  historico: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  configuracoes: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  conta: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.8-3.2 3.1-4.8 7-4.8s6.2 1.6 7 4.8" /></>,
  planos: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.8 7.5 4.3 7.5-4.3M12 12.1V21" /></>,
}

function Icone({ nome, tamanho = 17 }: { nome: IconeNome; tamanho?: number }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONES[nome]}
    </svg>
  )
}

function IconeControle({ nome }: { nome: Controle }) {
  const comum = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  }

  if (nome === 'tema') {
    return <svg {...comum}><path d="M20.5 15.2A8.5 8.5 0 0 1 8.8 3.5 8.5 8.5 0 1 0 20.5 15.2Z" /></svg>
  }
  if (nome === 'efeitos') {
    return <svg {...comum}><path d="m12 3 1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3Z" /><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" /></svg>
  }
  return <svg {...comum}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg>
}

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean).slice(0, 2)
  return partes.map((parte) => parte[0]?.toLocaleUpperCase('pt-BR') ?? '').join('') || 'LR'
}

export default function NavegacaoApp({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const t = useT()
  const { preferencias, atualizar } = usePreferencias()
  const [aberto, setAberto] = useState<Controle | null>(null)
  const [perfil, setPerfil] = useState<PerfilMenu | null>(null)
  const shellRef = useRef<HTMLDivElement>(null)

  const itens = useMemo(() => [
    { href: '/visitas/nova', rotulo: t('homeAcao'), icone: 'nova' as const, titulo: t('visitaTitulo') },
    { href: '/visitas', rotulo: t('historicoHome'), icone: 'historico' as const, titulo: t('historicoTitulo') },
    { href: '/configuracoes', rotulo: t('configuracoes'), icone: 'configuracoes' as const, titulo: t('configTitulo') },
    { href: '/conta', rotulo: t('contaTitulo'), icone: 'conta' as const, titulo: t('contaTitulo') },
    { href: '/planos', rotulo: t('planos'), icone: 'planos' as const, titulo: t('planosTitulo') },
  ], [t])

  const rotaAtiva = rotaMaisEspecifica(pathname, itens.map((item) => item.href))
  const itemAtivo = itens.find((item) => item.href === rotaAtiva)
  const tituloAtual = pathname === '/' ? t('homeTitulo') : itemAtivo?.titulo ?? t('appNome')
  const nomePerfil = perfil?.nome?.trim() || t('contaTitulo')
  const empresaPerfil = perfil?.empresa?.trim() || t('appNome')

  useEffect(() => {
    const controller = new AbortController()
    void fetch('/api/v1/conta', { signal: controller.signal })
      .then(async (resposta) => {
        if (!resposta.ok) return null
        return (await resposta.json()) as Partial<PerfilMenu>
      })
      .then((dados) => {
        if (!dados || controller.signal.aborted) return
        setPerfil({
          nome: typeof dados.nome === 'string' ? dados.nome : '',
          empresa: typeof dados.empresa === 'string' ? dados.empresa : '',
        })
      })
      .catch(() => {
        // A navegação permanece funcional mesmo quando o perfil não puder ser lido.
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    function aoClicarFora(evento: PointerEvent) {
      const alvo = evento.target
      if (alvo instanceof Element && !alvo.closest('[data-app-controls]')) {
        setAberto(null)
      }
    }
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') setAberto(null)
    }
    document.addEventListener('pointerdown', aoClicarFora)
    document.addEventListener('keydown', aoTeclar)
    return () => {
      document.removeEventListener('pointerdown', aoClicarFora)
      document.removeEventListener('keydown', aoTeclar)
    }
  }, [])

  const temas: Array<{ value: Tema; label: string }> = [
    { value: 'claro', label: t('configTemaClaro') },
    { value: 'escuro', label: t('configTemaEscuro') },
    { value: 'sistema', label: t('configTemaSistema') },
  ]
  const movimentos: Array<{ value: Movimento; label: string }> = [
    { value: 'completo', label: t('configMovimentoCompleto') },
    { value: 'reduzido', label: t('configMovimentoReduzido') },
  ]

  function controles() {
    const grupos: Array<{
      id: Controle
      label: string
      opcoes: Array<{ value: string; label: string }>
      selecionado: string
      escolher: (valor: string) => void
    }> = [
      {
        id: 'tema',
        label: t('tema'),
        opcoes: temas,
        selecionado: preferencias.tema,
        escolher: (valor) => atualizar({ tema: valor as Tema }),
      },
      {
        id: 'efeitos',
        label: t('movimento'),
        opcoes: movimentos,
        selecionado: preferencias.movimento,
        escolher: (valor) => atualizar({ movimento: valor as Movimento }),
      },
      {
        id: 'idioma',
        label: t('idioma'),
        opcoes: IDIOMAS.map((idioma) => ({ value: idioma.codigo, label: idioma.nome })),
        selecionado: preferencias.idioma,
        escolher: (valor) => atualizar({ idioma: valor as Idioma }),
      },
    ]

    return (
      <div className="app-controls" data-app-controls>
        {grupos.map((grupo) => {
          const expandido = aberto === grupo.id
          return (
            <div className="app-control" key={grupo.id}>
              <button
                type="button"
                className="app-control-button"
                aria-label={grupo.label}
                aria-haspopup="true"
                aria-expanded={expandido}
                aria-controls={`app-menu-${grupo.id}`}
                title={grupo.label}
                onClick={() => setAberto((atual) => atual === grupo.id ? null : grupo.id)}
              >
                <IconeControle nome={grupo.id} />
              </button>
              {expandido && (
                <div
                  id={`app-menu-${grupo.id}`}
                  className="app-control-menu"
                  role="group"
                  aria-label={grupo.label}
                >
                  <p className="app-control-menu-title">{grupo.label}</p>
                  {grupo.opcoes.map((opcao) => {
                    const selecionado = grupo.selecionado === opcao.value
                    return (
                      <button
                        type="button"
                        key={opcao.value}
                        className={selecionado ? 'app-control-option is-selected' : 'app-control-option'}
                        aria-pressed={selecionado}
                        onClick={() => {
                          grupo.escolher(opcao.value)
                          setAberto(null)
                        }}
                      >
                        <span>{opcao.label}</span>
                        {selecionado && <span className="app-control-check" aria-hidden="true">✓</span>}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    )
  }

  function marca() {
    return (
      <Link
        href="/"
        className="app-brand"
        aria-label={t('voltarInicio')}
        aria-current={pathname === '/' ? 'page' : undefined}
      >
        <span className="app-brand-mark" aria-hidden="true">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 3.8h7l4 4V20a1.3 1.3 0 0 1-1.3 1.3H7.3A1.3 1.3 0 0 1 6 20V5.1a1.3 1.3 0 0 1 1-1.3Z" />
            <path d="M14 4v4h4M9 14l2 2 4-4" />
          </svg>
        </span>
        <span className="app-brand-copy">
          <strong>{t('appNome')}</strong>
          <small>{t('homeEyebrow')}</small>
        </span>
      </Link>
    )
  }

  function navegacao(mobile = false) {
    return (
      <nav className={mobile ? 'app-mobile-nav' : 'app-sidebar-nav'} aria-label={t('appNome')}>
        {!mobile && <p className="app-sidebar-label">{t('homeEyebrow')}</p>}
        {itens.slice(0, 2).map((item) => {
          const ativo = rotaAtiva === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={ativo ? 'app-nav-link is-active' : 'app-nav-link'}
              aria-current={ativo ? 'page' : undefined}
            >
              <Icone nome={item.icone} />
              <span>{item.rotulo}</span>
            </Link>
          )
        })}
        {!mobile && <p className="app-sidebar-label app-sidebar-label-account">{t('contaTitulo')}</p>}
        {itens.slice(2).map((item) => {
          const ativo = rotaAtiva === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={ativo ? 'app-nav-link is-active' : 'app-nav-link'}
              aria-current={ativo ? 'page' : undefined}
            >
              <Icone nome={item.icone} />
              <span>{item.rotulo}</span>
            </Link>
          )
        })}
      </nav>
    )
  }

  return (
    <div className="app-shell" ref={shellRef}>
      <aside className="app-sidebar">
        {marca()}
        {navegacao()}
        <Link href="/conta" className="app-sidebar-profile">
          <span className="app-profile-avatar">{iniciais(nomePerfil)}</span>
          <span className="app-profile-copy">
            <strong>{nomePerfil}</strong>
            <small>{empresaPerfil}</small>
          </span>
        </Link>
      </aside>

      <header className="app-mobile-header">
        {marca()}
        {controles()}
      </header>
      {navegacao(true)}

      <div className="app-main">
        <header className="app-topbar">
          <div className="app-breadcrumb">
            <span>{t('appNome')}</span>
            <span className="app-breadcrumb-separator" aria-hidden="true">/</span>
            <strong>{tituloAtual}</strong>
          </div>
          {controles()}
        </header>
        <div className="app-page-content">{children}</div>
      </div>
    </div>
  )
}
