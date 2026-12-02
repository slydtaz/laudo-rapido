// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import HomePage from '@/app/(app)/page'
import ProvedorPreferencias from '@/components/ProvedorPreferencias'
import ToastProvider from '@/components/ToastProvider'
import { entregasSalvas, pendenciasRestantes } from '@/lib/offline/queue'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))

vi.mock('@/lib/offline/queue', () => ({
  pendenciasRestantes: vi.fn().mockResolvedValue(3),
  entregasSalvas: vi.fn().mockResolvedValue([{ id: 'a' }, { id: 'b' }]),
}))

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
    vi.mocked(pendenciasRestantes).mockResolvedValue(3)
    vi.mocked(entregasSalvas).mockResolvedValue([{ id: 'a' }, { id: 'b' }] as never)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.mocked(pendenciasRestantes).mockReset()
    vi.mocked(entregasSalvas).mockReset()
  })

  it('mostra pendências e entregas do IndexedDB quando há sessão', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) =>
        url === '/api/v1/sessao' ? respostaSessao() : Response.json({ nome: 'Técnico Teste' }),
      ),
    )

    render(comProvedores(createElement(HomePage)))

    expect(await screen.findByText('Seu resumo')).toBeTruthy()
    await waitFor(() => {
      const valores = screen.getAllByText(/^[0-9]+$/).map((no) => no.textContent)
      expect(valores).toContain('3')
      expect(valores).toContain('2')
    })
    expect(screen.getByText('Dados locais deste aparelho')).toBeTruthy()
  })

  it('mostra zero somente quando o tenant tem uma fila vazia de fato', async () => {
    vi.mocked(pendenciasRestantes).mockResolvedValue(0)
    vi.mocked(entregasSalvas).mockResolvedValue([])
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) =>
        url === '/api/v1/sessao' ? respostaSessao() : Response.json({ nome: 'Técnico Teste' }),
      ),
    )

    render(comProvedores(createElement(HomePage)))

    expect(await screen.findByText('Seu resumo')).toBeTruthy()
    const valores = screen.getAllByText(/^0$/)
    expect(valores).toHaveLength(2)
  })

  it('mostra erro de leitura, em vez de converter falha do IndexedDB em zero', async () => {
    vi.mocked(pendenciasRestantes).mockRejectedValueOnce(new Error('IndexedDB indisponível'))
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) =>
        url === '/api/v1/sessao' ? respostaSessao() : Response.json({ nome: 'Técnico Teste' }),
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
      vi.fn().mockImplementation((url: string) =>
        url === '/api/v1/sessao' ? respostaSessao('') : Response.json({ nome: 'Técnico Teste' }),
      ),
    )

    render(comProvedores(createElement(HomePage)))

    expect(await screen.findByText('Não foi possível ler os dados salvos neste aparelho.')).toBeTruthy()
  })
})
