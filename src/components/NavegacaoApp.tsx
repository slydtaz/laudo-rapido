'use client'

import Link from 'next/link'
import Icon, { type IconName } from '@/components/Icon'
import AlertasDemo from '@/components/AlertasDemo'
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

type IconeNome = 'dashboard' | 'nova' | 'historico' | 'laudos' | 'organizacao' | 'configuracoes' | 'conta' | 'planos'
type Controle = 'tema' | 'efeitos' | 'idioma'
type PerfilMenu = { nome: string; empresa: string }

const ICONES: Record<IconeNome, IconName> = {
  dashboard: 'layout-dashboard',
  nova: 'plus',
  historico: 'history',
  laudos: 'file-text',
  organizacao: 'users',
  configuracoes: 'sliders-horizontal',
  conta: 'user-round',
  planos: 'layers-3',
}

function Icone({ nome, tamanho = 17 }: { nome: IconeNome; tamanho?: number }) {
  return <Icon name={ICONES[nome]} size={tamanho} />
}

function IconeControle({ nome }: { nome: Controle }) {
  const icons: Record<Controle, IconName> = {
    tema: 'moon',
    efeitos: 'sparkles',
    idioma: 'globe-2',
  }
  return <Icon name={icons[nome]} size={18} />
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
    { href: '/', rotulo: t('dashboard'), icone: 'dashboard' as const, titulo: t('homeTitulo') },
    { href: '/visitas/nova', rotulo: t('homeAcao'), icone: 'nova' as const, titulo: t('visitaTitulo') },
    { href: '/visitas', rotulo: t('historicoHome'), icone: 'historico' as const, titulo: t('historicoTitulo') },
    { href: '/laudos', rotulo: t('laudos'), icone: 'laudos' as const, titulo: t('laudos') },
    { href: '/organizacao', rotulo: t('organizacao'), icone: 'organizacao' as const, titulo: t('organizacao') },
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

  function controles(instancia: 'mobile' | 'desktop') {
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
        label: t('efeitos'),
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
          const menuId = `app-menu-${instancia}-${grupo.id}`
          return (
            <div className="app-control" key={grupo.id}>
              <button
                type="button"
                className="app-control-button"
                aria-label={grupo.label}
                aria-haspopup="true"
                aria-expanded={expandido}
                aria-controls={menuId}
                title={grupo.label}
                onClick={() => setAberto((atual) => atual === grupo.id ? null : grupo.id)}
              >
                <IconeControle nome={grupo.id} />
              </button>
              {expandido && (
                <div
                  id={menuId}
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
                        {selecionado && <span className="app-control-check"><Icon name="check" size={13} /></span>}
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
          <Icon name="file-check" size={19} />
        </span>
        <span className="app-brand-copy">
          <strong>{t('appNome')}</strong>
          <small>{t('homeEyebrow')}</small>
        </span>
      </Link>
    )
  }

  function navegacao(mobile = false) {
    const link = (item: (typeof itens)[number]) => {
      const ativo = rotaAtiva === item.href
      return (
        <Link
          key={item.href}
          href={item.href}
          className={ativo ? 'app-nav-link is-active' : 'app-nav-link'}
          aria-current={ativo ? 'page' : undefined}
          title={item.rotulo}
        >
          <Icone nome={item.icone} />
          <span>{item.rotulo}</span>
        </Link>
      )
    }

    return (
      <nav className={mobile ? 'app-mobile-nav' : 'app-sidebar-nav'} aria-label={t('appNome')}>
        {!mobile && <p className="app-sidebar-label">{t('homeEyebrow')}</p>}
        {itens.slice(0, 4).map(link)}
        {!mobile && <p className="app-sidebar-label app-sidebar-label-account">{t('organizacao')}</p>}
        {itens.slice(4, 5).map(link)}
        {!mobile && <p className="app-sidebar-label app-sidebar-label-account">{t('contaTitulo')}</p>}
        {itens.slice(5).map(link)}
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
        <AlertasDemo inline />
        {controles('mobile')}
      </header>
      {navegacao(true)}

      <div className="app-main">
        <header className="app-topbar">
          <div className="app-breadcrumb">
            <span>{t('appNome')}</span>
            <span className="app-breadcrumb-separator" aria-hidden="true">/</span>
            <strong>{tituloAtual}</strong>
          </div>
          <div className="app-topbar-actions">
            <AlertasDemo inline />
            {controles('desktop')}
          </div>
        </header>
        <div className="app-page-content">{children}</div>
      </div>
    </div>
  )
}
