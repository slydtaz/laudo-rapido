// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import AnexosTecnicosPreparacao from '@/components/AnexosTecnicosPreparacao'
import ProvedorPreferencias from '@/components/ProvedorPreferencias'

afterEach(() => cleanup())

function renderizar() {
  return render(
    createElement(
      ProvedorPreferencias,
      null,
      createElement(AnexosTecnicosPreparacao),
    ),
  )
}

describe('prévia de anexos técnicos', () => {
  it('apresenta o recurso como preparação e mantém o envio desativado', () => {
    const { container } = renderizar()

    expect(screen.getByRole('heading', { name: 'Anexos técnicos' })).toBeTruthy()
    expect(screen.getByText('Em preparação')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Anexar documentos' }).hasAttribute('disabled')).toBe(true)
    expect(container.querySelector('input[type="file"]')).toBeNull()
  })

  it('explica que a integração segura ainda é necessária', () => {
    renderizar()

    expect(
      screen.getByText(/validação de formatos, limites de tamanho, armazenamento privado e sincronização offline/i),
    ).toBeTruthy()
  })
})
