// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { createElement } from 'react'

import HomePage from '@/app/(app)/page'
import ProvedorPreferencias from '@/components/ProvedorPreferencias'
import { entregasSalvas, pendenciasRestantes } from '@/lib/offline/queue'

vi.mock('@/lib/offline/queue', () => ({
  pendenciasRestantes: vi.fn(),
  entregasSalvas: vi.fn(),
}))

let fetchMock: ReturnType<typeof vi.fn>

function respostaSessao(empresaId = 'empresa-1') {
  return {
    ok: true,
    json: async () => ({ empresaId }),
  } as Response
}

function renderizarInicio() {
  return render(
    createElement(ProvedorPreferencias, null, createElement(HomePage)),
  )
}

describe('painel inicial do técnico', () => {
  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    vi.mocked(pendenciasRestantes).mockReset()
    vi.mocked(entregasSalvas).mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    window.localStorage.clear()
  })

  it('mantém o resumo em carregamento até que os dados locais sejam lidos', () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => undefined))
    renderizarInicio()

    expect(screen.getByRole('status', { name: 'Carregando resumo' })).toBeTruthy()
    expect(screen.queryByText('0')).toBeNull()
  })

  it('exibe dois cartões locais consistentes e aceita zero como resultado real', async () => {
    fetchMock.mockResolvedValue(respostaSessao())
    vi.mocked(pendenciasRestantes).mockResolvedValue(0)
    vi.mocked(entregasSalvas).mockResolvedValue(
      Array.from({ length: 2 }, () => ({})) as unknown as Awaited<ReturnType<typeof entregasSalvas>>,
    )
    renderizarInicio()

    expect(await screen.findByText('0')).toBeTruthy()
    expect(screen.getByText('2')).toBeTruthy()
    expect(screen.getByText(/salvos neste aparelho/i)).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Configurações|Planos|Histórico/ })).toBeNull()
  })

  it('mostra erro e permite tentar novamente quando a sessão não pode ser lida', async () => {
    fetchMock
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockResolvedValueOnce(respostaSessao())
    vi.mocked(pendenciasRestantes).mockResolvedValue(2)
    vi.mocked(entregasSalvas).mockResolvedValue(
      Array.from({ length: 1 }, () => ({})) as unknown as Awaited<ReturnType<typeof entregasSalvas>>,
    )
    renderizarInicio()

    expect(await screen.findByText('Não foi possível carregar os dados deste aparelho.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByText('2')).toBeTruthy()
    expect(screen.getByText('1')).toBeTruthy()
  })
})
