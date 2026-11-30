import { afterEach } from 'vitest'

/**
 * O Testing Library só registra a limpeza automática quando encontra um
 * afterEach global. Como o Vitest roda com globals: false, desmontamos
 * explicitamente os componentes para impedir trabalho pendente do React
 * depois do teardown do jsdom.
 */
afterEach(async () => {
  if (typeof document === 'undefined') return
  const { cleanup } = await import('@testing-library/react')
  cleanup()
})
