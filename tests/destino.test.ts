import { describe, expect, it } from 'vitest'

import { destinoSeguro } from '../src/lib/auth/destino'

describe('destino pós-login', () => {
  it('mantém caminhos internos', () => {
    expect(destinoSeguro('/visitas')).toBe('/visitas')
    expect(destinoSeguro('/organizacao/convites?x=1')).toBe('/organizacao/convites?x=1')
  })

  it('rejeita host externo e truques de barra invertida', () => {
    expect(destinoSeguro('//evil.com')).toBe('/')
    expect(destinoSeguro('/\\evil.com')).toBe('/')
    expect(destinoSeguro('/%5cevil.com')).toBe('/')
    expect(destinoSeguro('https://evil.com')).toBe('/')
    expect(destinoSeguro('javascript:alert(1)')).toBe('/')
    expect(destinoSeguro(undefined)).toBe('/')
  })
})
