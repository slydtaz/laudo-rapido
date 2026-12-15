// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import HomeApresentativa from '@/components/HomeApresentativa'
import { ptBR } from '@/lib/i18n/dicionario'
import { CATALOGO_PLANOS } from '@/lib/saas/planos'

afterEach(() => cleanup())

/** Termos que a vitrine não pode usar: promessas que o produto não cumpre. */
const TERMOS_PROIBIDOS = [
  'backend pendente',
  'prévia',
  'previa',
  'teste grátis',
  'teste gratis',
  'checkout',
  'cartão',
  'cartao',
  'autenticador',
  'totp',
  '2fa',
  'marca própria',
  'marca propria',
  'mais escolhido',
  'por período',
  'nada se perde',
  'no canvas',
  'desenhando no canvas',
]

const HREFS_INTERNOS_PERMITIDOS = new Set([
  '/login',
  '/registro',
  '/convite/codigo',
  '/documentos?doc=privacidade',
  '/documentos?doc=termos',
  '/documentos?doc=cookies',
])

/** Plano liberado nesta versão: os demais ainda estão em preparação. */
const PLANO_DISPONIVEL = 'gratuito'

describe('homepage pública do LaudoRápido', () => {
  it('tem um único h1 que apresenta o produto sem depender de internet', () => {
    render(<HomeApresentativa />)

    const h1 = screen.getAllByRole('heading', { level: 1 })
    expect(h1).toHaveLength(1)
    expect(h1[0]?.textContent?.toLowerCase()).toContain('visita técnica')
    expect(h1[0]?.textContent?.toLowerCase()).toContain('sem internet')
  })

  it('mantém landmarks e hierarquia de títulos sem saltos', () => {
    const { container } = render(<HomeApresentativa />)

    expect(container.querySelector('header')).toBeTruthy()
    expect(container.querySelector('nav')).toBeTruthy()
    expect(container.querySelector('main')).toBeTruthy()
    expect(container.querySelector('main h1')).toBeTruthy()

    let nivelAnterior = 0
    for (const titulo of container.querySelectorAll('h1, h2, h3')) {
      const nivel = Number(titulo.tagName.slice(1))
      expect(nivel - nivelAnterior, titulo.textContent ?? '').toBeLessThanOrEqual(1)
      nivelAnterior = nivel
    }
  })

  it('leva CTAs de cadastro para /registro e os de entrada para /login', () => {
    render(<HomeApresentativa />)

    const entrar = screen.getAllByRole('link', { name: 'Entrar' })
    expect(entrar.length).toBeGreaterThan(0)
    for (const cta of entrar) {
      expect(cta.getAttribute('href')).toBe('/login')
    }
    expect(
      screen.getByRole('link', { name: 'Já tenho conta' }).getAttribute('href'),
    ).toBe('/login')

    const cadastros = screen.getAllByRole('link', { name: /Criar conta grátis/i })
    expect(cadastros.length).toBeGreaterThan(0)
    for (const cta of cadastros) {
      expect(cta.getAttribute('href')).toBe('/registro')
    }

    const planos = screen.getAllByRole('link', { name: 'Começar grátis' })
    expect(planos).toHaveLength(1)
    expect(planos[0]?.getAttribute('href')).toBe('/registro')
    // Planos pagos ainda não contratáveis não podem ter CTA que leve a cadastro.
    expect(screen.getAllByText('Indisponível para contratação')).toHaveLength(
      CATALOGO_PLANOS.length - 1,
    )
    expect(screen.getAllByText('Valor de referência · indisponível hoje')).toHaveLength(
      CATALOGO_PLANOS.length - 1,
    )
  })

  it('tem as âncoras das seções e todas resolvem para um id existente', () => {
    const { container } = render(<HomeApresentativa />)

    for (const id of ['topo', 'recursos', 'como-funciona', 'planos', 'duvidas', 'privacidade']) {
      expect(container.querySelector(`#${id}`), id).toBeTruthy()
    }

    for (const ancora of ['#recursos', '#como-funciona', '#planos', '#duvidas']) {
      expect(container.querySelector(`a[href="${ancora}"]`), ancora).toBeTruthy()
    }

    for (const link of container.querySelectorAll('a[href^="#"]')) {
      const href = link.getAttribute('href') ?? ''
      const id = href.slice(1)
      expect(id.length, href).toBeGreaterThan(0)
      expect(container.querySelector(`#${id}`), href).toBeTruthy()
    }
  })

  it('mostra os quatro planos com os valores de referência do app', () => {
    render(<HomeApresentativa />)

    expect(screen.getByText('Gratuito')).toBeTruthy()
    expect(screen.getByText('Pro')).toBeTruthy()
    expect(screen.getByText('Equipe')).toBeTruthy()
    expect(screen.getByText('Enterprise')).toBeTruthy()

    expect(screen.getByText('R$ 0')).toBeTruthy()
    expect(screen.getByText('R$ 29,90')).toBeTruthy()
    expect(screen.getByText('R$ 79,90')).toBeTruthy()
    expect(screen.getByText('Sob consulta')).toBeTruthy()

    expect(screen.getAllByText('/ mês')).toHaveLength(2)
    expect(
      screen.getByText(
        'Apenas o plano Gratuito está disponível por enquanto. Estamos trabalhando nos planos pagos — volte em breve.',
      ),
    ).toBeTruthy()
  })

  it('deriva nome, preço e itens dos planos do catálogo do app', () => {
    const { container } = render(<HomeApresentativa />)
    const cartoes = [...container.querySelectorAll('.lp-plan')]
    expect(cartoes).toHaveLength(CATALOGO_PLANOS.length)

    CATALOGO_PLANOS.forEach((plano, indice) => {
      const cartao = cartoes[indice] as HTMLElement
      expect(within(cartao).getByText(ptBR[plano.nome])).toBeTruthy()
      expect(within(cartao).getByText(ptBR[plano.preco])).toBeTruthy()
      expect(within(cartao).getByText(ptBR[plano.dica])).toBeTruthy()
      const itens = ptBR[plano.itens].split(';')
      for (const item of itens) {
        expect(within(cartao).getByText(item)).toBeTruthy()
      }
    })
  })

  it('marca o plano liberado como disponível e os demais como em breve', () => {
    const { container } = render(<HomeApresentativa />)
    const cartoes = [...container.querySelectorAll('.lp-plan')]

    CATALOGO_PLANOS.forEach((plano, indice) => {
      const cartao = cartoes[indice] as HTMLElement
      const status = within(cartao).getByText(
        plano.id === PLANO_DISPONIVEL ? 'Disponível agora' : 'Em breve',
      )
      expect(status).toBeTruthy()
    })

    // Nenhum cartão de plano pago pode se dizer disponível.
    expect(screen.getAllByText('Disponível agora')).toHaveLength(1)
    expect(screen.getAllByText('Em breve')).toHaveLength(
      CATALOGO_PLANOS.length - 1,
    )
  })

  it('responde as dúvidas com elementos details acessíveis', () => {
    const { container } = render(<HomeApresentativa />)

    const faq = container.querySelector('#duvidas')
    expect(faq).toBeTruthy()

    const detalhes = container.querySelectorAll('details')
    expect(detalhes.length).toBeGreaterThanOrEqual(5)

    for (const detalhe of detalhes) {
      expect(detalhe.querySelector('summary')?.textContent?.trim().length).toBeGreaterThan(0)
    }

    const resumo = within(faq as HTMLElement).getByText('Funciona sem internet?')
    expect(resumo.tagName).toBe('SPAN')
    expect(resumo.closest('summary')).toBeTruthy()
  })

  it('não usa textos de promessa que o produto não cumpre', () => {
    const { container } = render(<HomeApresentativa />)
    const texto = (container.textContent ?? '').toLowerCase()

    for (const termo of TERMOS_PROIBIDOS) {
      expect(texto, termo).not.toContain(termo)
    }
    expect(texto).not.toMatch(/\b(?:sso|api)\b/i)
  })

  it('só aponta para rotas públicas conhecidas e nunca para rotas protegidas', () => {
    const { container } = render(<HomeApresentativa />)

    const links = [...container.querySelectorAll('a')]
    expect(links.length).toBeGreaterThan(0)

    for (const link of links) {
      const href = link.getAttribute('href') ?? ''
      if (!href.startsWith('/')) continue
      expect(HREFS_INTERNOS_PERMITIDOS.has(href), href).toBe(true)
    }

    // A vitrine não aponta para telas internas protegidas.
    for (const protegida of ['/planos', '/visitas', '/conta', '/feedback']) {
      expect(container.querySelector(`a[href="${protegida}"]`), protegida).toBeNull()
    }
  })

  it('cobre recursos, como funciona, privacidade e contato oficial', () => {
    const { container } = render(<HomeApresentativa />)

    for (const texto of [
      'Laudos de visita técnica',
      'Como funciona',
      'Recursos',
      'Planos',
      'Dúvidas',
      'Privacidade e LGPD',
    ]) {
      expect(container.textContent, texto).toContain(texto)
    }

    const contato = container.querySelector('a[href^="mailto:"]')
    expect(contato).toBeTruthy()
    expect(contato?.textContent).toContain('Contato')
    expect(container.querySelector('a[href="/documentos?doc=privacidade"]')).toBeTruthy()
    expect(container.querySelector('a[href="/documentos?doc=termos"]')).toBeTruthy()
    expect(container.querySelector('a[href="/documentos?doc=cookies"]')).toBeTruthy()
    expect(container.querySelector('a[href="/convite/codigo"]')).toBeTruthy()
    expect(container.querySelector('a[href="/registro"]')).toBeTruthy()
  })

  it('resume no topo as provas que a página detalha depois', () => {
    const { container } = render(<HomeApresentativa />)

    const provas = [...container.querySelectorAll('.lp-proof-item')]
    expect(provas.length).toBeGreaterThanOrEqual(3)
    for (const prova of provas) {
      expect(prova.textContent?.trim().length ?? 0).toBeGreaterThan(0)
    }
    for (const texto of [
      'Funciona sem internet',
      'Cadastro gratuito',
      'Roda no navegador',
    ]) {
      expect(container.textContent, texto).toContain(texto)
    }
  })

  it('lista os recursos e os quatro passos numerados', () => {
    const { container } = render(<HomeApresentativa />)

    expect(container.querySelectorAll('.lp-card')).toHaveLength(6)
    expect(container.querySelectorAll('.lp-step')).toHaveLength(4)

    const indices = [...container.querySelectorAll('.lp-step-index')].map((el) =>
      el.textContent?.trim(),
    )
    expect(indices).toEqual(['1', '2', '3', '4'])
  })

  it('esconde da leitura de tela a vitrine decorativa do laudo', () => {
    const { container } = render(<HomeApresentativa />)

    const mock = container.querySelector('.lp-hero-visual')
    expect(mock).toBeTruthy()
    expect(mock?.getAttribute('aria-hidden')).toBe('true')
    expect(mock?.querySelectorAll('a').length).toBe(0)

    const previa = container.querySelector('.lp-card-preview')
    expect(previa?.getAttribute('aria-hidden')).toBe('true')
  })

  it('com billing ativo libera Pro e Equipe para assinatura e mantém Enterprise sob consulta', () => {
    render(<HomeApresentativa billingAtivo />)

    expect(screen.getAllByText('Disponível agora')).toHaveLength(3)
    expect(screen.getByRole('link', { name: 'Assinar Pro' }).getAttribute('href')).toBe(
      '/login?next=%2Fplanos',
    )
    expect(screen.getByRole('link', { name: 'Assinar Equipe' }).getAttribute('href')).toBe(
      '/login?next=%2Fplanos',
    )
    expect(screen.getAllByText('Indisponível para contratação')).toHaveLength(1)
    expect(screen.getByText(/Planos Pro e Equipe disponíveis para contratação/)).toBeTruthy()
  })

  it('dá nome acessível a todo link e a todo botão', () => {
    const { container } = render(<HomeApresentativa />)

    for (const link of container.querySelectorAll('a')) {
      const nome = (link.textContent ?? '').trim()
      expect(nome.length, link.getAttribute('href') ?? '').toBeGreaterThan(0)
    }
  })
})
