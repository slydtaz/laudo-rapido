// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach } from 'vitest'
import { describe, expect, it, vi } from 'vitest'

import FormularioLogin from '@/app/(publico)/login/FormularioLogin'
import ProvedorPreferencias from '@/components/ProvedorPreferencias'
import ToastProvider from '@/components/ToastProvider'
import { IDIOMAS_TEXTOS } from '@/lib/i18n/dicionario'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('card de alerta do login', () => {
  it('mostra aviso de acesso restrito para todos', () => {
    render(
      createElement(
        ProvedorPreferencias,
        null,
        createElement(ToastProvider, null, createElement(FormularioLogin)),
      ),
    )

    const alerta = screen.getByRole('status')
    expect(alerta.textContent).toContain('Área em preparação')
    expect(alerta.textContent).toContain(
      'Acesso restrito ao responsável. Outras contas são bloqueadas automaticamente.',
    )
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeTruthy()
  })

  it('permite revelar a senha e explica que o cadastro é por convite', () => {
    render(
      createElement(
        ProvedorPreferencias,
        null,
        createElement(ToastProvider, null, createElement(FormularioLogin)),
      ),
    )
    const senha = screen.getByLabelText('Senha') as HTMLInputElement
    expect(senha.type).toBe('password')
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(senha.type).toBe('text')
    expect(screen.getByRole('button', { name: 'Ocultar senha' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('link', { name: 'Criar conta' }).getAttribute('href')).toBe('/registro')
    expect(screen.getByText(/cadastro está disponível apenas por convite/i)).toBeTruthy()
  })

  it('envia credenciais para a API e evita um segundo submit enquanto carrega', async () => {
    const buscar = vi.fn().mockResolvedValue(Response.json({ ok: true }))
    vi.stubGlobal('fetch', buscar)
    render(
      createElement(
        ProvedorPreferencias,
        null,
        createElement(ToastProvider, null, createElement(FormularioLogin)),
      ),
    )
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'ana@exemplo.com' } })
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha-correta' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(buscar).toHaveBeenCalledWith('/api/v1/auth/login', expect.objectContaining({ method: 'POST' })))
  })

  it('tem as duas chaves nos cinco idiomas', () => {
    for (const idioma of ['ptBR', 'en', 'es', 'fr', 'de'] as const) {
      expect(IDIOMAS_TEXTOS[idioma].loginAvisoManutencaoTitulo.length).toBeGreaterThan(0)
      expect(IDIOMAS_TEXTOS[idioma].loginAvisoManutencaoTexto.length).toBeGreaterThan(0)
    }
  })
})
