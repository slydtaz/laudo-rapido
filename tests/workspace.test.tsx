// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ToastProvider from '@/components/ToastProvider'
import WorkspaceDesign from '@/components/WorkspaceDesign'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('equipe e workspace', () => {
  it('mostra membros reais, papéis e mantém convite desativado', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({
          membros: [
            {
              id: 'membro-1',
              nome: 'Revisão Preview',
              email: 'preview@laudorapido.dev',
              papel: 'proprietario',
              prioridade: 'alta',
              statusMembro: 'ativo',
              criadoEm: '2026-12-01T10:00:00.000Z',
            },
          ],
        }),
      ),
    )

    render(
      <ToastProvider>
        <WorkspaceDesign />
      </ToastProvider>,
    )

    expect(screen.getByRole('heading', { name: 'Equipe e workspace' })).toBeTruthy()
    expect(await screen.findByText('Revisão Preview')).toBeTruthy()
    expect(await screen.findByLabelText('Papel de Revisão Preview')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Convidar membro' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
