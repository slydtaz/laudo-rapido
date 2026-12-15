// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  usePathname: () => '/laudos/novo',
}))

const enviarRelatoMock = vi.fn(async () => ({
  ok: true,
  codigo: 'ok' as const,
  protocolo: 'proto-teste-123',
  emailStatus: 'enviado' as const,
}))

vi.mock('@/app/(app)/feedback/acoes', () => ({
  enviarRelato: (...args: unknown[]) =>
    (enviarRelatoMock as (...a: unknown[]) => unknown)(...args),
}))

import ProvedorConfiguracao from '../src/components/ProvedorConfiguracao'
import ProvedorPreferencias from '../src/components/ProvedorPreferencias'
import FormularioFeedback from '../src/components/FormularioFeedback'

function renderizar() {
  return render(
    <ProvedorPreferencias>
      <ProvedorConfiguracao>
        <FormularioFeedback />
      </ProvedorConfiguracao>
    </ProvedorPreferencias>,
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  window.localStorage.clear()
  window.history.replaceState(null, '', '/')
})

describe('página de feedback', () => {
  it('renderiza tipos de contato, campos e a página atual', () => {
    renderizar()
    expect(screen.getByRole('heading', { name: 'Enviar feedback', level: 1 })).toBeTruthy()
    expect(screen.getAllByRole('radio')).toHaveLength(4)
    expect(screen.getByLabelText('Assunto')).toBeTruthy()
    expect(screen.getByLabelText('Descrição')).toBeTruthy()
    expect(screen.getByText('/laudos/novo')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Enviar feedback/i })).toBeTruthy()
  })

  it('pré-preenche categoria e assunto vindos da URL (pedido de plano)', async () => {
    window.history.replaceState(
      null,
      '',
      '/feedback?categoria=melhoria&assunto=Solicitar%20o%20plano%20Pro',
    )
    renderizar()

    await waitFor(() => {
      expect((screen.getByLabelText('Assunto') as HTMLInputElement).value).toBe(
        'Solicitar o plano Pro',
      )
      expect(
        (screen.getByRole('radio', { name: /Melhoria/ }) as HTMLInputElement).checked,
      ).toBe(true)
    })
  })

  it('envia o relato pela server action e mostra o protocolo no sucesso', async () => {
    renderizar()
    fireEvent.change(screen.getByLabelText('Assunto'), {
      target: { value: 'Erro ao salvar laudo' },
    })
    fireEvent.change(screen.getByLabelText('Descrição'), {
      target: { value: 'Ao clicar em salvar aparece uma mensagem de erro genérica.' },
    })
    fireEvent.click(screen.getByRole('radio', { name: /Melhoria/ }))
    fireEvent.submit(screen.getByRole('button', { name: /Enviar feedback/i }).closest('form')!)

    expect(await screen.findByText('Feedback registrado com sucesso.')).toBeTruthy()
    expect(screen.getByText(/proto-teste-123/)).toBeTruthy()
    expect(enviarRelatoMock).toHaveBeenCalledTimes(1)
    const formData = (enviarRelatoMock.mock.calls[0] as unknown[])[1] as FormData
    expect(formData.get('titulo')).toBe('Erro ao salvar laudo')
    expect(formData.get('categoria')).toBe('melhoria')
    expect(formData.get('pagina')).toBe('/laudos/novo')
  })
})
