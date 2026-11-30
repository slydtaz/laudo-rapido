import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST as login } from '../src/app/api/v1/auth/login/route'
import { POST as verificarLogin2FA } from '../src/app/api/v1/auth/2fa/verificar/route'
import { redefinirSenha } from '../src/lib/auth/conta'
import { hashSenha, verificarSenha } from '../src/lib/auth/password'
import {
  confirmarConfiguracao2FA,
  criarDesafioLogin2FA,
  desativar2FA,
  iniciarConfiguracao2FA,
  requer2FA,
  verificarDesafioLogin2FA,
} from '../src/lib/auth/two-factor'
import { calcularTotp } from '../src/lib/auth/totp'
import { criarToken } from '../src/lib/auth/tokens'
import { criarSessao, hashTokenSessao } from '../src/lib/auth/session'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { empresas, sessoes, usuarios } from '../src/lib/db/schema'

const CHAVE_ORIGINAL = process.env.TOTP_ENCRYPTION_KEY
const SESSION_SECRET_ORIGINAL = process.env.SESSION_SECRET
const EMAIL_PERMITIDO_ORIGINAL = process.env.EMAIL_PERMITIDO
const SEGREDO_TESTE = Buffer.alloc(32, 9).toString('base64')

beforeEach(() => {
  process.env.TOTP_ENCRYPTION_KEY = SEGREDO_TESTE
  process.env.SESSION_SECRET = 'test-secret-for-2fa-auth-32-bytes'
  process.env.EMAIL_PERMITIDO = 'protegido@exemplo.local'
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-11-30T12:00:00.000Z'))
})

afterEach(() => {
  vi.useRealTimers()
  setBancoAtivo(undefined)
  if (CHAVE_ORIGINAL === undefined) delete process.env.TOTP_ENCRYPTION_KEY
  else process.env.TOTP_ENCRYPTION_KEY = CHAVE_ORIGINAL
  if (SESSION_SECRET_ORIGINAL === undefined) delete process.env.SESSION_SECRET
  else process.env.SESSION_SECRET = SESSION_SECRET_ORIGINAL
  if (EMAIL_PERMITIDO_ORIGINAL === undefined) delete process.env.EMAIL_PERMITIDO
  else process.env.EMAIL_PERMITIDO = EMAIL_PERMITIDO_ORIGINAL
})

function codigoAtual(segredo: string): string {
  return calcularTotp(segredo, Math.floor(Date.now() / 30_000))
}

async function criarUsuarioProtegido() {
  setBancoAtivo(await criarBancoTeste())
  const [empresa] = await db.insert(empresas).values({ nome: 'Empresa 2FA' }).returning()
  const [usuario] = await db.insert(usuarios).values({
    empresaId: empresa.id,
    email: 'protegido@exemplo.local',
    senhaHash: await hashSenha('senha-forte-123'),
    emailVerificadoEm: new Date(),
    nome: 'Conta protegida',
  }).returning()
  const configuracao = await iniciarConfiguracao2FA(usuario.id, usuario.email)
  if (!configuracao.ok) throw new Error(configuracao.erro)
  const confirmacao = await confirmarConfiguracao2FA(usuario.id, codigoAtual(configuracao.segredo))
  if (!confirmacao.ok) throw new Error(confirmacao.erro)
  return { usuario, segredo: configuracao.segredo, codigos: confirmacao.codigosRecuperacao }
}

function request(corpo: unknown, cookie?: string): Request {
  return new Request('http://localhost/api/v1/auth/2fa/verificar', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': '203.0.113.76',
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(corpo),
  })
}

describe('autenticador TOTP e recuperação', () => {
  it('revoga outras sessões ao ativar o autenticador e preserva a atual', async () => {
    setBancoAtivo(await criarBancoTeste())
    const [empresa] = await db.insert(empresas).values({ nome: 'Empresa 2FA' }).returning()
    const [usuario] = await db.insert(usuarios).values({
      empresaId: empresa.id,
      email: 'ativacao@exemplo.local',
      senhaHash: await hashSenha('senha-forte-123'),
      emailVerificadoEm: new Date(),
      nome: 'Conta em ativação',
    }).returning()

    const configuracao = await iniciarConfiguracao2FA(usuario.id, usuario.email)
    if (!configuracao.ok) throw new Error(configuracao.erro)
    const sessaoAtual = await criarSessao(usuario.id, empresa.id)
    await criarSessao(usuario.id, empresa.id)
    expect(await db.select().from(sessoes)).toHaveLength(2)

    const confirmacao = await confirmarConfiguracao2FA(
      usuario.id,
      codigoAtual(configuracao.segredo),
      sessaoAtual,
    )
    expect(confirmacao.ok).toBe(true)
    const sessoesRestantes = await db.select().from(sessoes)
    expect(sessoesRestantes).toHaveLength(1)
    expect(sessoesRestantes[0].id).toBe(hashTokenSessao(sessaoAtual))
  })

  it('armazenamento do segredo e validação do segundo fator protegem o login', async () => {
    const { usuario, segredo } = await criarUsuarioProtegido()
    expect(await requer2FA(usuario.id)).toBe(true)

    const desafio = await criarDesafioLogin2FA(usuario.id)
    vi.setSystemTime(new Date(Date.now() + 30_000))
    const identidade = await verificarDesafioLogin2FA(desafio, codigoAtual(segredo))
    expect(identidade).toEqual({ usuarioId: usuario.id, empresaId: usuario.empresaId })
    await expect(verificarDesafioLogin2FA(desafio, codigoAtual(segredo))).resolves.toBeNull()
  })

  it('cada código de recuperação só pode ser usado uma vez', async () => {
    const { usuario, codigos } = await criarUsuarioProtegido()
    const desafio = await criarDesafioLogin2FA(usuario.id)
    await expect(verificarDesafioLogin2FA(desafio, codigos[0])).resolves.toMatchObject({
      usuarioId: usuario.id,
      empresaId: usuario.empresaId,
    })

    const repetido = await criarDesafioLogin2FA(usuario.id)
    await expect(verificarDesafioLogin2FA(repetido, codigos[0])).resolves.toBeNull()
  })

  it('bloqueia um desafio após cinco códigos errados', async () => {
    const { usuario } = await criarUsuarioProtegido()
    const desafio = await criarDesafioLogin2FA(usuario.id)
    for (let tentativa = 0; tentativa < 5; tentativa++) {
      await expect(verificarDesafioLogin2FA(desafio, '000000')).resolves.toBeNull()
    }
    await expect(verificarDesafioLogin2FA(desafio, '000000')).resolves.toBeNull()
  })

  it('não redefine senha de conta protegida apenas com o link enviado por e-mail', async () => {
    const { usuario, codigos } = await criarUsuarioProtegido()
    const token = await criarToken(usuario.id, 'redefinir_senha')
    const desafioAntigo = await criarDesafioLogin2FA(usuario.id)

    await expect(redefinirSenha(token, 'senha-nova-segura')).resolves.toMatchObject({ ok: false })
    await expect(redefinirSenha(token, 'senha-nova-segura', codigos[1])).resolves.toEqual({ ok: true })
    await expect(verificarDesafioLogin2FA(desafioAntigo, '000000')).resolves.toBeNull()

    const [atualizado] = await db.select().from(usuarios).where(eq(usuarios.id, usuario.id))
    expect(await verificarSenha('senha-nova-segura', atualizado.senhaHash!)).toBe(true)
  })

  it('não emite desafio nem sessão para e-mail fora da allowlist', async () => {
    const { usuario } = await criarUsuarioProtegido()
    process.env.EMAIL_PERMITIDO = 'outra-conta@exemplo.local'

    const resposta = await login(new Request('http://localhost/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.81' },
      body: JSON.stringify({ email: usuario.email, senha: 'senha-forte-123' }),
    }))

    expect(resposta.status).toBe(401)
    expect(resposta.headers.get('set-cookie')).toBeNull()
    expect(await db.select().from(sessoes)).toHaveLength(0)
  })

  it('login não cria sessão antes do segundo fator e só libera a sessão após validar', async () => {
    const { usuario, segredo } = await criarUsuarioProtegido()
    const respostaSenha = await login(new Request('http://localhost/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.80' },
      body: JSON.stringify({ email: usuario.email, senha: 'senha-forte-123' }),
    }))

    expect(respostaSenha.status).toBe(200)
    const corpoLogin = await respostaSenha.json() as Record<string, unknown>
    expect(corpoLogin).toMatchObject({ ok: true, requer2FA: true })
    const cookieDesafio = respostaSenha.headers.get('set-cookie')!
    expect(cookieDesafio).toContain('desafio_2fa=')
    expect(cookieDesafio).not.toContain('sessao=')
    expect(await db.select().from(sessoes)).toHaveLength(0)
    expect(corpoLogin).not.toHaveProperty('desafio')
    expect(corpoLogin).not.toHaveProperty('challenge')

    vi.setSystemTime(new Date(Date.now() + 30_000))
    const codigo = codigoAtual(segredo)
    const semCookie = await verificarLogin2FA(request({
      codigo,
      desafio: cookieDesafio.split(';')[0].split('=')[1],
    }))
    expect(semCookie.status).toBe(401)
    expect(await db.select().from(sessoes)).toHaveLength(0)

    const respostaFator = await verificarLogin2FA(request(
      { codigo },
      cookieDesafio.split(';')[0],
    ))
    expect(respostaFator.status).toBe(200)
    expect(respostaFator.headers.get('set-cookie')).toContain('sessao=')
    expect(respostaFator.headers.get('set-cookie')).toContain('desafio_2fa=;')
    expect(await db.select().from(sessoes)).toHaveLength(1)
  })

  it('permite desativar apenas com fator válido e revoga as outras sessões', async () => {
    const { usuario, codigos } = await criarUsuarioProtegido()
    await db.insert(sessoes).values([
      { id: 'sessao-atual', usuarioId: usuario.id, empresaId: usuario.empresaId, expiraEm: new Date(Date.now() + 60_000) },
      { id: 'sessao-outra', usuarioId: usuario.id, empresaId: usuario.empresaId, expiraEm: new Date(Date.now() + 60_000) },
    ])

    await expect(desativar2FA(usuario.id, '000000', 'sessao-atual')).resolves.toBe(false)
    await expect(desativar2FA(usuario.id, codigos[2], 'sessao-atual')).resolves.toBe(true)
    expect(await requer2FA(usuario.id)).toBe(false)
    expect(await db.select().from(sessoes)).toHaveLength(1)
    expect((await db.select().from(sessoes))[0].id).toBe('sessao-atual')
  })
})
