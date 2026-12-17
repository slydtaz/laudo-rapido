'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import Icon, { type IconName } from '@/components/Icon'
import MarcaLaudo from '@/components/MarcaLaudo'
import NotificacoesMenu from '@/components/NotificacoesMenu'
import ProcessadorFila from '@/components/ProcessadorFila'
import TutorialPrimeiroUso from '@/components/TutorialPrimeiroUso'
import { usePreferencias } from '@/components/ProvedorPreferencias'
import { IDIOMAS, type Idioma, type Movimento, type Tema } from '@/lib/config/preferencias'
import { useT } from '@/lib/i18n/useT'
import { rotaMaisEspecifica } from '@/lib/navegacao/rota-ativa'

type GrupoNav = 'trabalho' | 'organizacao' | 'conta'

type ItemNav = {
  href: string
  rotulo: string
  rotuloCurto?: string
  icone: IconName
  grupo: GrupoNav
}

type PerfilMenu = {
  nome: string
  empresa: string
  email?: string
  empresaId?: string
  avatarUrl?: string | null
  logoUrl?: string | null
}

type OrganizacaoMenu = {
  id: string
  nome: string
  logoUrl: string | null
  papel: 'proprietario' | 'admin' | 'colaborador' | 'leitor'
  ativo: boolean
}

const PAPEL_MENU: Record<OrganizacaoMenu['papel'], string> = {
  proprietario: 'Proprietário',
  admin: 'Administrador',
  colaborador: 'Colaborador',
  leitor: 'Leitor',
}

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean).slice(0, 2)
  return partes.map((parte) => parte[0]?.toLocaleUpperCase('pt-BR') ?? '').join('') || 'LR'
}

function ControleMenu({
  id,
  label,
  icone,
  opcoes,
  selecionado,
  escolher,
}: {
  id: string
  label: string
  icone: IconName
  opcoes: Array<{ value: string; label: string }>
  selecionado: string
  escolher: (valor: string) => void
}) {
  const [aberto, setAberto] = useState(false)
  const menuId = `${id}-menu`
  const raizRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!aberto) return
    function aoClicarFora(evento: PointerEvent) {
      const alvo = evento.target
      if (alvo instanceof Element && !alvo.closest(`[data-controle="${id}"]`)) setAberto(false)
    }
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') setAberto(false)
    }
    document.addEventListener('pointerdown', aoClicarFora)
    document.addEventListener('keydown', aoTeclar)
    return () => {
      document.removeEventListener('pointerdown', aoClicarFora)
      document.removeEventListener('keydown', aoTeclar)
    }
  }, [aberto, id])

  return (
    <div className="app-control" data-controle={id} ref={raizRef}>
      <button
        type="button"
        className="app-control-button"
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={aberto}
        aria-controls={menuId}
        title={label}
        onClick={() => setAberto((valor) => !valor)}
      >
        <Icon name={icone} size={18} />
      </button>
      {aberto && (
        <div id={menuId} className="app-control-menu" role="group" aria-label={label}>
          <p className="app-control-menu-title">{label}</p>
          {opcoes.map((opcao) => {
            const ativo = selecionado === opcao.value
            return (
              <button
                type="button"
                key={opcao.value}
                className={ativo ? 'app-control-option is-selected' : 'app-control-option'}
                aria-pressed={ativo}
                onClick={() => {
                  escolher(opcao.value)
                  setAberto(false)
                }}
              >
                <span>{opcao.label}</span>
                {ativo && <span className="app-control-check"><Icon name="check" size={13} /></span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function PreferenciasInline() {
  const t = useT()
  const { preferencias, atualizar } = usePreferencias()

  const grupos: Array<{
    id: string
    label: string
    opcoes: Array<{ value: string; label: string }>
    selecionado: string
    escolher: (valor: string) => void
  }> = [
    {
      id: 'tema',
      label: t('tema'),
      opcoes: [
        { value: 'claro', label: t('configTemaClaro') },
        { value: 'escuro', label: t('configTemaEscuro') },
        { value: 'sistema', label: t('configTemaSistema') },
      ],
      selecionado: preferencias.tema,
      escolher: (valor) => atualizar({ tema: valor as Tema }),
    },
    {
      id: 'efeitos',
      label: t('efeitos'),
      opcoes: [
        { value: 'completo', label: t('configMovimentoCompleto') },
        { value: 'reduzido', label: t('configMovimentoReduzido') },
      ],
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
    <div className="app-sheet-preferencias">
      <p className="app-sidebar-label">{t('navPreferencias')}</p>
      {grupos.map((grupo) => (
        <fieldset className="app-sheet-grupo" key={grupo.id}>
          <legend>{grupo.label}</legend>
          <div className="app-sheet-opcoes">
            {grupo.opcoes.map((opcao) => (
              <button
                key={opcao.value}
                type="button"
                className={grupo.selecionado === opcao.value ? 'app-sheet-opcao is-selected' : 'app-sheet-opcao'}
                aria-pressed={grupo.selecionado === opcao.value}
                onClick={() => grupo.escolher(opcao.value)}
              >
                {opcao.label}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  )
}

export default function NavegacaoApp({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const t = useT()
  const { preferencias, atualizar } = usePreferencias()
  const [perfil, setPerfil] = useState<PerfilMenu | null>(null)
  const [perfilVersao, setPerfilVersao] = useState(0)
  const [organizacoes, setOrganizacoes] = useState<OrganizacaoMenu[]>([])
  const [trocando, setTrocando] = useState<string | null>(null)
  const [seletorAberto, setSeletorAberto] = useState(false)
  const [maisAberto, setMaisAberto] = useState(false)
  const botaoMaisRef = useRef<HTMLButtonElement>(null)
  const folhaRef = useRef<HTMLDivElement>(null)
  const folhaId = useId()

  const itens = useMemo<ItemNav[]>(() => [
    { href: '/', rotulo: t('navInicio'), icone: 'layout-dashboard', grupo: 'trabalho' },
    { href: '/laudos', rotulo: t('laudos'), icone: 'file-text', grupo: 'trabalho' },
    { href: '/modelos', rotulo: t('navModelos'), icone: 'blocks', grupo: 'trabalho' },
    { href: '/compartilhados', rotulo: t('navCompartilhados'), rotuloCurto: t('navCompartilhadosCurto'), icone: 'external-link', grupo: 'trabalho' },
    { href: '/organizacao', rotulo: t('navVisaoGeral'), icone: 'layout-dashboard', grupo: 'organizacao' },
    { href: '/organizacao/pessoas', rotulo: t('navPessoas'), icone: 'users', grupo: 'organizacao' },
    { href: '/organizacao/convites', rotulo: t('navConvites'), icone: 'user-plus', grupo: 'organizacao' },
    { href: '/organizacao/propostas', rotulo: t('navPropostas'), icone: 'file-check', grupo: 'organizacao' },
    { href: '/organizacao/atividade', rotulo: t('navAtividade'), icone: 'clock-3', grupo: 'organizacao' },
    { href: '/organizacao/papeis', rotulo: t('navPapeis'), icone: 'shield-check', grupo: 'organizacao' },
    { href: '/organizacao/configuracoes', rotulo: t('navAjustesOrganizacao'), icone: 'sliders-horizontal', grupo: 'organizacao' },
    { href: '/conta', rotulo: t('contaTitulo'), icone: 'user-round', grupo: 'conta' },
    { href: '/conta/seguranca', rotulo: t('navSeguranca'), icone: 'shield-check', grupo: 'conta' },
    { href: '/configuracoes', rotulo: t('configuracoes'), icone: 'settings', grupo: 'conta' },
    { href: '/planos', rotulo: t('planos'), icone: 'layers-3', grupo: 'conta' },
    { href: '/feedback', rotulo: t('navFeedback'), icone: 'message-square', grupo: 'conta' },
  ], [t])

  const rotas = useMemo(() => itens.map((item) => item.href), [itens])
  const rotaAtiva = rotaMaisEspecifica(pathname, rotas)
  const itemAtivo = itens.find((item) => item.href === rotaAtiva)
  const tituloAtual =
    pathname === '/organizacoes'
      ? t('navOrganizacoes')
      : itemAtivo?.rotulo ?? t('appNome')
  const nomePerfil = perfil?.nome?.trim() || t('contaTitulo')
  const empresaPerfil = perfil?.empresa?.trim() || t('appNome')
  const iniciaisEmpresa = iniciais(empresaPerfil)

  const rotasPrimarias = useMemo(
    () => ['/', '/laudos', '/compartilhados', '/organizacao'],
    [],
  )
  const emRotaPrimaria = rotasPrimarias.includes(rotaAtiva ?? '')
  const maisAtivo = !emRotaPrimaria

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
          email: typeof dados.email === 'string' ? dados.email : '',
          empresaId: typeof dados.empresaId === 'string' ? dados.empresaId : undefined,
          avatarUrl: typeof dados.avatarUrl === 'string' ? dados.avatarUrl : null,
          logoUrl: typeof dados.logoUrl === 'string' ? dados.logoUrl : null,
        })
      })
      .catch(() => {
        // A navegação permanece funcional mesmo quando o perfil não puder ser lido.
      })
    return () => controller.abort()
  }, [perfilVersao])

  useEffect(() => {
    const controller = new AbortController()
    void fetch('/api/v1/organizacoes', { signal: controller.signal })
      .then(async (resposta) => {
        if (!resposta.ok) return null
        return (await resposta.json()) as { organizacoes?: OrganizacaoMenu[] }
      })
      .then((dados) => {
        if (!dados || controller.signal.aborted) return
        setOrganizacoes(Array.isArray(dados.organizacoes) ? dados.organizacoes : [])
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [perfilVersao])

  useEffect(() => {
    const atualizar = () => setPerfilVersao((versao) => versao + 1)
    window.addEventListener('laudo:perfil-atualizado', atualizar)
    return () => window.removeEventListener('laudo:perfil-atualizado', atualizar)
  }, [])

  const fecharFolha = useCallback(() => {
    setMaisAberto(false)
    botaoMaisRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!maisAberto) return
    const folha = folhaRef.current
    const focaveis = folha?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
    )
    focaveis?.[0]?.focus()

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        evento.preventDefault()
        fecharFolha()
        return
      }
      if (evento.key !== 'Tab' || !focaveis || focaveis.length === 0) return
      const primeiro = focaveis[0]
      const ultimo = focaveis[focaveis.length - 1]
      if (evento.shiftKey && document.activeElement === primeiro) {
        evento.preventDefault()
        ultimo.focus()
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault()
        primeiro.focus()
      }
    }

    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [maisAberto, fecharFolha])

  // Enquanto a folha "Mais" está aberta, a página ao fundo não pode rolar:
  // sem isso o rodapé legal sobe por trás do backdrop e aparece sobre a folha.
  useEffect(() => {
    if (!maisAberto) return
    const conteudo = folhaRef.current?.querySelector<HTMLElement>('.app-sheet-conteudo')
    let ultimoToqueY: number | null = null

    const podeRolarConteudo = (deltaY: number) => {
      if (!conteudo) return false
      const maximo = conteudo.scrollHeight - conteudo.clientHeight
      if (maximo <= 1 || deltaY === 0) return false
      if (deltaY > 0) return conteudo.scrollTop < maximo - 0.5
      return conteudo.scrollTop > 0.5
    }

    const aoRolarRoda = (evento: WheelEvent) => {
      if (evento.ctrlKey) return
      const alvo = evento.target
      if (alvo instanceof Node && conteudo?.contains(alvo) && podeRolarConteudo(evento.deltaY)) {
        return
      }
      evento.preventDefault()
    }

    const aoIniciarToque = (evento: TouchEvent) => {
      ultimoToqueY =
        evento.touches.length === 1 ? (evento.touches[0]?.clientY ?? null) : null
    }

    const aoMoverToque = (evento: TouchEvent) => {
      if (evento.touches.length !== 1) {
        ultimoToqueY = null
        return
      }
      const y = evento.touches[0]?.clientY ?? 0
      const anterior = ultimoToqueY
      ultimoToqueY = y
      const alvo = evento.target
      if (
        anterior !== null &&
        alvo instanceof Node &&
        conteudo?.contains(alvo) &&
        podeRolarConteudo(anterior - y)
      ) {
        return
      }
      if (evento.cancelable) evento.preventDefault()
    }

    const aoTeclarRolagem = (evento: KeyboardEvent) => {
      if (!['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(evento.key)) {
        return
      }
      const alvo = evento.target
      if (alvo instanceof Element && alvo.closest('input, textarea, select, [contenteditable="true"]')) {
        return
      }
      if (evento.key === ' ' && alvo instanceof Element && alvo.closest('button, a')) {
        return
      }
      if (alvo instanceof Node && conteudo?.contains(alvo)) return
      evento.preventDefault()
    }

    // Cobre arrasto de scrollbar, foco/scrollIntoView e inércia que escapem
    // dos eventos acima sem mexer em overflow de html/body (evita layout shift).
    const posicaoInicial = window.scrollY
    const aoRolarFundo = () => {
      if (window.scrollY !== posicaoInicial) {
        if (typeof window.scrollTo === 'function') window.scrollTo(0, posicaoInicial)
      }
    }

    document.addEventListener('wheel', aoRolarRoda, { passive: false })
    document.addEventListener('touchstart', aoIniciarToque, { passive: true })
    document.addEventListener('touchmove', aoMoverToque, { passive: false })
    document.addEventListener('keydown', aoTeclarRolagem)
    window.addEventListener('scroll', aoRolarFundo, { passive: true })
    return () => {
      document.removeEventListener('wheel', aoRolarRoda)
      document.removeEventListener('touchstart', aoIniciarToque)
      document.removeEventListener('touchmove', aoMoverToque)
      document.removeEventListener('keydown', aoTeclarRolagem)
      window.removeEventListener('scroll', aoRolarFundo)
    }
  }, [maisAberto])

  useEffect(() => {
    function aoClicarFora(evento: PointerEvent) {
      const alvo = evento.target
      if (alvo instanceof Element && !alvo.closest('[data-seletor-organizacao]')) {
        setSeletorAberto(false)
      }
    }
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') setSeletorAberto(false)
    }
    document.addEventListener('pointerdown', aoClicarFora)
    document.addEventListener('keydown', aoTeclar)
    return () => {
      document.removeEventListener('pointerdown', aoClicarFora)
      document.removeEventListener('keydown', aoTeclar)
    }
  }, [])

  const grupos: Array<{ id: GrupoNav; rotulo: string }> = [
    { id: 'trabalho', rotulo: t('navTrabalho') },
    { id: 'organizacao', rotulo: t('navOrganizacao') },
    { id: 'conta', rotulo: t('navConta') },
  ]

  function linkNav(item: ItemNav, mobile = false, curto = false) {
    const ativo = rotaAtiva === item.href
    return (
      <Link
        key={item.href}
        href={item.href}
        className={ativo ? 'app-nav-link is-active' : 'app-nav-link'}
        aria-current={ativo ? 'page' : undefined}
        aria-label={item.rotulo}
        title={item.rotulo}
        onClick={() => mobile && setMaisAberto(false)}
      >
        <Icon name={item.icone} size={17} />
        <span>{curto ? item.rotuloCurto ?? item.rotulo : item.rotulo}</span>
      </Link>
    )
  }

  async function trocarOrganizacao(id: string) {
    if (trocando) return
    setTrocando(id)
    try {
      const resposta = await fetch(`/api/v1/organizacoes/${id}/ativar`, {
        method: 'POST',
      })
      if (!resposta.ok) throw new Error('troca indisponível')
      window.location.reload()
    } catch {
      setTrocando(null)
    }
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
          <MarcaLaudo />
        </span>
        <span className="app-brand-copy">
          <strong>{t('appNome')}</strong>
          <small>{t('homeEyebrow')}</small>
        </span>
      </Link>
    )
  }

  function seletorOrganizacao(compacto = false) {
    return (
      <div className={compacto ? 'app-org is-compact' : 'app-org'} data-seletor-organizacao>
        <button
          type="button"
          className="app-org-trigger"
          aria-haspopup="true"
          aria-expanded={seletorAberto}
          aria-label={`${t('navOrganizacaoAtiva')}: ${empresaPerfil}`}
          onClick={() => setSeletorAberto((valor) => !valor)}
        >
          <span className="app-org-avatar" aria-hidden="true">
            {perfil?.logoUrl ? <img src={perfil.logoUrl} alt="" /> : iniciaisEmpresa}
          </span>
          <span className="app-org-copy">
            <small>{t('navOrganizacaoAtiva')}</small>
            <strong>{empresaPerfil}</strong>
          </span>
          <Icon name="chevron-down" size={15} />
        </button>

        {seletorAberto && (
          <div className="app-org-menu" role="group" aria-label={t('navOrganizacoes')}>
            <div className="app-org-menu-lista">
              {organizacoes.length === 0 ? (
                <div className="app-org-menu-atual">
                  <span className="app-org-avatar" aria-hidden="true">
                    {perfil?.logoUrl ? <img src={perfil.logoUrl} alt="" /> : iniciaisEmpresa}
                  </span>
                  <span>
                    <strong>{empresaPerfil}</strong>
                    <small>{t('navOrganizacaoAtiva')}</small>
                  </span>
                  <span className="product-status">Atual</span>
                </div>
              ) : (
                organizacoes.map((org) => (
                  <button
                    key={org.id}
                    type="button"
                    className={org.ativo ? 'app-org-menu-item is-active' : 'app-org-menu-item'}
                    aria-current={org.ativo ? 'true' : undefined}
                    disabled={org.ativo || trocando !== null}
                    onClick={() => void trocarOrganizacao(org.id)}
                  >
                    <span className="app-org-avatar" aria-hidden="true">
                      {org.logoUrl ? <img src={org.logoUrl} alt="" /> : iniciais(org.nome)}
                    </span>
                    <span className="app-org-menu-item-copy">
                      <strong>{org.nome}</strong>
                      <small>{PAPEL_MENU[org.papel]}</small>
                    </span>
                    <span className="product-status">
                      {trocando === org.id ? 'Trocando…' : org.ativo ? 'Atual' : 'Abrir'}
                    </span>
                  </button>
                ))
              )}
            </div>
            <div className="app-org-menu-links">
              <Link href="/organizacoes" onClick={() => setSeletorAberto(false)}>
                <Icon name="layers-3" size={16} /> {t('navGerenciarOrganizacoes')}
              </Link>
              <Link href="/organizacao/pessoas" onClick={() => setSeletorAberto(false)}>
                <Icon name="users" size={16} /> {t('navPessoas')}
              </Link>
              <Link href="/organizacao/configuracoes" onClick={() => setSeletorAberto(false)}>
                <Icon name="sliders-horizontal" size={16} /> {t('configuracoes')}
              </Link>
            </div>
            <p className="app-org-menu-nota">
              A troca recarrega o contexto e isola os dados da organização.
            </p>
          </div>
        )}
      </div>
    )
  }

  const opcoesTema = [
    { value: 'claro', label: t('configTemaClaro') },
    { value: 'escuro', label: t('configTemaEscuro') },
    { value: 'sistema', label: t('configTemaSistema') },
  ]
  const opcoesMovimento = [
    { value: 'completo', label: t('configMovimentoCompleto') },
    { value: 'reduzido', label: t('configMovimentoReduzido') },
  ]

  function controles() {
    return (
      <div className="app-controls">
        <ControleMenu
          id="tema"
          label={t('tema')}
          icone="moon"
          opcoes={opcoesTema}
          selecionado={preferencias.tema}
          escolher={(valor) => atualizar({ tema: valor as Tema })}
        />
        <ControleMenu
          id="efeitos"
          label={t('efeitos')}
          icone="sparkles"
          opcoes={opcoesMovimento}
          selecionado={preferencias.movimento}
          escolher={(valor) => atualizar({ movimento: valor as Movimento })}
        />
        <ControleMenu
          id="idioma"
          label={t('idioma')}
          icone="globe-2"
          opcoes={IDIOMAS.map((idioma) => ({ value: idioma.codigo, label: idioma.nome }))}
          selecionado={preferencias.idioma}
          escolher={(valor) => atualizar({ idioma: valor as Idioma })}
        />
      </div>
    )
  }

  return (
    <div className="app-shell">
      <ProcessadorFila />
      <TutorialPrimeiroUso />
      <aside className="app-sidebar">
        {marca()}
        {seletorOrganizacao()}
        <Link href="/visitas/nova" className="app-sidebar-cta">
          <Icon name="plus" size={16} />
          <span>{t('navNovaVisita')}</span>
        </Link>
        <nav className="app-sidebar-nav" aria-label={t('appNome')}>
          {grupos.map((grupo) => (
            <div className="app-nav-group" key={grupo.id}>
              <p className="app-sidebar-label">{grupo.rotulo}</p>
              {itens.filter((item) => item.grupo === grupo.id).map((item) => linkNav(item))}
            </div>
          ))}
        </nav>
        <Link href="/conta" className="app-sidebar-profile">
          <span className="app-profile-avatar">
            {perfil?.avatarUrl ? <img src={perfil.avatarUrl} alt="" /> : iniciais(nomePerfil)}
          </span>
          <span className="app-profile-copy">
            <strong>{nomePerfil}</strong>
            <small>{perfil?.email || empresaPerfil}</small>
          </span>
        </Link>
      </aside>

      <header className="app-mobile-header">
        {marca()}
        {seletorOrganizacao(true)}
        <NotificacoesMenu compacto />
      </header>

      <nav className="app-mobile-nav" aria-label={t('appNome')}>
        {itens.filter((item) => rotasPrimarias.includes(item.href)).map((item) => linkNav(item, true, true))}
        <button
          ref={botaoMaisRef}
          type="button"
          className={maisAtivo ? 'app-nav-link app-mais is-active' : 'app-nav-link app-mais'}
          aria-expanded={maisAberto}
          aria-controls={folhaId}
          onClick={() => setMaisAberto(true)}
        >
          <Icon name="more-horizontal" size={17} />
          <span>{t('navMais')}</span>
        </button>
      </nav>

      {maisAberto && (
        <div
          className="app-sheet-backdrop"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) fecharFolha()
          }}
        >
          <section
            id={folhaId}
            ref={folhaRef}
            className="app-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={t('navMais')}
          >
            <span className="app-sheet-grabber" aria-hidden="true" />
            <header className="app-sheet-cabecalho">
              <div>
                <strong>{t('navMais')}</strong>
                <small>{empresaPerfil}</small>
              </div>
              <button type="button" className="app-control-button" aria-label="Fechar" onClick={fecharFolha}>
                <Icon name="x" size={18} />
              </button>
            </header>

            <div className="app-sheet-conteudo">
              <Link href="/visitas/nova" className="app-sheet-cta" onClick={() => setMaisAberto(false)}>
                <Icon name="plus" size={17} />
                {t('navNovaVisita')}
              </Link>

              {grupos.map((grupo) => (
                <div className="app-sheet-grupo-links" key={grupo.id}>
                  <p className="app-sidebar-label">{grupo.rotulo}</p>
                  {itens
                    .filter((item) => item.grupo === grupo.id && !rotasPrimarias.includes(item.href))
                    .map((item) => linkNav(item, true))}
                </div>
              ))}

              <PreferenciasInline />
            </div>
          </section>
        </div>
      )}

      <div className="app-main">
        <header className="app-topbar">
          <div className="app-breadcrumb">
            <span className="app-breadcrumb-org">{empresaPerfil}</span>
            <span className="app-breadcrumb-separator" aria-hidden="true">/</span>
            <strong>{tituloAtual}</strong>
          </div>
          <div className="app-topbar-actions">
            <NotificacoesMenu />
            {controles()}
          </div>
        </header>
        <div className="app-page-content">{children}</div>
      </div>
    </div>
  )
}
