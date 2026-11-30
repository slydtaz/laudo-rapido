import { afterEach, describe, expect, it } from 'vitest'

import {
  calcularTotp,
  codificarBase32,
  decodificarBase32,
  descriptografarSegredoTotp,
  criptografarSegredoTotp,
  gerarCodigosRecuperacao,
  gerarSegredoTotp,
  hashCodigoRecuperacao,
  verificarTotp,
} from '../src/lib/auth/totp'

const CHAVE_ORIGINAL = process.env.TOTP_ENCRYPTION_KEY

afterEach(() => {
  if (CHAVE_ORIGINAL === undefined) delete process.env.TOTP_ENCRYPTION_KEY
  else process.env.TOTP_ENCRYPTION_KEY = CHAVE_ORIGINAL
})

describe('TOTP (RFC 6238)', () => {
  it('codifica e decodifica Base32 sem perda', () => {
    const bytes = Buffer.from('Hello!')
    expect(decodificarBase32(codificarBase32(bytes))).toEqual(bytes)
  })

  it('respeita vetor RFC 6238 SHA-1 de 8 dígitos', () => {
    const segredo = codificarBase32(Buffer.from('12345678901234567890'))
    expect(calcularTotp(segredo, 1, 8)).toBe('94287082')
  })

  it('valida janela de relógio e rejeita código já usado', () => {
    const segredo = codificarBase32(Buffer.from('12345678901234567890'))
    const agora = 59_000
    const contador = 1
    const codigo = calcularTotp(segredo, contador)
    expect(verificarTotp(segredo, codigo, agora)).toBe(contador)
    expect(verificarTotp(segredo, codigo, agora, contador)).toBeNull()
    expect(verificarTotp(segredo, '000000', agora)).toBeNull()
  })

  it('criptografa o segredo com autenticação AES-256-GCM', () => {
    process.env.TOTP_ENCRYPTION_KEY = randomBase64Key()
    const segredo = gerarSegredoTotp()
    const cifrado = criptografarSegredoTotp(segredo)
    expect(cifrado).not.toContain(segredo)
    expect(descriptografarSegredoTotp(cifrado)).toBe(segredo)
    expect(() => descriptografarSegredoTotp(cifrado.slice(0, -2) + 'aa')).toThrow()
  })

  it('gera códigos de recuperação aleatórios e persiste somente hash', () => {
    const codigos = gerarCodigosRecuperacao()
    expect(codigos).toHaveLength(10)
    expect(new Set(codigos).size).toBe(10)
    expect(codigos[0]).toMatch(/^[A-F0-9]{4}(-[A-F0-9]{4}){5}$/)
    process.env.TOTP_ENCRYPTION_KEY = randomBase64Key()\n    expect(hashCodigoRecuperacao(codigos[0])).toHaveLength(64)
    expect(hashCodigoRecuperacao(codigos[0])).toBe(hashCodigoRecuperacao(codigos[0].toLowerCase()))
  })
})

function randomBase64Key(): string {
  return Buffer.alloc(32, 7).toString('base64')
}
