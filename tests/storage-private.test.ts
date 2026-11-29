import { afterEach, describe, expect, it } from 'vitest'

import { extrairChaveStorage, ImagemInvalida } from '../src/lib/storage/client'

const CHAVES = [
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET',
  'R2_ENDPOINT',
  'R2_PUBLIC_BASE',
] as const

const original: Record<string, string | undefined> = {}

function configurarR2Legado() {
  for (const chave of CHAVES) original[chave] = process.env[chave]
  process.env.R2_ACCOUNT_ID = 'account-id'
  process.env.R2_ACCESS_KEY_ID = 'test-key'
  process.env.R2_SECRET_ACCESS_KEY = 'test-secret'
  process.env.R2_BUCKET = 'bucket-teste'
  delete process.env.R2_ENDPOINT
  process.env.R2_PUBLIC_BASE = 'https://media.exemplo.com'
}

afterEach(() => {
  for (const chave of CHAVES) {
    const valor = original[chave]
    if (valor === undefined) delete process.env[chave]
    else process.env[chave] = valor
  }
})

describe('referências de objetos privados do R2', () => {
  it('aceita a chave privada atual sem precisar de domínio público', () => {
    expect(extrairChaveStorage('visitas/v-1/fotos/foto.png')).toBe(
      'visitas/v-1/fotos/foto.png',
    )
  })

  it('converte URLs legadas apenas do domínio configurado', () => {
    configurarR2Legado()

    expect(
      extrairChaveStorage('https://media.exemplo.com/visitas/v-1/fotos/foto.png'),
    ).toBe('visitas/v-1/fotos/foto.png')
    expect(() =>
      extrairChaveStorage('https://evil.example/visitas/v-1/fotos/foto.png'),
    ).toThrow(ImagemInvalida)
    expect(() =>
      extrairChaveStorage('https://media.exemplo.com/outro-arquivo.png'),
    ).toThrow(ImagemInvalida)
  })

  it('rejeita caminhos fora do prefixo de mídia', () => {
    expect(() => extrairChaveStorage('../private.png')).toThrow(ImagemInvalida)
    expect(() => extrairChaveStorage('usuarios/u-1/avatar.png')).toThrow(ImagemInvalida)
  })
})
