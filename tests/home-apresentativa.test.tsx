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
    expect(planos).toHaveLength(CATALOGO_PLANOS.length)
    for (const cta of planos) {
      expect(cta.getAttribute('href')).toBe('/registro')
    }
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
})
