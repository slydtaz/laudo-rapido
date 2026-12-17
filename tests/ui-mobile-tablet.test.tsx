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
  usePathname: () => '/',
}))

const globals = readFileSync('src/app/globals.css', 'utf8')
const admin = readFileSync('src/app/admin/admin.css', 'utf8')
const apresentacao = readFileSync(
  'src/app/(publico)/apresentacao/apresentacao.css',
  'utf8',
)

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

describe('navegação inferior no app mobile/tablet', () => {
  it('fixa a barra no rodapé no celular e vira dock centralizado no tablet', () => {
    expect(globals).toMatch(
      /@media \(max-width: 860px\) \{[\s\S]*\.app-shell \.app-mobile-nav \{[^}]*position: fixed;[^}]*\}/,
    )
    expect(globals).toMatch(
      /\.app-shell \.app-mobile-nav \{[^}]*bottom: 0;[^}]*padding:[^;]*env\(safe-area-inset-bottom\)/,
    )
    expect(globals).toMatch(
      /@media \(min-width: 641px\) and \(max-width: 860px\) \{[\s\S]*\.app-shell \.app-mobile-nav \{[^}]*width: min\(560px, calc\(100% - 24px\)\)[^}]*left: 50%[^}]*transform: translateX\(-50%\)[^}]*\}/,
    )
    expect(globals).toMatch(
      /body:has\(\.app-shell\) > footer \{[^}]*padding-bottom: calc\(88px \+ env\(safe-area-inset-bottom\)\)/,
    )
  })

  it('mostra o puxador e alvos de 44px na folha Mais', async () => {
    const { container } = render(
      createElement(
        ProvedorPreferencias,
        null,
        createElement(ToastProvider, null, createElement(NavegacaoApp, null, createElement('div', null, 'Conteúdo'))),
      ),
    )

    fireEvent.click(container.querySelector<HTMLElement>('.app-mobile-nav .app-mais')!)
    const puxador = container.querySelector('.app-sheet .app-sheet-grabber')
    expect(puxador).toBeTruthy()
    expect(puxador?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('define alvos e espaçamentos de toque no mobile/tablet', () => {
    expect(globals).toMatch(/\.app-sheet-grabber \{[^}]*width: 40px;[^}]*height: 4px;/)
    expect(globals).toMatch(
      /\.app-shell \.app-sheet-grupo-links \.app-nav-link \{[^}]*min-height: 44px;/,
    )
    expect(globals).toMatch(/\.app-shell \.app-sheet-opcao \{[^}]*min-height: 44px;/)
    expect(globals).toMatch(
      /\.app-sheet-conteudo \{[^}]*padding-bottom: calc\(24px \+ env\(safe-area-inset-bottom\)\)/,
    )
    expect(globals).toMatch(/@media \(max-width: 640px\) \{[\s\S]*padding: 16px 16px 28px;/)
    expect(globals).toMatch(
      /@media \(min-width: 641px\) and \(max-width: 860px\) \{[\s\S]*padding: 20px 24px 32px;/,
    )
  })

  it('mantém controles tocáveis no admin e respiro da home em telas pequenas', () => {
    expect(admin).toMatch(
      /@media \(max-width: 760px\) \{[\s\S]*\.admin-root (input|select)[^{]*\{[^}]*font-size: 16px;[^}]*min-height: 44px;/,
    )
    expect(admin).toMatch(
      /@media \(max-width: 760px\) \{[\s\S]*\.admin-btn \{[^}]*min-height: 44px;/,
    )
    expect(apresentacao).toMatch(
      /@media \(max-width: 479px\) \{[\s\S]*\.lp-section \{[^}]*padding-block: 2\.6rem;/,
    )
  })
})
