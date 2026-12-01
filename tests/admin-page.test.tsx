// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import AdminPage from '@/app/(app)/admin/page'
import ProvedorPreferencias from '@/components/ProvedorPreferencias'
import NavegacaoApp from '@/components/NavegacaoApp'
import { CHAVE_PREFERENCIAS, PREFERENCIAS_PADRAO } from '@/lib/config/preferencias'

vi.mock('next/navigation', () => ({ usePathname: () => '/admin' }))

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

function renderizarPainel() {
  return render(createElement(ProvedorPreferencias, null, createElement('div', null, createElement(NavegacaoApp), createElement(AdminPage))))
}

describe('console administrativo (interface demonstrativa)', () => {
  it('traduz a entrada do painel administrativo no idioma selecionado', async () => {
    window.localStorage.setItem(
      CHAVE_PREFERENCIAS,
      JSON.stringify({ ...PREFERENCIAS_PADRAO, idioma: 'es' }),
    )
    renderizarPainel()

    expect(await screen.findByRole('link', { name: /Administración/ })).toBeTruthy()
  })

  it('identifica claramente que os dados são fictícios', async () => {
    renderizarPainel()

    expect(await screen.findByRole('heading', { name: 'Painel administrativo' })).toBeTruthy()
    expect(screen.getByText(/Dados fictícios/)).toBeTruthy()
    expect(screen.getByText('1.284')).toBeTruthy()
  })

  it('mantém o cabeçalho como ponto de entrada e remove ação de atualização sem integração', async () => {
    renderizarPainel()

    expect(await screen.findByRole('heading', { name: 'Painel administrativo' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Atualizar' })).toBeNull()
    expect(screen.getByText(/Integração pendente/)).toBeTruthy()
  })

  it('permite investigar uma ocorrência e fechar o diálogo com Escape', async () => {
    renderizarPainel()

    const evento = await screen.findByRole('button', { name: /Pico de requisições/ })
    fireEvent.click(evento)

    expect(screen.getByRole('dialog', { name: 'Detalhes da ocorrência' })).toBeTruthy()
    expect(screen.getAllByText('203.0.113.24').length).toBeGreaterThan(1)
    expect(screen.getByText('req_demo_7F2A')).toBeTruthy()
    expect(screen.getByText('Status HTTP: 429')).toBeTruthy()
    expect(screen.getByText('Limite de taxa / login')).toBeTruthy()

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(evento))
  })

  it('mantém o bloqueio indisponível enquanto não existe integração real', async () => {
    renderizarPainel()

    fireEvent.click(await screen.findByRole('tab', { name: 'Tráfego e IPs' }))

    const bloquear = screen.getByRole('button', { name: 'Bloquear IP' })
    expect(bloquear.hasAttribute('disabled')).toBe(true)
    expect(screen.getByText(/Endereço reservado para exemplos/)).toBeTruthy()
  })

  it('mostra indicadores de saturação na área de APIs', async () => {
    renderizarPainel()

    fireEvent.click(await screen.findByRole('tab', { name: 'APIs' }))

    expect(screen.getByText('Saturação da infraestrutura')).toBeTruthy()
    expect(screen.getByText('Pool de conexões')).toBeTruthy()
    expect(screen.getByText(/Indicadores ilustrativos de capacidade/)).toBeTruthy()
  })

  it('não oferece atualização inerte na área de APIs', async () => {
    renderizarPainel()

    fireEvent.click(await screen.findByRole('tab', { name: 'APIs' }))

    expect(screen.queryByRole('button', { name: 'Atualizar' })).toBeNull()
  })

  it('navega entre abas com setas e mantém a semântica de tab acessível', async () => {
    renderizarPainel()

    for (const tab of screen.getAllByRole('tab')) {
      const panelId = tab.getAttribute('aria-controls')
      expect(panelId).toBeTruthy()
      if (panelId) expect(document.getElementById(panelId)).toBeTruthy()
    }

    const overview = await screen.findByRole('tab', { name: 'Visão geral' })
    fireEvent.keyDown(overview, { key: 'ArrowRight' })

    const traffic = screen.getByRole('tab', { name: 'Tráfego e IPs' })
    expect(document.activeElement).toBe(traffic)
    expect(traffic.getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe('admin-tab-traffic')

    fireEvent.keyDown(traffic, { key: 'End' })
    const audit = screen.getByRole('tab', { name: 'Auditoria' })
    expect(document.activeElement).toBe(audit)
    expect(audit.getAttribute('aria-selected')).toBe('true')
  })

  it('localiza eventos, auditoria e números no idioma selecionado', async () => {
    window.localStorage.setItem(
      CHAVE_PREFERENCIAS,
      JSON.stringify({ ...PREFERENCIAS_PADRAO, idioma: 'en' }),
    )
    renderizarPainel()

    expect(await screen.findByRole('heading', { name: 'Admin dashboard' })).toBeTruthy()
    expect(screen.getByText('1,284')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: 'Events' }))
    const busca = screen.getByRole('searchbox', { name: 'Search by IP, route or event' })
    fireEvent.change(busca, { target: { value: 'route scanning' } })
    expect(await screen.findByText('Route scanning')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: 'APIs' }))
    expect(screen.getByText('12.8K')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: 'Audit' }))
    expect(screen.getByText('Alert rule viewed')).toBeTruthy()
  })

  it('exibe apenas indicadores agregados na área de usuários', async () => {
    renderizarPainel()

    fireEvent.click(await screen.findByRole('tab', { name: 'Usuários' }))

    expect(screen.getByText('Contas cadastradas')).toBeTruthy()
    expect(screen.getByText('Privacidade por padrão')).toBeTruthy()
    expect(screen.queryByText(/@/)).toBeNull()
  })
})
