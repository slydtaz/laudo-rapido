import { afterEach } from 'vitest'

/**
 * O `@testing-library/react` só registra a limpeza automática quando existe um
 * `afterEach` global. O Vitest roda com `globals: false`, então os componentes
 * ficavam montados entre os testes e o trabalho pendente do React 19 podia
 * rodar depois do teardown do jsdom, quebrando com `window is not defined`.
 *
 * Aqui a limpeza é feita uma única vez para todos os arquivos. Testes em
 * ambiente `node` não têm `document` e são ignorados.
 */
afterEach(async () => {
  if (typeof document === 'undefined') return
  const { cleanup } = await import('@testing-library/react')
  cleanup()
})
