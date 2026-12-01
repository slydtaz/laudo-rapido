// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ProvedorPreferencias from '@/components/ProvedorPreferencias'
import ToastProvider from '@/components/ToastProvider'
import HomePage from '@/app/(app)/page'
import FormularioLogin from '@/app/(publico)/login/FormularioLogin'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))

afterEach(() => {
  window.history.replaceState({}, '', '/')
})

afterEach(() => cleanup())

function comProvedores(conteudo: React.ReactNode) {
  return createElement(
    ProvedorPreferencias,
    null,
    createElement(ToastProvider, null, conteudo),
  )
}

describe('telas principais', () => {
  it('início tem ação principal e atalhos nomeados', () => {
    render(comProvedores(createElement(HomePage)))

    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Registrar nova visita' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Configurações/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Planos/ })).toBeTruthy()
  })

  it('login tem rótulos associados e botão com nome estável', () => {
    render(comProvedores(createElement(FormularioLogin)))

    expect(screen.getByLabelText('E-mail')).toBeTruthy()
    expect(screen.getByLabelText('Senha')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeTruthy()
  })

  it('explica o desafio 2FA e aceita o fluxo com código de recuperação', async () => {
    window.history.replaceState({}, '', '/login?oauth2fa=1')
    render(comProvedores(createElement(FormularioLogin)))

    expect(
      await screen.findByLabelText('Código de seis dígitos ou código de recuperação'),
    ).toBeTruthy()
    expect(screen.getByText(/Digite o código de seis dígitos ou um código de recuperação/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Verificar e entrar' })).toBeTruthy()
  })

  it('mantém foco visível e respeito a movimento reduzido nos tokens', () => {
    const css = readFileSync('src/app/globals.css', 'utf8')
    expect(css).toContain('*:focus-visible')
    expect(css).toContain('prefers-reduced-motion')
    expect(css).toContain("[data-motion='reduzido']")
  })
})
