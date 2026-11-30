// @vitest-environment jsdom

import { render } from '@testing-library/react'
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'

/**
 * Regressão do vazamento entre testes: o `@testing-library/react` só registra a
 * limpeza automática quando encontra um `afterEach` global. O Vitest roda com
 * `globals: false`, então nada era desmontado e o React 19 podia agendar
 * trabalho para depois do teardown do jsdom — a suíte falhava de forma
 * intermitente no CI com `window is not defined`.
 *
 * `tests/setup.ts` registra a limpeza explicitamente; este teste garante que
 * ela continua valendo.
 */
function Marcador() {
  return createElement('div', { id: 'marcador-de-teste' }, 'x')
}

describe('limpeza entre testes', () => {
  it('monta o componente', () => {
    render(createElement(Marcador))
    expect(document.body.querySelector('#marcador-de-teste')).toBeTruthy()
  })

  it('começa o teste seguinte com o body limpo', () => {
    expect(document.body.querySelector('#marcador-de-teste')).toBeNull()
  })
})
