// @vitest-environment jsdom

import { render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'

import ProvedorPreferencias from '@/components/ProvedorPreferencias'
import ToastProvider from '@/components/ToastProvider'
import AssinaturaCanvas from '@/components/AssinaturaCanvas'

const CSS = readFileSync('src/app/globals.css', 'utf8')

function blocoDoTema(seletor: string): string {
  const inicio = CSS.indexOf(`${seletor} {`)
  expect(inicio, `bloco ${seletor}`).toBeGreaterThan(-1)
  return CSS.slice(inicio, CSS.indexOf('}', inicio) + 1)
}

describe('papel da assinatura', () => {
  it('define --papel claro nos dois temas', () => {
    const claro = blocoDoTema(':root')
    const escuro = blocoDoTema("[data-theme='escuro']")

    expect(claro).toMatch(/--papel:\s*#ffffff/i)
    expect(escuro).toMatch(/--papel:\s*#ffffff/i)
  })

  it('expõe o token semântico para o Tailwind', () => {
    expect(CSS).toContain('--color-papel: var(--papel)')
  })

  it('desenha sobre o papel claro, não sobre a surface do tema', () => {
    const { container } = render(
      createElement(
        ProvedorPreferencias,
        null,
        createElement(ToastProvider, null, createElement(AssinaturaCanvas, { onAssinatura: () => {} })),
      ),
    )

    const papel = container.querySelector('.bg-papel')
    expect(papel).toBeTruthy()
    expect(container.querySelector('.bg-surface')).toBeNull()
  })
})
