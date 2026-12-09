// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import AbasAnimadas from '../src/components/AbasAnimadas'

afterEach(() => cleanup())

describe('abas animadas', () => {
  it('marca a aba ativa e seleciona a próxima com as setas', () => {
    const selecionar = vi.fn()
    render(
      <AbasAnimadas
        ariaLabel="Exemplo"
        ativo="a"
        aoSelecionar={selecionar}
        itens={[
          { id: 'a', label: 'Primeira' },
          { id: 'b', label: 'Segunda' },
          { id: 'c', label: 'Terceira' },
        ]}
      />,
    )

    const primeira = screen.getByRole('tab', { name: 'Primeira' })
    expect(primeira.getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: 'Segunda' }).getAttribute('aria-selected')).toBe('false')

    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'ArrowRight' })
    expect(selecionar).toHaveBeenCalledWith('b')
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Segunda' }))

    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'End' })
    expect(selecionar).toHaveBeenCalledWith('c')
  })

  it('renderiza abas de navegação como links reais', () => {
    render(
      <AbasAnimadas
        ariaLabel="Rotas"
        ativo="pessoas"
        aoSelecionar={() => undefined}
        itens={[
          { id: 'visao', label: 'Visão geral', href: '/organizacao' },
          { id: 'pessoas', label: 'Pessoas', href: '/organizacao/pessoas' },
        ]}
      />,
    )

    const pessoas = screen.getByRole('tab', { name: 'Pessoas' })
    expect(pessoas.tagName).toBe('A')
    expect(pessoas.getAttribute('href')).toBe('/organizacao/pessoas')
    expect(pessoas.getAttribute('aria-selected')).toBe('true')
  })
})
