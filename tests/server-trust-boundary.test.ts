import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { POST as login } from '../src/app/api/v1/auth/login/route'
import { POST as criarModelo } from '../src/app/api/v1/modelos/route'
import { acessoOuErro, ERRO_ACESSO } from '../src/lib/auth/acesso'
import { hashSenha } from '../src/lib/auth/password'
import { criarSessao, hashTokenSessao } from '../src/lib/auth/session'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { empresas, modelosVisita, planosEmpresa, sessoes, usuarios } from '../src/lib/db/schema'

const EMAIL_PERMITIDO_ORIGINAL = process.env.EMAIL_PERMITIDO
const SESSION_SECRET_ORIGINAL = process.env.SESSION_SECRET
const EMAIL = 'security-test@example.local'

let token: string
let empresaId: string
let outraEmpresaId: string

function request(
  corpo?: unknown,
  method = 'GET',
  cookie = token,
  headers: Record<string, string> = {},
): Request {
  return new Request('http://localhost/api/v1/security-test', {
    method,
    headers: {
      ...(cookie ? { cookie: `sessao=${cookie}` } : {}),
      ...(corpo === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
  })
}

beforeEach(async () => {
  process.env.EMAIL_PERMITIDO = EMAIL
  process.env.SESSION_SECRET = 'test-secret-for-security-regression'
  setBancoAtivo(await criarBancoTeste())

  const [empresa] = await db.insert(empresas).values({ nome: 'Tenant A' }).returning()
  const [outraEmpresa] = await db.insert(empresas).values({ nome: 'Tenant B' }).returning()
  empresaId = empresa.id
  outraEmpresaId = outraEmpresa.id
  await db.insert(planosEmpresa).values({
    empresaId,
    planoId: 'pro',
    status: 'ativa',
  })

  const [usuario] = await db
    .insert(usuarios)
    .values({
      empresaId,
      email: EMAIL,
      senhaHash: await hashSenha('senha-correta-123'),
      emailVerificadoEm: new Date(),
    })
    .returning()

  token = await criarSessao(usuario.id, empresaId)
})

afterEach(() => {
  setBancoAtivo(undefined)
  if (EMAIL_PERMITIDO_ORIGINAL === undefined) delete process.env.EMAIL_PERMITIDO
  else process.env.EMAIL_PERMITIDO = EMAIL_PERMITIDO_ORIGINAL
  if (SESSION_SECRET_ORIGINAL === undefined) delete process.env.SESSION_SECRET
  else process.env.SESSION_SECRET = SESSION_SECRET_ORIGINAL
})

describe('trust boundaries de autenticação e tenant', () => {
  it('rejeita sessão cujo tenant não corresponde ao tenant atual do usuário', async () => {
    await db
      .update(sessoes)
      .set({ empresaId: outraEmpresaId })
      .where(eq(sessoes.id, hashTokenSessao(token)))

    const resultado = await acessoOuErro(request())
    expect('resposta' in resultado).toBe(true)
    if ('resposta' in resultado) {
      expect(resultado.resposta.status).toBe(403)
      expect(await resultado.resposta.json()).toEqual(ERRO_ACESSO)
    }
  })

  it('não aceita flags forjadas pelo navegador como prova de senha correta', async () => {
    const resposta = await login(
      request(
        {
          email: EMAIL,
          senha: 'senha-incorreta',
          authenticated: true,
          senhaValida: true,
          isAdmin: true,
          role: 'admin',
          empresaId: outraEmpresaId,
        },
        'POST',
        '',
      ),
    )

    // O schema estrito rejeita propriedades forjadas com 400; o importante é
    // que nenhuma sessão nasce e a senha incorreta não é aceita.
    expect([400, 401]).toContain(resposta.status)
    expect(resposta.headers.get('set-cookie')).toBeNull()
    const corpo = (await resposta.json()) as { erro?: string }
    expect(corpo.erro).toBeTruthy()
  })

  it('bloqueia mutações autenticadas que vêm de outra origem', async () => {
    const resposta = await criarModelo(
      request(
        { nome: 'Tentativa externa', campos: [] },
        'POST',
        token,
        { origin: 'https://attacker.example' },
      ),
    )

    expect(resposta.status).toBe(403)
    expect(await resposta.json()).toEqual({ erro: 'Origem não permitida.' })
    expect(await db.select().from(modelosVisita)).toHaveLength(0)
  })

  it('bloqueia Fetch Metadata marcado como cross-site', async () => {
    const resposta = await criarModelo(
      request(
        { nome: 'Tentativa externa', campos: [] },
        'POST',
        token,
        { 'sec-fetch-site': 'cross-site' },
      ),
    )

    expect(resposta.status).toBe(403)
    expect(await db.select().from(modelosVisita)).toHaveLength(0)
  })

  it('aceita loopback local quando o host é localhost e a origem é 127.0.0.1', async () => {
    const resposta = await criarModelo(
      request(
        { nome: 'Loopback local', campos: [] },
        'POST',
        token,
        { origin: 'http://127.0.0.1:3000' },
      ),
    )

    expect(resposta.status).toBe(201)
  })

  it('persiste texto com aparência de SQL como dado literal e ignora empresaId forjado', async () => {
    const nome = "Teste'); DROP TABLE usuarios; --"
    const resposta = await criarModelo(
      request(
        { nome, campos: [], empresaId: outraEmpresaId, role: 'admin' },
        'POST',
        token,
        { origin: 'http://localhost' },
      ),
    )

    expect(resposta.status).toBe(201)
    const json = (await resposta.json()) as { modelo: { id: string } }
    const [modelo] = await db
      .select()
      .from(modelosVisita)
      .where(eq(modelosVisita.id, json.modelo.id))
      .limit(1)

    expect(modelo.nome).toBe(nome)
    expect(modelo.empresaId).toBe(empresaId)
    expect(await db.select().from(usuarios)).toHaveLength(1)
  })
})
