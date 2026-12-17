// @vitest-environment jsdom

import { readFileSync } from 'node:fs'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import NavegacaoApp from '@/components/NavegacaoApp'
import ProvedorPreferencias from '@/components/ProvedorPreferencias'
import ToastProvider from '@/components/ToastProvider'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/visitas/nova',
}))

beforeEach(() => {
  window.localStorage.clear()
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ nome: 'Ana', empresa: 'Climatizar' })),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function abrirFolha() {
  const resultado = render(
    createElement(
      ProvedorPreferencias,
      null,
      createElement(ToastProvider, null, createElement(NavegacaoApp, null, createElement('div', null, 'Conteúdo'))),
    ),
  )
  fireEvent.click(resultado.container.querySelector<HTMLElement>('.app-mobile-nav .app-mais')!)
  const conteudo = resultado.container.querySelector<HTMLElement>('.app-sheet .app-sheet-conteudo')!
  Object.defineProperty(conteudo, 'scrollHeight', { configurable: true, value: 1200 })
  Object.defineProperty(conteudo, 'clientHeight', { configurable: true, value: 400 })
  conteudo.scrollTop = 0
  return { container: resultado.container, conteudo }
}

describe('folha Mais no mobile', () => {
  it('bloqueia a rolagem da página por trás da folha e libera a rolagem do conteúdo', () => {
    const { container, conteudo } = abrirFolha()
    const backdrop = container.querySelector<HTMLElement>('.app-sheet-backdrop')!

    const rodaNoBackdrop = new WheelEvent('wheel', {
      deltaY: 120,
      bubbles: true,
      cancelable: true,
    })
    backdrop.dispatchEvent(rodaNoBackdrop)
    expect(rodaNoBackdrop.defaultPrevented).toBe(true)

    const rodaNoConteudo = new WheelEvent('wheel', {
      deltaY: 120,
      bubbles: true,
      cancelable: true,
    })
    conteudo.dispatchEvent(rodaNoConteudo)
    expect(rodaNoConteudo.defaultPrevented).toBe(false)

    // Ao chegar ao fim da lista, a rolagem não vaza para a página ao fundo.
    conteudo.scrollTop = 800
    const rodaNoFim = new WheelEvent('wheel', {
      deltaY: 120,
      bubbles: true,
      cancelable: true,
    })
    conteudo.dispatchEvent(rodaNoFim)
    expect(rodaNoFim.defaultPrevented).toBe(true)
  })

  it('mantém o rodapé abaixo do backdrop e contém o overscroll', () => {
    const css = readFileSync('src/app/globals.css', 'utf8')
    expect(css).toMatch(/body:has\(\.app-shell\) > footer\s*\{[^}]*z-index:\s*0/)
    expect(css).toMatch(/\.app-sheet-backdrop\s*\{[^}]*overscroll-behavior:\s*contain/)
    expect(css).toMatch(/\.app-sheet-conteudo\s*\{[^}]*overscroll-behavior:\s*contain/)
  })
})
