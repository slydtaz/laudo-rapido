// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import ConfiguracoesPage from '@/app/(app)/configuracoes/page'
import PlanosPage from '@/app/(app)/planos/page'
import PaginaConta from '@/app/(app)/conta/page'
import DocumentosLegaisPage from '@/app/(publico)/documentos/DocumentosLegais'
import NavegacaoApp from '@/components/NavegacaoApp'
import FormularioLogin from '@/app/(publico)/login/FormularioLogin'
import ProvedorPreferencias, { usePreferencias } from '@/components/ProvedorPreferencias'
import RodapeLegal from '@/components/RodapeLegal'
import ToastProvider from '@/components/ToastProvider'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/',
}))

const AVISO_PTBR = 'A versão em português do Brasil prevalece em caso de divergência.'

function AlternarParaIngles() {
  const { atualizar } = usePreferencias()
  return createElement(
    'button',
    { type: 'button', onClick: () => atualizar({ idioma: 'en' }) },
    'Alternar para inglês',
  )
}

function comProvedores(conteudo: React.ReactNode) {
  return createElement(
    ProvedorPreferencias,
    null,
    createElement(ToastProvider, null, conteudo),
  )
}

beforeEach(() => {
  window.localStorage.clear()
  window.history.replaceState({}, '', '/')
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('rodapé legal global', () => {
  it('oferece os três links e o aviso de prevalência em PT-BR', () => {
    render(
      createElement(
        ProvedorPreferencias,
        null,
        createElement(RodapeLegal),
        createElement(AlternarParaIngles),
      ),
    )

    const rodape = screen.getByRole('contentinfo')
    for (const [rotulo, href] of [
      ['Privacidade', '/documentos?doc=privacidade'],
      ['Termos de Uso', '/documentos?doc=termos'],
      ['Cookies', '/documentos?doc=cookies'],
    ]) {
      expect(within(rodape).getByRole('link', { name: rotulo }).getAttribute('href')).toBe(href)
    }
    expect(within(rodape).getByText(AVISO_PTBR)).toBeTruthy()
  })

  it('traduz títulos e aviso ao trocar a preferência para inglês', async () => {
    render(
      createElement(
        ProvedorPreferencias,
        null,
        createElement(RodapeLegal),
        createElement(AlternarParaIngles),
      ),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Alternar para inglês' }))

    expect((await screen.findByRole('link', { name: 'Privacy' })).getAttribute('href')).toBe(
      '/documentos?doc=privacidade',
    )
    expect(screen.getByRole('link', { name: 'Terms of Use' }).getAttribute('href')).toBe('/documentos?doc=termos')
    expect(screen.getByRole('link', { name: 'Cookies' }).getAttribute('href')).toBe('/documentos?doc=cookies')
    expect(screen.getByText(/prevails in case of conflict/i)).toBeTruthy()
    expect(screen.queryByText(AVISO_PTBR)).toBeNull()
  })
})

describe('links contextuais de privacidade', () => {
  it('login destaca a condição de uso com links para privacidade e termos', () => {
    render(comProvedores(createElement(FormularioLogin)))

    expect(screen.getByText(/condição de uso/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Privacidade' }).getAttribute('href')).toBe(
      '/documentos?doc=privacidade',
    )
    expect(screen.getByRole('link', { name: 'Termos de Uso' }).getAttribute('href')).toBe('/documentos?doc=termos')
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeTruthy()
    expect(screen.getByLabelText('E-mail').getAttribute('placeholder')).toBe('exemplo@gmail.com')
    expect(screen.getByRole('link', { name: 'Voltar ao início' }).getAttribute('href')).toBe('/')
    expect(screen.getByRole('link', { name: 'Planos' }).getAttribute('href')).toBe('/planos')
  })

  it('planos bloqueados mostram o aviso de planos em breve e não repetem links legais', () => {
    render(comProvedores(createElement(PlanosPage)))

    expect(screen.getByRole('heading', { name: 'Planos pagos chegando em breve' })).toBeTruthy()
    expect(screen.getByText(/nenhuma cobrança é feita/i)).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Termos de Uso' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Privacidade' })).toBeNull()
  })

  it('conta mostra o aviso de privacidade e configurações encaminha para Minha Conta', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({
          nome: 'Ana',
          email: 'ana@exemplo.local',
          empresa: 'Climatizar',
          verificado: true,
          provedor: 'senha',
          criadoEm: '2026-11-20T10:00:00.000Z',
        }),
      ),
    )

    const conta = render(comProvedores(createElement(PaginaConta)))
    expect(await screen.findByRole('heading', { name: 'Privacidade e seus dados' })).toBeTruthy()
    expect(conta.container.textContent).toContain('Você pode exportar seus dados e registrar um pedido de exclusão')
    expect(conta.container.textContent).toContain('macedoartur1250@gmail.com')
    expect(screen.queryByRole('link', { name: 'Privacidade' })).toBeNull()
    conta.unmount()

    const configuracoes = render(comProvedores(createElement(ConfiguracoesPage)))
    expect(configuracoes.container.querySelector('a[href="/conta"]')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Privacidade' })).toBeNull()
    configuracoes.unmount()
  })
})


describe('navegação dos documentos legais em uma única página', () => {
  it('alterna privacidade, termos e cookies sem sair da rota e mostra atalhos do app', () => {
    const { container } = render(comProvedores(createElement(DocumentosLegaisPage, { logado: true })))
    const nav = screen.getByRole('tablist', { name: 'Documentos legais' })

    expect(within(nav).getAllByRole('tab')).toHaveLength(3)
    expect(screen.getByRole('heading', { name: 'Política de Privacidade' })).toBeTruthy()
    expect(within(nav).getByRole('tab', { name: 'Privacidade' }).getAttribute('aria-selected')).toBe('true')

    fireEvent.click(within(nav).getByRole('tab', { name: 'Termos de Uso' }))
    expect(screen.getByRole('heading', { name: 'Termos de Uso' })).toBeTruthy()
    expect(within(nav).getByRole('tab', { name: 'Termos de Uso' }).getAttribute('aria-selected')).toBe('true')

    fireEvent.click(within(nav).getByRole('tab', { name: 'Cookies' }))
    expect(screen.getByRole('heading', { name: 'Política de Cookies' })).toBeTruthy()
    expect(within(nav).getByRole('tab', { name: 'Cookies' }).getAttribute('aria-selected')).toBe('true')
    expect(window.location.pathname).toBe('/')
    expect(container.querySelector('.legal-app-links a[href="/"]')).toBeTruthy()
    expect(container.querySelector('.legal-page-quick-links')).toBeNull()
    expect(container.querySelector('.legal-app-brand a')).toBeNull()
  })
})

describe('IDs dos controles responsivos', () => {
  it('mantém IDs únicos nos menus de preferências e abre a folha mobile', () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
      nome: 'Ana',
      empresa: 'Climatizar',
    })))
    const { container } = render(comProvedores(
      createElement(NavegacaoApp, null, createElement('div', null, 'Conteúdo')),
    ))

    expect(container.querySelector('.app-sidebar-nav a[href="/"]')?.textContent).toContain('Início')
    const controles = [...container.querySelectorAll<HTMLElement>('.app-controls [aria-controls]')]
    const referencias = controles.map((controle) => controle.getAttribute('aria-controls'))
    expect(controles).toHaveLength(3)
    expect(new Set(referencias).size).toBe(3)

    fireEvent.click(controles[0] as HTMLElement)
    const menus = [...container.querySelectorAll<HTMLElement>('.app-control-menu')]
    expect(menus).toHaveLength(1)
    expect(menus[0]?.id).toBe(referencias[0])

    const botaoMais = container.querySelector<HTMLElement>('.app-mobile-nav .app-mais')
    expect(botaoMais).toBeTruthy()
    fireEvent.click(botaoMais as HTMLElement)
    expect(container.querySelector('.app-sheet[role="dialog"]')).toBeTruthy()
    expect(container.querySelectorAll('.app-sheet .app-sheet-opcao').length).toBeGreaterThan(0)
  })
})
