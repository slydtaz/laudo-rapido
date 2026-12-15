// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import DocumentosLegaisPage from '@/app/(publico)/documentos/DocumentosLegais'
import ProvedorPreferencias from '@/components/ProvedorPreferencias'

const VIGENCIA = '15/12/2026'
const AVISO_PTBR = 'A versão em português do Brasil prevalece em caso de divergência.'

function renderizar() {
  return render(createElement(ProvedorPreferencias, null, createElement(DocumentosLegaisPage)))
}

beforeEach(() => {
  window.localStorage.clear()
  window.history.replaceState({}, '', '/')
})

afterEach(() => {
  cleanup()
})

describe('documentos legais públicos em uma única página', () => {
  it('mostra título, vigência e aviso na página única', () => {
    renderizar()

    expect(screen.getByRole('heading', { level: 1, name: 'Política de Privacidade' })).toBeTruthy()
    expect(screen.getByText(VIGENCIA)).toBeTruthy()
    expect(screen.getByText(AVISO_PTBR)).toBeTruthy()
    expect(screen.getByRole('tablist', { name: 'Documentos legais' })).toBeTruthy()
  })

  it('alterna entre privacidade, termos e cookies sem navegar para outra rota', () => {
    renderizar()
    const nav = screen.getByRole('tablist', { name: 'Documentos legais' })

    fireEvent.click(within(nav).getByRole('tab', { name: 'Termos de Uso' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Termos de Uso' })).toBeTruthy()
    expect(screen.getByText('Nenhuma cobrança é feita nesta versão.')).toBeTruthy()
    expect(window.location.pathname).toBe('/')

    fireEvent.click(within(nav).getByRole('tab', { name: 'Cookies' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Política de Cookies' })).toBeTruthy()
    expect(document.body.textContent).toContain('laudo-rapido:preferencias:v1')

    fireEvent.click(within(nav).getByRole('tab', { name: 'Privacidade' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Política de Privacidade' })).toBeTruthy()
    expect(document.body.textContent).toContain('Artur Fernandes Macêdo Vinhas')
  })

  it('visitante sem sessão vê apenas o caminho de entrada, sem atalhos protegidos', () => {
    const { container } = renderizar()
    expect(container.querySelector('.legal-app-links a[href="/login"]')).toBeTruthy()
    for (const protegida of ['/visitas', '/visitas/nova', '/planos', '/conta', '/configuracoes']) {
      expect(container.querySelector(`.legal-app-links a[href="${protegida}"]`), protegida).toBeNull()
    }
  })

  it('mantém os três documentos como conteúdo de texto, sem injetar HTML', () => {
    renderizar()
    const nav = screen.getByRole('tablist', { name: 'Documentos legais' })
    for (const nome of ['Termos de Uso', 'Cookies', 'Privacidade']) {
      expect(within(nav).getByRole('tab', { name: nome === 'Privacidade' ? nome : nome })).toBeTruthy()
    }
    expect(document.querySelector('script:not([src])')).toBeNull()
  })
})
