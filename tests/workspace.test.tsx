// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import WorkspaceDesign from '@/components/WorkspaceDesign'

afterEach(cleanup)

describe('equipe e workspace', () => {
  it('explica papéis e mantém convites e ações administrativas desativados', () => {
    render(<WorkspaceDesign />)
    expect(screen.getByRole('heading', { name: 'Equipe e workspace' })).toBeTruthy()
    expect(screen.getByText('Administrador do workspace')).toBeTruthy()
    expect(screen.getByText('Administrador da plataforma é um papel separado.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Convidar membro' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
