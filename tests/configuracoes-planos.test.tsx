// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import ConfiguracoesPage from '@/app/(app)/configuracoes/page'
import PlanosPage from '@/app/(app)/planos/page'
import ProvedorConfiguracao from '@/components/ProvedorConfiguracao'
import ProvedorPreferencias from '@/components/ProvedorPreferencias'
import ToastProvider from '@/components/ToastProvider'
import { CHAVE_PREFERENCIAS } from '@/lib/config/preferencias'
import type { Configuracao } from '@/lib/configuracao/modelo'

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

function comConfiguracao(conteudo: React.ReactNode) {
  return render(comProvedores(createElement(ProvedorConfiguracao, null, conteudo)))
}

describe('configurações e planos', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('persiste tema, idioma, movimento, auto-sync e tamanho de texto', async () => {
    const { container } = render(comProvedores(createElement(ConfiguracoesPage)))

    fireEvent.click(screen.getByRole('button', { name: 'Escuro' }))
    fireEvent.click(screen.getByRole('button', { name: 'Reduzido' }))
    fireEvent.click(screen.getByLabelText('Envio automático'))
    fireEvent.click(screen.getByRole('button', { name: 'Grande' }))
    fireEvent.change(screen.getByLabelText('Idioma'), { target: { value: 'en' } })

    await waitFor(() => {
      const salvo = JSON.parse(
        window.localStorage.getItem(CHAVE_PREFERENCIAS) ?? '{}',
      )
      expect(salvo).toMatchObject({
        tema: 'escuro',
        idioma: 'en',
        movimento: 'reduzido',
        autoSync: false,
        tamanhoTexto: 'grande',
      })
    })

    expect(document.documentElement.dataset.theme).toBe('escuro')
    expect(document.documentElement.dataset.motion).toBe('reduzido')
    expect(document.documentElement.dataset.texto).toBe('grande')
    expect(document.documentElement.lang).toBe('en')
    expect(container.querySelectorAll('form')).toHaveLength(1)
  })

  it('persiste a paleta de cores escolhida', async () => {
    render(comProvedores(createElement(ConfiguracoesPage)))

    fireEvent.click(screen.getByRole('button', { name: 'Oceano' }))

    await waitFor(() => {
      const salvo = JSON.parse(
        window.localStorage.getItem(CHAVE_PREFERENCIAS) ?? '{}',
      )
      expect(salvo.paleta).toBe('oceano')
      expect(document.documentElement.dataset.paleta).toBe('oceano')
    })
  })

  it('mostra o card de bloqueio sem formulário nem dados de pagamento', () => {
    const { container } = render(comProvedores(createElement(PlanosPage)))

    expect(screen.getByRole('heading', { name: 'Planos pagos chegando em breve' })).toBeTruthy()
    expect(container.querySelectorAll('.plans-card')).toHaveLength(0)
    expect(screen.queryByText('R$ 29,90')).toBeNull()
    expect(screen.queryByText('R$ 79,90')).toBeNull()
    expect(screen.queryByText('Sob consulta')).toBeNull()
    expect(container.querySelector('form')).toBeNull()
    expect(container.querySelector('input')).toBeNull()
    expect(screen.queryByText(/checkout|cartão de crédito|dados de pagamento/i)).toBeNull()
  })

  it('/planos bloqueado ignora o catálogo do provider e não repete links legais do rodapé', async () => {
    const config: Configuracao = {
      versao: 1,
      textos: {},
      planos: [
        {
          id: 'planoPro',
          nome: 'Pro do catálogo editorial',
          preco: 'R$ 9,99',
          dica: 'Dica vinda da configuração',
          itens: 'Tudo do Gratuito;Sem anúncios',
        },
      ],
    }
    const buscar = vi.fn().mockResolvedValue(Response.json(config))
    vi.stubGlobal('fetch', buscar)

    const { container } = comConfiguracao(createElement(PlanosPage))

    await waitFor(() => expect(buscar).toHaveBeenCalled())
    expect(screen.getByRole('heading', { name: 'Planos pagos chegando em breve' })).toBeTruthy()
    expect(screen.queryByText('Pro do catálogo editorial')).toBeNull()
    expect(screen.queryByText('R$ 9,99')).toBeNull()
    expect(screen.queryByText('R$ 29,90')).toBeNull()
    expect(container.querySelector('form')).toBeNull()
    expect(screen.queryByRole('link', { name: 'Termos de Uso' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Privacidade' })).toBeNull()
  })

  it('não renderiza conteúdo vindo da configuração na tela bloqueada', async () => {
    const nome = '<script>alert(1)</script>'
    const config: Configuracao = {
      versao: 1,
      textos: {},
      planos: [{ id: 'planoGratuito', nome, preco: 'R$ 0', dica: '', itens: '' }],
    }
    const buscar = vi.fn().mockResolvedValue(Response.json(config))
    vi.stubGlobal('fetch', buscar)

    const { container } = comConfiguracao(createElement(PlanosPage))

    await waitFor(() => expect(buscar).toHaveBeenCalled())
    expect(screen.getByRole('heading', { name: 'Planos pagos chegando em breve' })).toBeTruthy()
    expect(container.querySelector('script')).toBeNull()
    expect(container.textContent).not.toContain('alert(1)')
  })

  it('não exibe promessas proibidas vindas da configuração', async () => {
    const config: Configuracao = {
      versao: 1,
      textos: {},
      planos: [
        {
          id: 'planoPro',
          nome: 'Pro com até 5 técnicos e SLA',
          preco: 'R$ 29,90',
          dica: 'Suporte prioritário e 12 meses de histórico',
          itens: 'API;Gerente de conta;Usuários ilimitados',
        },
      ],
    }
    const buscar = vi.fn().mockResolvedValue(Response.json(config))
    vi.stubGlobal('fetch', buscar)

    const { container } = comConfiguracao(createElement(PlanosPage))

    await waitFor(() => expect(buscar).toHaveBeenCalled())
    for (const termo of [
      'até 5 técnicos',
      'SLA',
      'suporte prioritário',
      '12 meses',
      'API',
      'gerente de conta',
      'usuários ilimitados',
    ]) {
      expect(container.textContent?.toLowerCase().includes(termo.toLowerCase()), termo).toBe(
        false,
      )
    }
    expect(screen.queryByText('Pro')).toBeNull()
  })

  it('não exibe mais o editor de conteúdo nas configurações', async () => {
    comConfiguracao(createElement(ConfiguracoesPage))
    await screen.findByRole('heading', { name: 'Configurações' })
    expect(screen.queryByText('Conteúdo')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull()
  })
})
