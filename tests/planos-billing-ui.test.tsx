// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const estado = vi.hoisted(() => ({
  atual: 'gratuito',
  gerenciada: false,
}))

vi.mock('@/lib/saas/usePlano', () => ({
  usePlano: () => ({
    dados: {
      plano: {
        id: estado.atual,
        status: 'ativa',
        recursos: {
          anuncios: false,
          sso: false,
          api: false,
          auditoriaExportavel: false,
          marcaPropria: false,
          modelosPersonalizados: estado.atual !== 'gratuito',
          limiteLaudosDia: estado.atual === 'gratuito' ? 2 : null,
          suporte: estado.atual === 'gratuito' ? 'comunidade' : 'email',
          retencaoAuditoriaDias: 7,
        },
        assentos: null,
        periodoFim: null,
      },
      uso: { laudosCriadosHoje: 0, limiteLaudosDia: 2 },
      billing: { ativo: true, gateway: 'asaas', planos: ['pro', 'equipe'] },
      assinatura: {
        origem: estado.gerenciada ? 'gateway' : null,
        gerenciada: estado.gerenciada,
        statusGateway: estado.gerenciada ? 'ativa' : null,
      },
      anuncios: {},
    },
    carregando: false,
    erro: false,
    recarregar: vi.fn(),
  }),
}))

import PlanosPage from '@/app/(app)/planos/page'
import ProvedorPreferencias from '@/components/ProvedorPreferencias'

beforeEach(() => {
  estado.atual = 'gratuito'
  estado.gerenciada = false
  window.localStorage.clear()
  window.history.replaceState({}, '', '/planos')
})

afterEach(() => cleanup())

describe('tela de planos com billing Asaas ativo', () => {
  it('mostra catálogo, botão de assinar e não mostra o card de bloqueio', () => {
    render(
      <ProvedorPreferencias>
        <PlanosPage />
      </ProvedorPreferencias>,
    )

    expect(screen.queryByRole('heading', { name: 'Planos pagos chegando em breve' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Assinar Pro' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Assinar Equipe' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Falar com a gente' }).getAttribute('href')).toMatch(
      /^mailto:/,
    )
    expect(screen.getByText('Seu plano atual')).toBeTruthy()
  })

  it('mostra cancelamento para assinatura gerenciada pelo gateway', () => {
    estado.atual = 'pro'
    estado.gerenciada = true
    render(
      <ProvedorPreferencias>
        <PlanosPage />
      </ProvedorPreferencias>,
    )

    expect(screen.getByText('Assinatura gerenciada pelo Asaas')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Cancelar assinatura' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Assinar Pro' })).toBeNull()
  })
})
