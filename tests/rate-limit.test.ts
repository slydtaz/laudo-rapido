import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  JANELA_TENTATIVAS_MINUTOS,
  LIMITE_TENTATIVAS,
  chaveTentativa,
  chaveTentativaConta,
  ipDaRequisicao,
  registrarTentativa,
} from '../src/lib/auth/rate-limit'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { tentativasLogin } from '../src/lib/db/schema'

const SESSION_SECRET_ORIGINAL = process.env.SESSION_SECRET

beforeEach(() => {
  process.env.SESSION_SECRET = 'test-secret-for-rate-limit-32-bytes'
})

afterEach(() => {
  setBancoAtivo(undefined)
  if (SESSION_SECRET_ORIGINAL === undefined) delete process.env.SESSION_SECRET
  else process.env.SESSION_SECRET = SESSION_SECRET_ORIGINAL
})

describe('limite de tentativas', () => {
  it('extrai somente o primeiro IP de x-forwarded-for', () => {
    const req = new Request('http://localhost/api/', {
      headers: { 'x-forwarded-for': ' 203.0.113.10 , 10.0.0.1' },
    })
    expect(ipDaRequisicao(req)).toBe('203.0.113.10')
    expect(ipDaRequisicao(new Request('http://localhost/api/'))).toBeNull()
  })

  it('gera chaves HMAC estáveis sem expor IP ou e-mail', () => {
    const chave = chaveTentativa('203.0.113.10', '  Usuario@Exemplo.COM ')
    expect(chave).toMatch(/^[a-f0-9]{64}$/)
    expect(chaveTentativa('203.0.113.10', 'usuario@exemplo.com')).toBe(chave)
    expect(chave).not.toContain('203.0.113.10')
    expect(chave).not.toContain('usuario')

    const chaveConta = chaveTentativaConta(' Usuario@Exemplo.COM ', 'login')
    expect(chaveConta).toMatch(/^[a-f0-9]{64}$/)
    expect(chaveTentativaConta('usuario@exemplo.com', 'login')).toBe(chaveConta)
    expect(chaveTentativaConta('usuario@exemplo.com', 'senha-esqueci')).not.toBe(chaveConta)
  })

  it('remove chaves legadas com PII e contadores com mais de 24 horas', async () => {
    setBancoAtivo(await criarBancoTeste())
    const chaveNova = chaveTentativa('203.0.113.70', 'novo@exemplo.com')
    await db.insert(tentativasLogin).values([
      { chave: '203.0.113.70:antigo@exemplo.com', tentativas: 4 },
      {
        chave: 'a'.repeat(64),
        tentativas: 7,
        criadoEm: new Date(Date.now() - 25 * 60 * 60 * 1000),
      },
    ])

    await registrarTentativa(chaveNova)

    const restantes = await db.select().from(tentativasLogin)
    expect(restantes).toHaveLength(1)
    expect(restantes[0].chave).toBe(chaveNova)
    expect(restantes[0].chave).toMatch(/^[a-f0-9]{64}$/)
  })

  it('não bloqueia nas 9 primeiras tentativas e bloqueia na 10ª', async () => {
    setBancoAtivo(await criarBancoTeste())
    const chave = chaveTentativa('203.0.113.10', 'usuario@exemplo.com')

    expect(LIMITE_TENTATIVAS).toBe(10)
    expect(JANELA_TENTATIVAS_MINUTOS).toBe(15)

    for (let tentativa = 1; tentativa < LIMITE_TENTATIVAS; tentativa++) {
      expect(await registrarTentativa(chave)).toEqual({ bloqueado: false })
    }
    expect(await registrarTentativa(chave)).toEqual({ bloqueado: true })
  })

  it('mantém chaves diferentes independentes', async () => {
    setBancoAtivo(await criarBancoTeste())
    const chaveA = chaveTentativa('203.0.113.10', 'a@exemplo.com')
    const chaveB = chaveTentativa('203.0.113.11', 'b@exemplo.com')

    for (let tentativa = 0; tentativa < LIMITE_TENTATIVAS; tentativa++) {
      await registrarTentativa(chaveA)
    }
    expect(await registrarTentativa(chaveA)).toEqual({ bloqueado: true })
    expect(await registrarTentativa(chaveB)).toEqual({ bloqueado: false })
  })

  it('reinicia a janela após 15 minutos sem tentativas', async () => {
    setBancoAtivo(await criarBancoTeste())
    const chave = chaveTentativa('203.0.113.10', 'usuario@exemplo.com')

    for (let tentativa = 1; tentativa < LIMITE_TENTATIVAS; tentativa++) {
      await registrarTentativa(chave)
    }
    expect(await registrarTentativa(chave)).toEqual({ bloqueado: true })

    const expirada = new Date(
      Date.now() - (JANELA_TENTATIVAS_MINUTOS + 1) * 60 * 1000,
    )
    await db
      .update(tentativasLogin)
      .set({ criadoEm: expirada })
      .where(eq(tentativasLogin.chave, chave))

    expect(await registrarTentativa(chave)).toEqual({ bloqueado: false })
  })
})
