// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const estado = vi.hoisted(() => ({
  pathname: '/visitas',
  gratuito: true,
}))

const detectarMock = vi.hoisted(() => vi.fn<() => Promise<boolean>>())

vi.mock('next/navigation', () => ({
  usePathname: () => estado.pathname,
}))

vi.mock('@/lib/anuncios/detector', () => ({
  detectarAdblock: detectarMock,
}))

vi.mock('@/lib/saas/usePlano', () => ({
  usePlano: () => ({
    dados: {
      plano: {
        id: estado.gratuito ? 'gratuito' : 'pro',
        status: 'ativa',
        recursos: {
          anuncios: estado.gratuito,
          sso: false,
          api: false,
          auditoriaExportavel: false,
          marcaPropria: false,
          modelosPersonalizados: !estado.gratuito,
          limiteLaudosDia: estado.gratuito ? 2 : null,
          suporte: 'comunidade',
          retencaoAuditoriaDias: 7,
        },
        assentos: null,
        periodoFim: null,
      },
      anuncios: {},
    },
    carregando: false,
    erro: false,
    recarregar: vi.fn(),
  }),
}))

import BloqueioAdblock from '@/components/BloqueioAdblock'
import ProvedorPreferencias from '@/components/ProvedorPreferencias'

beforeEach(() => {
  estado.pathname = '/visitas'
  estado.gratuito = true
  detectarMock.mockReset()
  window.localStorage.clear()
})

afterEach(() => cleanup())

describe('bloqueio de adblock no plano Gratuito', () => {
  it('mostra o diálogo quando o bloqueador é detectado e some após verificar sem bloqueador', async () => {
    detectarMock.mockResolvedValueOnce(true).mockResolvedValueOnce(false)
    render(
      <ProvedorPreferencias>
        <BloqueioAdblock />
      </ProvedorPreferencias>,
    )

    const dialogo = await screen.findByRole('dialog')
    expect(dialogo.getAttribute('aria-modal')).toBe('true')
    expect(screen.getByRole('heading', { name: /Desative o bloqueador/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver planos pagos' }).getAttribute('href')).toBe(
      '/planos',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Já desativei, verificar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(detectarMock).toHaveBeenCalledTimes(2)
  })

  it('mostra aviso quando o bloqueador continua ativo', async () => {
    detectarMock.mockResolvedValue(true)
    render(
      <ProvedorPreferencias>
        <BloqueioAdblock />
      </ProvedorPreferencias>,
    )

    await screen.findByRole('dialog')
    fireEvent.click(screen.getByRole('button', { name: 'Já desativei, verificar' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('não aparece em plano pago nem na tela de planos', async () => {
    estado.gratuito = false
    detectarMock.mockResolvedValue(true)
    const { unmount } = render(
      <ProvedorPreferencias>
        <BloqueioAdblock />
      </ProvedorPreferencias>,
    )
    await waitFor(() => expect(detectarMock).not.toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).toBeNull()
    unmount()

    estado.gratuito = true
    estado.pathname = '/planos'
    detectarMock.mockResolvedValue(true)
    render(
      <ProvedorPreferencias>
        <BloqueioAdblock />
      </ProvedorPreferencias>,
    )
    await waitFor(() => expect(detectarMock).toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
