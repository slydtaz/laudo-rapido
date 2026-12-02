// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import ProvedorPreferencias from '@/components/ProvedorPreferencias'
import ToastProvider from '@/components/ToastProvider'
import HomePage from '@/app/(app)/page'
import FormularioLogin from '@/app/(publico)/login/FormularioLogin'

const filaMocks = vi.hoisted(() => ({
  pendenciasRestantes: vi.fn(),
  entregasSalvas: vi.fn(),
}))

vi.mock('@/lib/offline/queue', () => filaMocks)

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))

function comProvedores(conteudo: React.ReactNode) {
  return createElement(
    ProvedorPreferencias,
    null,
    createElement(ToastProvider, null, conteudo),
  )
}

beforeEach(() => {
  window.localStorage.clear()
  filaMocks.pendenciasRestantes.mockResolvedValue(0)
  filaMocks.entregasSalvas.mockResolvedValue([])
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('telas principais', () => {
  it('início tem ação principal e atalhos nomeados', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) =>
        Promise.resolve(
          url === '/api/v1/sessao'
            ? Response.json({ empresaId: 'empresa-ui' })
            : Response.json({ nome: 'Técnico Teste' }),
        ),
      ),
    )

    render(comProvedores(createElement(HomePage)))

    expect(await screen.findByRole('heading', { level: 1, name: /Técnico/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Registrar nova visita' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Histórico de laudos/ })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Configurações/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /Planos/ })).toBeNull()
    expect(screen.queryByText('Acesso rápido')).toBeNull()
  })

  it('login tem rótulos associados e botão com nome estável', () => {
    render(comProvedores(createElement(FormularioLogin)))

    expect(screen.getByLabelText('E-mail')).toBeTruthy()
    expect(screen.getByLabelText('Senha')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeTruthy()
  })

  it('mantém foco visível e deixa o FX do site controlar movimento', () => {
    const css = readFileSync('src/app/globals.css', 'utf8')
    expect(css).toContain('*:focus-visible')
    expect(css).not.toMatch(/@media\\s*\\(prefers-reduced-motion:\\s*reduce\\)/)
    expect(css).toContain("[data-motion='reduzido']")
    expect(css).toContain('.global-mesh::before')
    expect(css).toContain('@keyframes global-mesh-blob-one')
    expect(css).toContain('@keyframes global-mesh-blob-two')
    expect(css).toContain("[data-motion='reduzido'] .global-mesh::before")
    expect(css).toContain('.product-button-shine')
    expect(css).toContain('.product-button-pushable')
    expect(css).not.toContain('lr-edge-orbit')
    expect(css).not.toContain('offset-path:')
  })
})
