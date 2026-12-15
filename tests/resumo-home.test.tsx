// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import HomePage from '@/app/(app)/page'
import ProvedorPreferencias from '@/components/ProvedorPreferencias'
import ToastProvider from '@/components/ToastProvider'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))

const filaMocks = vi.hoisted(() => ({
  pendenciasRestantes: vi.fn(),
  entregasSalvas: vi.fn(),
}))

vi.mock('@/lib/offline/queue', () => filaMocks)

function comProvedores(conteudo: React.ReactNode) {
  return createElement(
    ProvedorPreferencias,
    null,
    createElement(ToastProvider, null, conteudo),
  )
}

function respostaSessao(empresaId = 'empresa-1') {
  return Response.json({ empresaId })
}

describe('resumo local na home', () => {
  beforeEach(() => {
    window.localStorage.clear()
    filaMocks.pendenciasRestantes.mockResolvedValue(3)
    filaMocks.entregasSalvas.mockResolvedValue([{ id: 'a' }, { id: 'b' }])
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('mostra pendências e entregas do IndexedDB quando há sessão', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) =>
        Promise.resolve(url === '/api/v1/sessao' ? respostaSessao() : Response.json({ nome: 'Técnico Teste' })),
      ),
    )

    render(comProvedores(createElement(HomePage)))

    expect(await screen.findByText('Seu resumo')).toBeTruthy()
    await waitFor(() => {
      const valores = screen.getAllByText(/^[0-9]+$/).map((no) => no.textContent)
      expect(valores).toContain('3')
      expect(valores).toContain('2')
    })
    expect(screen.getAllByText('Dados locais deste aparelho').length).toBeGreaterThan(0)
  })

  it('mostra zero somente quando o tenant tem uma fila vazia de fato', async () => {
    filaMocks.pendenciasRestantes.mockResolvedValue(0)
    filaMocks.entregasSalvas.mockResolvedValue([])
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) =>
        Promise.resolve(url === '/api/v1/sessao' ? respostaSessao() : Response.json({ nome: 'Técnico Teste' })),
      ),
    )

    render(comProvedores(createElement(HomePage)))

    expect(await screen.findByText('Seu resumo')).toBeTruthy()
    const valores = screen.getAllByText(/^0$/)
    expect(valores).toHaveLength(2)
  })

  it('mostra erro de leitura, em vez de converter falha do IndexedDB em zero', async () => {
    filaMocks.pendenciasRestantes.mockRejectedValueOnce(new Error('IndexedDB indisponível'))
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) =>
        Promise.resolve(url === '/api/v1/sessao' ? respostaSessao() : Response.json({ nome: 'Técnico Teste' })),
      ),
    )

    render(comProvedores(createElement(HomePage)))

    expect(await screen.findByText('Não foi possível ler os dados salvos neste aparelho.')).toBeTruthy()
    expect(screen.queryByText(/^0$/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeTruthy()
  })

  it('falha de forma explícita quando a sessão não retorna o tenant', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url === '/api/v1/sessao') return Promise.resolve(respostaSessao(''))
        if (url === '/api/v1/conta/admin') {
          return Promise.resolve(new Response(null, { status: 404 }))
        }
        return Promise.resolve(Response.json({ nome: 'Técnico Teste' }))
      }),
    )

    render(comProvedores(createElement(HomePage)))

    expect(await screen.findByText('Não foi possível ler os dados salvos neste aparelho.')).toBeTruthy()
  })
})
