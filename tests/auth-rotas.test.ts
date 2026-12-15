import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { POST as login } from '../src/app/api/v1/auth/login/route'
import { POST as registrar } from '../src/app/api/v1/auth/registro/route'
import { POST as reenviar } from '../src/app/api/v1/auth/verificar/reenviar/route'
import { POST as verificar } from '../src/app/api/v1/auth/verificar/route'
import { POST as esqueci } from '../src/app/api/v1/auth/senha/esqueci/route'
import { POST as redefinir } from '../src/app/api/v1/auth/senha/redefinir/route'
import { hashSenha, verificarSenha } from '../src/lib/auth/password'
import { criarSessao } from '../src/lib/auth/session'
import { criarToken, criarTokenComCooldown } from '../src/lib/auth/tokens'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { empresas, usuarios } from '../src/lib/db/schema'

const EMAIL_PERMITIDO_ORIGINAL = process.env.EMAIL_PERMITIDO
const SESSION_SECRET_ORIGINAL = process.env.SESSION_SECRET

beforeEach(() => {
  process.env.EMAIL_PERMITIDO = 'macedoartur1250@gmail.com'
  process.env.SESSION_SECRET = 'test-secret-for-rate-limit-32-bytes'
})

afterEach(() => {
  setBancoAtivo(undefined)
  if (EMAIL_PERMITIDO_ORIGINAL === undefined) {
    delete process.env.EMAIL_PERMITIDO
  } else {
    process.env.EMAIL_PERMITIDO = EMAIL_PERMITIDO_ORIGINAL
  }
  if (SESSION_SECRET_ORIGINAL === undefined) delete process.env.SESSION_SECRET
  else process.env.SESSION_SECRET = SESSION_SECRET_ORIGINAL
})

function post(corpo: unknown, token?: string, ip?: string): Request {
  return new Request('http://localhost/api/', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { cookie: `sessao=${token}` } : {}),
      // O proxy envia uma lista; a rota deve usar apenas o primeiro valor.
      ...(ip ? { 'x-forwarded-for': `${ip}, 10.0.0.1` } : {}),
    },
    body: JSON.stringify(corpo),
  })
}

function todaResposta(resposta: Response) {
  return { status: resposta.status, cookie: resposta.headers.get('set-cookie'), corpo: resposta.json() }
}

async function usuarioExistente(): Promise<{ id: string; email: string }> {
  const [empresa] = await db.insert(empresas).values({ nome: 'Empresa Rotas' }).returning()
  const email = `rota-${crypto.randomUUID()}@exemplo.local`
  const [usuario] = await db
    .insert(usuarios)
    .values({
      empresaId: empresa.id,
      email,
      senhaHash: await hashSenha('senha-antiga-123'),
    })
    .returning()
  return { id: usuario.id, email }
}

describe('rotas de registro, verificação e recuperação', () => {
  it('registra publicamente sem sessão, sem criar sessão e devolve o link no modo demo', async () => {
    setBancoAtivo(await criarBancoTeste())

    const resposta = await registrar(
      post({ nome: 'Ana', empresa: 'Climatizar', email: 'ana@exemplo.com', senha: 'senha-forte-123' }),
    )
    const { status, cookie, corpo } = todaResposta(resposta)

    expect(status).toBe(201)
    expect(cookie).toBeNull()
    const json = await corpo
    expect(json).toMatchObject({ ok: true, token: expect.any(String), codigo: expect.any(String) })
    expect(json.link).toBe(`http://localhost:3000/verificar-email?token=${json.token}`)
    expect(json.codigo).toMatch(/^\d{6}$/)
    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.email, 'ana@exemplo.com'))
    expect(usuario.emailVerificadoEm).toBeNull()
  })

  it('devolve 400 para corpo inválido e para e-mail duplicado', async () => {
    setBancoAtivo(await criarBancoTeste())
    const corpo = { nome: 'Ana', empresa: 'Climatizar', email: 'ana@exemplo.com', senha: 'senha-forte-123' }
    await registrar(post(corpo))

    await expect(registrar(post({ ...corpo, email: 'invalido' })).then((r) => r.status)).resolves.toBe(400)
    await expect(registrar(post({ ...corpo, senha: 'curta' })).then((r) => r.status)).resolves.toBe(400)
    await expect(registrar(post({ ...corpo, email: 'ANA@exemplo.com' })).then((r) => r.status)).resolves.toBe(400)
    expect(await db.select().from(empresas)).toHaveLength(1)
  })

  it('limita cadastros por IP para evitar abuso', async () => {
    setBancoAtivo(await criarBancoTeste())
    const ip = '203.0.113.45'
    const status: number[] = []
    for (let tentativa = 0; tentativa < 10; tentativa++) {
      const resposta = await registrar(
        post(
          {
            nome: 'Ana',
            empresa: 'Climatizar',
            email: `cadastro-${tentativa}@exemplo.local`,
            senha: 'senha-forte-123',
          },
          undefined,
          ip,
        ),
      )
      status.push(resposta.status)
    }
    expect(status).toEqual([...Array(9).fill(201), 429])
  })

  it('verifica o e-mail e recusa token inválido', async () => {
    setBancoAtivo(await criarBancoTeste())
    const { id } = await usuarioExistente()
    const token = await criarToken(id, 'verificar_email')

    await expect(verificar(post({ token })).then((r) => r.status)).resolves.toBe(200)
    await expect(verificar(post({ token })).then((r) => r.status)).resolves.toBe(400)
    await expect(verificar(post({ token: 'errado' })).then((r) => r.status)).resolves.toBe(400)
  })

  it('verifica o e-mail por código de 6 dígitos e recusa reuso', async () => {
    setBancoAtivo(await criarBancoTeste())
    const { id, email } = await usuarioExistente()
    const emitido = await criarTokenComCooldown(id, 'verificar_email')
    expect(emitido).not.toBeNull()

    await expect(
      verificar(post({ email, codigo: emitido!.codigo }, undefined, '203.0.113.61')).then(
        (r) => r.status,
      ),
    ).resolves.toBe(200)
    await expect(
      verificar(post({ email, codigo: emitido!.codigo }, undefined, '203.0.113.62')).then(
        (r) => r.status,
      ),
    ).resolves.toBe(400)
  })

  it('responde 202 idêntico no reenvio, independente do e-mail', async () => {
    setBancoAtivo(await criarBancoTeste())
    const { email } = await usuarioExistente()

    const existente = await reenviar(post({ email }))
    const inexistente = await reenviar(post({ email: 'ninguém@exemplo.local' }))

    expect(existente.status).toBe(202)
    expect(await existente.json()).toEqual({ ok: true })
    expect(inexistente.status).toBe(202)
    expect(await inexistente.json()).toEqual({ ok: true })
  })

  it('limita reenvios de verificação por IP mesmo alternando e-mails', async () => {
    setBancoAtivo(await criarBancoTeste())
    const ip = '203.0.113.41'
    const status: number[] = []
    for (let tentativa = 0; tentativa < 10; tentativa++) {
      const resposta = await reenviar(post({ email: `desconhecido-${tentativa}@exemplo.local` }, undefined, ip))
      status.push(resposta.status)
    }
    expect(status).toEqual([...Array(9).fill(202), 429])
  })

  it('limita solicitações de recuperação por IP mesmo alternando e-mails', async () => {
    setBancoAtivo(await criarBancoTeste())
    const ip = '203.0.113.42'
    const status: number[] = []
    for (let tentativa = 0; tentativa < 10; tentativa++) {
      const resposta = await esqueci(post({ email: `desconhecido-${tentativa}@exemplo.local` }, undefined, ip))
      status.push(resposta.status)
    }
    expect(status).toEqual([...Array(9).fill(202), 429])
  })

  it('responde 202 idêntico no esqueci-senha, sem enumeração', async () => {
    setBancoAtivo(await criarBancoTeste())
    const { email } = await usuarioExistente()

    const existente = await esqueci(post({ email }))
    const inexistente = await esqueci(post({ email: 'ninguém@exemplo.local' }))

    expect(existente.status).toBe(202)
    expect(await existente.json()).toEqual({ ok: true })
    expect(inexistente.status).toBe(202)
    expect(await inexistente.json()).toEqual({ ok: true })
  })

  it('recusa senha fora do limite máximo antes de acessar o token', async () => {
    setBancoAtivo(await criarBancoTeste())
    const resposta = await redefinir(post({ token: 'x'.repeat(43), senha: 'a'.repeat(129) }, undefined, '203.0.113.30'))
    expect(resposta.status).toBe(400)
  })

  it('redefine a senha pela rota e recusa token reutilizado', async () => {
    setBancoAtivo(await criarBancoTeste())
    const { id } = await usuarioExistente()
    const token = await criarToken(id, 'redefinir_senha')

    await expect(redefinir(post({ token, senha: 'senha-nova-123' })).then((r) => r.status)).resolves.toBe(200)
    const [atualizado] = await db.select().from(usuarios).where(eq(usuarios.id, id))
    expect(await verificarSenha('senha-nova-123', atualizado.senhaHash!)).toBe(true)
    await expect(
      redefinir(post({ token, senha: 'outra-senha-123' })).then((r) => r.status),
    ).resolves.toBe(400)
  })

  it('redefine a senha por código e recusa reuso', async () => {
    setBancoAtivo(await criarBancoTeste())
    const { id, email } = await usuarioExistente()
    const emitido = await criarTokenComCooldown(id, 'redefinir_senha')
    expect(emitido).not.toBeNull()

    await expect(
      redefinir(
        post({ email, codigo: emitido!.codigo, senha: 'senha-nova-123' }, undefined, '203.0.113.63'),
      ).then((r) => r.status),
    ).resolves.toBe(200)
    const [atualizado] = await db.select().from(usuarios).where(eq(usuarios.id, id))
    expect(await verificarSenha('senha-nova-123', atualizado.senhaHash!)).toBe(true)
    await expect(
      redefinir(
        post({ email, codigo: emitido!.codigo, senha: 'outra-senha-123' }, undefined, '203.0.113.64'),
      ).then((r) => r.status),
    ).resolves.toBe(400)
  })
})

describe('login com senha e confirmação de e-mail', () => {
  it('normaliza o e-mail para minúsculas e espaços antes de autenticar', async () => {
    setBancoAtivo(await criarBancoTeste())
    const { id, email } = await usuarioExistente()
    await db
      .update(usuarios)
      .set({ emailVerificadoEm: new Date() })
      .where(eq(usuarios.id, id))

    const resposta = await login(
      post({ email: `  ${email.toUpperCase()}  `, senha: 'senha-antiga-123' }, undefined, '203.0.113.101'),
    )

    expect(resposta.status).toBe(200)
    expect(resposta.headers.get('set-cookie')).toContain('sessao=')
    expect(await resposta.json()).toEqual({ ok: true })
  })

  it('não emite sessão quando a senha está correta mas o e-mail não foi verificado', async () => {
    setBancoAtivo(await criarBancoTeste())
    const { email } = await usuarioExistente()

    const resposta = await login(
      post({ email, senha: 'senha-antiga-123' }, undefined, '203.0.113.102'),
    )

    expect(resposta.status).toBe(401)
    expect(await resposta.json()).toEqual({ erro: 'E-mail ou senha incorretos.' })
    expect(resposta.headers.get('set-cookie')).toBeNull()
  })
})

describe('limite de tentativas nas rotas públicas de autenticação', () => {
  it('devolve 429 na 10ª tentativa de login com senha errada', async () => {
    setBancoAtivo(await criarBancoTeste())
    const { email } = await usuarioExistente()
    const ip = '203.0.113.10'

    const statuses: number[] = []
    for (let tentativa = 0; tentativa < 10; tentativa++) {
      const resposta = await login(post({ email, senha: 'senha-errada' }, undefined, ip))
      statuses.push(resposta.status)
    }

    expect(statuses).toEqual([...Array(9).fill(401), 429])
  })

  it('limita login por conta mesmo quando o solicitante alterna IPs', async () => {
    setBancoAtivo(await criarBancoTeste())
    const { email } = await usuarioExistente()
    const statuses: number[] = []

    for (let tentativa = 0; tentativa < 10; tentativa++) {
      const ip = `203.0.113.${50 + tentativa}`
      statuses.push((await login(post({ email, senha: 'senha-errada' }, undefined, ip))).status)
    }

    expect(statuses).toEqual([...Array(9).fill(401), 429])
  })

  it('limita reenvio de verificação por conta mesmo alternando IPs', async () => {
    setBancoAtivo(await criarBancoTeste())
    const { email } = await usuarioExistente()
    const statuses: number[] = []

    for (let tentativa = 0; tentativa < 10; tentativa++) {
      const ip = `203.0.113.${70 + tentativa}`
      statuses.push((await reenviar(post({ email }, undefined, ip))).status)
    }

    expect(statuses).toEqual([...Array(9).fill(202), 429])
  })

  it('limita recuperação de senha por conta mesmo alternando IPs', async () => {
    setBancoAtivo(await criarBancoTeste())
    const { email } = await usuarioExistente()
    const statuses: number[] = []

    for (let tentativa = 0; tentativa < 10; tentativa++) {
      const ip = `203.0.113.${90 + tentativa}`
      statuses.push((await esqueci(post({ email }, undefined, ip))).status)
    }

    expect(statuses).toEqual([...Array(9).fill(202), 429])
  })

  it('limita tentativas de redefinição inválidas por IP', async () => {
    setBancoAtivo(await criarBancoTeste())
    const ip = '203.0.113.31'
    const respostas: number[] = []
    for (let tentativa = 0; tentativa < 10; tentativa++) {
      const resposta = await redefinir(post({ token: 'x'.repeat(43), senha: 'senha-nova-123' }, undefined, ip))
      respostas.push(resposta.status)
    }
    expect(respostas).toEqual([...Array(9).fill(400), 429])
  })

  it('compartilha o limite entre login e esqueci-senha para o mesmo IP e e-mail', async () => {
    setBancoAtivo(await criarBancoTeste())
    const { email } = await usuarioExistente()
    const ip = '203.0.113.11'

    for (let tentativa = 0; tentativa < 9; tentativa++) {
      expect(
        (await login(post({ email, senha: 'senha-errada' }, undefined, ip))).status,
      ).toBe(401)
    }

    const bloqueada = await esqueci(post({ email }, undefined, ip))
    expect(bloqueada.status).toBe(429)
    expect(await bloqueada.json()).toEqual({
      erro: 'Muitas tentativas. Tente novamente em instantes.',
    })
  })

  it('não bloqueia outra chave quando uma já atingiu o limite', async () => {
    setBancoAtivo(await criarBancoTeste())
    const { email } = await usuarioExistente()

    for (let tentativa = 0; tentativa < 10; tentativa++) {
      await login(post({ email, senha: 'senha-errada' }, undefined, '203.0.113.12'))
    }

    const outra = await esqueci(post({ email }, undefined, '203.0.113.13'))
    expect(outra.status).toBe(202)
    expect(await outra.json()).toEqual({ ok: true })
  })
})
