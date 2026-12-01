// @vitest-environment jsdom

import { render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import ProvedorPreferencias from '@/components/ProvedorPreferencias'
import ToastProvider from '@/components/ToastProvider'
import HomePage from '@/app/(app)/page'
import FormularioLogin from '@/app/(publico)/login/FormularioLogin'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))

vi.mock('@/lib/offline/queue', () => ({
  pendenciasRestantes: vi.fn(() => new Promise(() => undefined)),
  entregasSalvas: vi.fn(() => new Promise(() => undefined)),
}))

function comProvedores(conteudo: React.ReactNode) {
  return createElement(
    ProvedorPreferencias,
    null,
    createElement(ToastProvider, null, conteudo),
  )
}

describe('telas principais', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => undefined)))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('início prioriza a ação principal sem duplicar a navegação persistente', () => {
    render(comProvedores(createElement(HomePage)))

    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Registrar nova visita' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Configurações|Planos|Histórico/ })).toBeNull()
  })

  it('login tem rótulos associados e botão com nome estável', () => {
    render(comProvedores(createElement(FormularioLogin)))

    expect(screen.getByLabelText('E-mail')).toBeTruthy()
    expect(screen.getByLabelText('Senha')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeTruthy()
  })

  it('mantém foco visível e respeito a movimento reduzido nos tokens', () => {
    const css = readFileSync('src/app/globals.css', 'utf8')
    expect(css).toContain('*:focus-visible')
    expect(css).toContain('prefers-reduced-motion')
    expect(css).toContain("[data-motion='reduzido']")
    expect(css).toContain('.admin-modal { animation: none; }')
    expect(css).toContain('.admin-tab, .admin-saturation-fill { transition: none; }')
  })
})
