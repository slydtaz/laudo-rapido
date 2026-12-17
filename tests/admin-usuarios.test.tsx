// @vitest-environment jsdom

import { readFileSync } from 'node:fs'

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import UsuariosPanel, { type UsuarioAdminLinha } from '@/components/admin/UsuariosPanel'

const USUARIOS: UsuarioAdminLinha[] = [
  {
    id: 'u1',
    nome: 'Ana Souza',
    email: 'ana@real.example',
    empresa: 'Climatizar',
    papel: 'proprietario',
    statusMembro: 'ativo',
    criadoEmLabel: '16/12/2026, 10:00',
    verificado: true,
  },
  {
    id: 'u2',
    nome: 'Conta Preview',
    email: 'preview@lwa.local',
    empresa: 'Org Preview',
    papel: 'colaborador',
    statusMembro: 'suspenso',
    criadoEmLabel: '15/12/2026, 09:00',
    verificado: false,
  },
]

afterEach(cleanup)

describe('UsuariosPanel', () => {
  it('lista os nomes dos usuários com e-mail, organização, papel e status', () => {
    render(<UsuariosPanel usuarios={USUARIOS} />)

    const tabela = screen.getByRole('table')
    expect(within(tabela).getByText('Ana Souza')).toBeTruthy()
    expect(within(tabela).getByText('Conta Preview')).toBeTruthy()
    expect(within(tabela).getByText('ana@real.example')).toBeTruthy()
    expect(within(tabela).getByText('Climatizar')).toBeTruthy()
    expect(within(tabela).getByText('Proprietário')).toBeTruthy()
    expect(within(tabela).getByText('E-mail verificado')).toBeTruthy()
    expect(within(tabela).getByText('E-mail não verificado')).toBeTruthy()
    expect(screen.getByText('2 de 2 usuário(s)')).toBeTruthy()
  })

  it('filtra por nome, e-mail ou organização e permite limpar a busca', () => {
    render(<UsuariosPanel usuarios={USUARIOS} />)

    const campo = screen.getByLabelText('Pesquisar usuários')
    fireEvent.change(campo, { target: { value: 'preview' } })
    expect(screen.getByText('Conta Preview')).toBeTruthy()
    expect(screen.queryByText('Ana Souza')).toBeNull()
    expect(screen.getByText('1 de 2 usuário(s)')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }))
    expect(screen.getByText('Ana Souza')).toBeTruthy()
    expect(screen.getByText('Conta Preview')).toBeTruthy()
  })

  it('registra a aba Usuários no painel admin', () => {
    const page = readFileSync('src/app/admin/page.tsx', 'utf8')
    expect(page).toContain("id: 'usuarios', rotulo: 'Usuários'")
    expect(page).toContain('<UsuariosPanel usuarios={usuariosPainel} limite={LIMITE_USUARIOS_ADMIN} />')
    expect(page).toContain('.limit(LIMITE_USUARIOS_ADMIN)')
  })
})
