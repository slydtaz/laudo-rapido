// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import AccountSecurityExtra from '@/components/AccountSecurityExtra'
import AccountDeletionExtra from '@/components/AccountDeletionExtra'

afterEach(cleanup)

describe('páginas adicionais de segurança da conta', () => {
  it('mostra o fluxo TOTP e posiciona a aba ativa sem expor segredo', () => {
    render(<AccountSecurityExtra screen="authenticator" />)
    expect(screen.getByRole('tablist', { name: 'Páginas de segurança' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Autenticador' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('heading', { name: 'Aplicativo autenticador' })).toBeTruthy()
    expect(screen.getByText(/QR Code real será gerado pelo servidor/)).toBeTruthy()
    expect((screen.getByRole('button', { name: /Ativar autenticador/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('mostra a confirmação por e-mail e ativa a segunda aba sem enviar códigos reais', () => {
    render(<AccountSecurityExtra screen="email" />)
    expect(screen.getByRole('tablist', { name: 'Páginas de segurança' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'E-mail' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('heading', { name: 'Verificação por e-mail' })).toBeTruthy()
    expect((screen.getByRole('button', { name: /Enviar código/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('lista sessões explicitamente fictícias e não permite revogá-las', () => {
    render(<AccountSecurityExtra screen="devices" />)
    expect(screen.getByText(/Dispositivos de exemplo/)).toBeTruthy()
    expect((screen.getByRole('button', { name: /Encerrar outras sessões/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('explica a recuperação sem mostrar códigos secretos fictícios como reais', () => {
    render(<AccountSecurityExtra screen="recovery" />)
    expect(screen.getByRole('heading', { name: 'Códigos de recuperação' })).toBeTruthy()
    expect(screen.getByText(/nenhum código real é exibido/)).toBeTruthy()
    expect((screen.getByRole('button', { name: /Gerar códigos/ }) as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('etapas de prévia da exclusão de conta', () => {
  it('apresenta inventário de dados e não finge exportar', () => {
    render(<AccountDeletionExtra screen="review" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Revisar dados e responsabilidades' })).toBeTruthy()
    expect((screen.getByRole('button', { name: /Exportar dados/ }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByRole('link', { name: /Ir para confirmação/ }).getAttribute('href')).toBe('/conta/excluir/confirmar')
  })

  it('exige o handoff visual de reautenticação e mantém o pedido desabilitado', () => {
    render(<AccountDeletionExtra screen="confirm" />)
    expect(screen.getByRole('heading', { name: 'Confirmar exclusão da conta' })).toBeTruthy()
    expect(screen.getByText(/reautenticação e MFA ainda não estão conectados/)).toBeTruthy()
    expect((screen.getByRole('button', { name: /Solicitar exclusão/ }) as HTMLButtonElement).disabled).toBe(true)
  })
})
