import { afterEach, describe, expect, it } from 'vitest'
import { POST as login } from '../src/app/api/v1/auth/login/route'
import { POST as criarModelo } from '../src/app/api/v1/modelos/route'
import { acessoOuErro } from '../src/lib/auth/acesso'
import { hashSenha, verificarSenha } from '../src/lib/auth/password'
import { criarSessao, hashTokenSessao, lerSessao } from '../src/lib/auth/session'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { empresas, modelosVisita, planosEmpresa, sessoes, usuarios } from '../src/lib/db/schema'

const EMAIL_PERMITIDO_ORIGINAL = process.env.EMAIL_PERMITIDO
const SESSION_SECRET_ORIGINAL = process.env.SESSION_SECRET

afterEach(() => {
  setBancoAtivo(undefined)
  if (EMAIL_PERMITIDO_ORIGINAL === undefined) delete process.env.EMAIL_PERMITIDO
  else process.env.EMAIL_PERMITIDO = EMAIL_PERMITIDO_ORIGINAL
  if (SESSION_SECRET_ORIGINAL === undefined) delete process.env.SESSION_SECRET
  else process.env.SESSION_SECRET = SESSION_SECRET_ORIGINAL
})

describe('auth', () => {
  it('valida senha e mantém sessão com empresa', async () => {
    setBancoAtivo(await criarBancoTeste())
    const hash = await hashSenha('senha-forte-123')
    expect(await verificarSenha('errada', hash)).toBe(false)
    expect(await verificarSenha('senha-forte-123', hash)).toBe(true)
    const token = await criarSessao('u-1', 'e-1')
    const [armazenada] = await db.select().from(sessoes)
    expect(armazenada.id).toBe(hashTokenSessao(token))
    expect(armazenada.id).not.toBe(token)
    expect(armazenada.id).toMatch(/^[a-f0-9]{64}$/)

    const req = new Request('http://localhost/', { headers: { cookie: `sessao=${token}` } })
    await expect(lerSessao(req)).resolves.toEqual({ usuarioId: 'u-1', empresaId: 'e-1' })
  })

  it('rejeita sessão cujo tenant diverge da empresa persistida do usuário', async () => {
    setBancoAtivo(await criarBancoTeste())
    process.env.EMAIL_PERMITIDO = 'responsavel@exemplo.local'

    const [empresaAtual] = await db.insert(empresas).values({ nome: 'Empresa A' }).returning()
    const [empresaDaSessao] = await db.insert(empresas).values({ nome: 'Empresa B' }).returning()
    const [usuario] = await db
      .insert(usuarios)
      .values({ empresaId: empresaAtual.id, email: 'responsavel@exemplo.local' })
      .returning()
    const token = await criarSessao(usuario.id, empresaDaSessao.id)

    const resultado = await acessoOuErro(
      new Request('http://localhost/api/v1/conta', { headers: { cookie: `sessao=${token}` } }),
    )

    expect('resposta' in resultado).toBe(true)
    if ('resposta' in resultado) expect(resultado.resposta.status).toBe(403)
  })

  it('ignora empresaId e flags de autorização enviados pelo navegador', async () => {
    setBancoAtivo(await criarBancoTeste())
    process.env.EMAIL_PERMITIDO = 'responsavel@exemplo.local'

    const [empresaCorreta] = await db.insert(empresas).values({ nome: 'Empresa autorizada' }).returning()
    const [empresaAtacante] = await db.insert(empresas).values({ nome: 'Outra empresa' }).returning()
    await db.insert(planosEmpresa).values({
      empresaId: empresaCorreta.id,
      planoId: 'pro',
      status: 'ativa',
    })
    const [usuario] = await db
      .insert(usuarios)
      .values({ empresaId: empresaCorreta.id, email: 'responsavel@exemplo.local' })
      .returning()
    const token = await criarSessao(usuario.id, empresaCorreta.id)

    const resposta = await criarModelo(
      new Request('http://localhost/api/v1/modelos', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: `sessao=${token}`,
        },
        body: JSON.stringify({
          nome: 'Modelo controlado pelo servidor',
          campos: [],
          empresaId: empresaAtacante.id,
          autenticado: true,
          senhaValida: true,
          isAdmin: true,
        }),
      }),
    )

    expect(resposta.status).toBe(201)
    const [modelo] = await db.select().from(modelosVisita)
    expect(modelo.empresaId).toBe(empresaCorreta.id)
    expect(modelo.empresaId).not.toBe(empresaAtacante.id)
  })

  it('não aceita senha falsa só porque o navegador envia senhaValida=true', async () => {
    setBancoAtivo(await criarBancoTeste())
    process.env.EMAIL_PERMITIDO = 'responsavel@exemplo.local'
    process.env.SESSION_SECRET = 'test-secret-for-rate-limit-32-bytes'

    const [empresa] = await db.insert(empresas).values({ nome: 'Empresa' }).returning()
    await db.insert(usuarios).values({
      empresaId: empresa.id,
      email: 'responsavel@exemplo.local',
      senhaHash: await hashSenha('senha-correta-123'),
      emailVerificadoEm: new Date(),
    })

    const resposta = await login(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '192.0.2.199',
        },
        body: JSON.stringify({
          email: 'responsavel@exemplo.local',
          senha: 'senha-incorreta',
          senhaValida: true,
          passwordCorrect: true,
          autenticado: true,
          isAdmin: true,
        }),
      }),
    )

    // O schema estrito rejeita os campos de autoridade extras antes de avaliar a senha.
    expect(resposta.status).toBe(400)
    expect(resposta.headers.get('set-cookie')).toBeNull()

    // Sem os campos falsos, a senha errada continua sendo recusada pelo Argon2 no servidor.
    const tentativaSemCamposExtras = await login(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '192.0.2.200',
        },
        body: JSON.stringify({
          email: 'responsavel@exemplo.local',
          senha: 'senha-incorreta',
        }),
      }),
    )
    expect(tentativaSemCamposExtras.status).toBe(401)
    expect(tentativaSemCamposExtras.headers.get('set-cookie')).toBeNull()
  })


  it('rejeita campos extras no login mesmo com senha correta', async () => {
    setBancoAtivo(await criarBancoTeste())
    process.env.EMAIL_PERMITIDO = 'estrito@exemplo.local'
    process.env.SESSION_SECRET = 'test-secret-for-strict-login-contract'

    const [empresa] = await db.insert(empresas).values({ nome: 'Empresa Estrita' }).returning()
    await db.insert(usuarios).values({
      empresaId: empresa.id,
      email: 'estrito@exemplo.local',
      senhaHash: await hashSenha('senha-correta-123'),
      emailVerificadoEm: new Date(),
    })

    const resposta = await login(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'estrito@exemplo.local',
          senha: 'senha-correta-123',
          senhaValida: true,
          isAdmin: true,
          empresaId: '11111111-1111-4111-8111-111111111111',
        }),
      }),
    )

    expect(resposta.status).toBe(400)
    expect(resposta.headers.get('set-cookie')).toBeNull()
  })

  it('recusa chamadas diretas à API sem cookie de sessão', async () => {
    setBancoAtivo(await criarBancoTeste())
    const resultado = await acessoOuErro(new Request('http://localhost/api/v1/conta'))
    expect('resposta' in resultado).toBe(true)
    if ('resposta' in resultado) expect(resultado.resposta.status).toBe(401)
  })
})
