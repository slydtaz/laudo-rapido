/**
 * Aceita apenas caminhos internos. Rejeita `//host`, `/\host`, `%5c` e
 * qualquer URL absoluta; o retorno é sempre same-origin.
 */
export function destinoSeguro(valor: string | null | undefined): string {
  if (!valor) return '/'
  if (!valor.startsWith('/') || valor.startsWith('//')) return '/'
  if (valor.includes('\\') || /%5c/i.test(valor)) return '/'

  try {
    const url = new URL(valor, 'http://localhost')
    if (url.origin !== 'http://localhost') return '/'
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return '/'
  }
}
