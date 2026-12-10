// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest'

import { baitFoiBloqueado } from '../src/lib/anuncios/detector'

function isca(tamanho = 250): HTMLElement {
  const elemento = document.createElement('div')
  Object.defineProperty(elemento, 'offsetHeight', { configurable: true, value: tamanho })
  Object.defineProperty(elemento, 'offsetWidth', { configurable: true, value: 300 })
  document.body.appendChild(elemento)
  return elemento
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('detector de adblock', () => {
  it('considera bloqueado quando a isca não tem tamanho', () => {
    const elemento = isca(0)
    expect(baitFoiBloqueado(elemento)).toBe(true)
  })

  it('considera bloqueado quando display/visibility/opacity escondem a isca', () => {
    const display = isca()
    display.style.display = 'none'
    expect(baitFoiBloqueado(display)).toBe(true)

    const visibility = isca()
    visibility.style.visibility = 'hidden'
    expect(baitFoiBloqueado(visibility)).toBe(true)

    const opacity = isca()
    opacity.style.opacity = '0'
    expect(baitFoiBloqueado(opacity)).toBe(true)
  })

  it('não considera bloqueado um elemento visível', () => {
    const elemento = isca()
    expect(baitFoiBloqueado(elemento)).toBe(false)
    expect(baitFoiBloqueado(null)).toBe(true)
  })
})
