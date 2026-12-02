// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import LaudosDesign from '@/components/LaudosDesign'

afterEach(cleanup)

describe('telas de produto em modo apenas visual', () => {
  it('mostra prévia e filtra exemplos sem alegar persistência real', () => {
    render(<LaudosDesign screen="list" />)
    expect(screen.getByRole('heading', { name: 'Laudos' })).toBeTruthy()
    expect(screen.getByText(/Prévia de interface, sem integração de dados/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Rascunhos' }))
    expect(screen.getByText('Relatório técnico de demonstração')).toBeTruthy()
    expect(screen.queryByText('Registro de inspeção preventiva')).toBeNull()
  })

  it('permite navegar pelas etapas mas não salvar o laudo', () => {
    render(<LaudosDesign screen="create" />)
    fireEvent.click(screen.getByRole('button', { name: /Registro factual relacionado a óbito/ }))
    fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
    fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
    expect(screen.getByRole('heading', { name: 'Revisar antes de salvar' })).toBeTruthy()
    expect((screen.getByRole('button', { name: /Salvar laudo/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('encaminha a exclusão para revisão e mantém compartilhamento desabilitado sem backend', () => {
    const { rerender } = render(<LaudosDesign screen="delete" />)
    expect(screen.getByRole('link', { name: /Revisar dados e continuar/ }).getAttribute('href')).toBe('/conta/excluir/revisao')
    expect(screen.queryByRole('button', { name: /Solicitar exclusão/ })).toBeNull()
    rerender(<LaudosDesign screen="share" />)
    expect((screen.getByRole('button', { name: /Enviar convite/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('aplica Shine à ação de criar laudo e Pushable ao avanço do formulário', () => {
    render(<LaudosDesign screen="list" />)
    expect(screen.getByRole('link', { name: /Criar laudo/ }).className).toContain('product-button-shine')
    cleanup()
    render(<LaudosDesign screen="create" />)
    expect(screen.getByRole('button', { name: /Continuar/ }).className).toContain('product-button-pushable')
  })

  it('abre o modal visual de exportação sem gerar arquivo', () => {
    render(<LaudosDesign screen="read" />)
    fireEvent.click(screen.getByRole('button', { name: /Exportar/ }))
    expect(screen.getByRole('dialog', { name: 'Preparar arquivo' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect((screen.getByRole('button', { name: /Gerar arquivo/ }) as HTMLButtonElement).disabled).toBe(true)
  })
})
