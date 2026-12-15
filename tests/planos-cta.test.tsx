// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const planoAtual = vi.hoisted(() => ({ id: 'gratuito' as string, carregando: false }))

vi.mock('@/lib/saas/usePlano', () => ({
  usePlano: () => ({
    dados: planoAtual.carregando
      ? null
      : {
          plano: {
            id: planoAtual.id,
            status: 'ativa',
            recursos: {
              anuncios: planoAtual.id === 'gratuito',
              sso: false,
              api: false,
              auditoriaExportavel: false,
              marcaPropria: false,
              suporte: 'comunidade',
              retencaoAuditoriaDias: 7,
            },
            assentos: null,
            periodoFim: null,
          },
          anuncios: {},
        },
    carregando: planoAtual.carregando,
    erro: false,
  }),
}))

import PlanosPage from '@/app/(app)/planos/page'
import ProvedorPreferencias from '@/components/ProvedorPreferencias'

function renderizar() {
  return render(
    <ProvedorPreferencias>
      <PlanosPage />
    </ProvedorPreferencias>,
  )
}

beforeEach(() => {
  planoAtual.id = 'gratuito'
  planoAtual.carregando = false
  window.localStorage.clear()
})

afterEach(() => cleanup())

describe('tela de planos bloqueada até os planos pagos existirem', () => {
  it('mostra o card de aviso, o plano atual e nenhum CTA de contratação', () => {
    renderizar()

    expect(screen.getByRole('heading', { name: 'Planos pagos chegando em breve' })).toBeTruthy()
    expect(screen.getByText(/Estamos preparando a contratação dos planos pagos/)).toBeTruthy()
    expect(screen.getByText('Seu plano atual: Gratuito')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar ao início' }).getAttribute('href')).toBe('/')
    expect(screen.queryByRole('link', { name: 'Solicitar este plano' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Entrar para acessar' })).toBeNull()
    expect(document.querySelectorAll('.plans-card')).toHaveLength(0)
    expect(screen.queryByText('R$ 29,90')).toBeNull()
    expect(screen.queryByText('R$ 79,90')).toBeNull()
  })

  it('mostra o plano pago atual sem liberar os demais planos', () => {
    planoAtual.id = 'pro'
    renderizar()

    expect(screen.getByText('Seu plano atual: Pro')).toBeTruthy()
    expect(document.querySelectorAll('.plans-card')).toHaveLength(0)
  })

  it('não mostra o plano atual enquanto o plano efetivo está carregando', () => {
    planoAtual.carregando = true
    renderizar()

    expect(screen.getByRole('heading', { name: 'Planos pagos chegando em breve' })).toBeTruthy()
    expect(screen.queryByText(/Seu plano atual/)).toBeNull()
  })
})
