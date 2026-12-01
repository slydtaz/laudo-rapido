// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
    cleanup()
    vi.unstubAllGlobals()
    window.localStorage.clear()
  })

  it('mantém o resumo em carregamento até que os dados locais sejam lidos', () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => undefined))
    renderizarInicio()

    const resumo = screen.getByRole('region', { name: 'Seu resumo' })
    const status = screen.getByRole('status', { name: 'Carregando resumo' })
    expect(status).toBeTruthy()
    expect(within(status).getByText('Carregando resumo')).toBeTruthy()
    expect(status.getAttribute('aria-busy')).toBe('true')
    expect(resumo.hasAttribute('aria-busy')).toBe(false)
    expect(within(resumo).queryByText('0')).toBeNull()
  })

  it('exibe dois cartões locais consistentes e aceita zero como resultado real', async () => {
    fetchMock.mockResolvedValue(respostaSessao())
    vi.mocked(pendenciasRestantes).mockResolvedValue(0)
    vi.mocked(entregasSalvas).mockResolvedValue(
      Array.from({ length: 2 }, () => ({})) as unknown as Awaited<ReturnType<typeof entregasSalvas>>,
    )
    renderizarInicio()

    await waitFor(() => {
      const resumo = screen.getByRole('region', { name: 'Seu resumo' })
      const contagens = within(resumo).getAllByText(/^(0|2)$/).map((item) => item.textContent).sort()
      expect(contagens).toEqual(['0', '2'])
    })
    expect(within(screen.getByRole('region', { name: 'Seu resumo' })).getByText('Contagens locais salvas neste aparelho.')).toBeTruthy()
    expect(pendenciasRestantes).toHaveBeenCalledWith('empresa-1')
    expect(entregasSalvas).toHaveBeenCalledWith('empresa-1')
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
    const tentar = screen.getByRole('button', { name: 'Tentar novamente' })
    expect(screen.getByRole('status').contains(tentar)).toBe(false)
    fireEvent.click(tentar)

    expect(await screen.findByText('2')).toBeTruthy()
    expect(screen.getByText('1')).toBeTruthy()
  })

  it('não atribui falha de leitura local à conexão', async () => {
    fetchMock.mockResolvedValue(respostaSessao())
    vi.mocked(pendenciasRestantes).mockRejectedValueOnce(new Error('IndexedDB indisponível'))
    vi.mocked(entregasSalvas).mockResolvedValue(
      Array.from({ length: 1 }, () => ({})) as unknown as Awaited<ReturnType<typeof entregasSalvas>>,
    )
    renderizarInicio()

    expect(
      await screen.findByText('Os registros locais permanecem salvos. Tente novamente em instantes.'),
    ).toBeTruthy()
    expect(within(screen.getByRole('status')).queryByText(/conexão|conectado/i)).toBeNull()
  })
})
