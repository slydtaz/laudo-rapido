import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { eq } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { hashSenha } from '../src/lib/auth/password'
import { criarSessao, hashTokenSessao } from '../src/lib/auth/session'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import {
  empresas,
  membrosOrganizacao,
  sessoes,
  usuarios,
  visitas,
} from '../src/lib/db/schema'

let dir = ''
let rotas: {
  exportar: typeof import('../src/app/api/v1/conta/exportar/route')
  sessoes: typeof import('../src/app/api/v1/conta/sessoes/route')
  sessaoId: typeof import('../src/app/api/v1/conta/sessoes/[id]/route')
  exclusao: typeof import('../src/app/api/v1/conta/exclusao/route')
}

const envOriginal = {
  ADMIN_STORE_DIR: process.env.ADMIN_STORE_DIR,
  RELATOS_EMAIL_WEBHOOK_URL: process.env.RELATOS_EMAIL_WEBHOOK_URL,
  RELATOS_EMAIL: process.env.RELATOS_EMAIL,
  EMAIL_WEBHOOK_URL: process.env.EMAIL_WEBHOOK_URL,
  RESEND_API_KEY: process.env.RESEND_API_KEY,
}

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'laudo-conta-rotas-'))
  process.env.ADMIN_STORE_DIR = dir
  process.env.RELATOS_EMAIL_WEBHOOK_URL = 'https://hook.exemplo/relatos'
  process.env.RELATOS_EMAIL = 'destino@exemplo.com'
  delete process.env.EMAIL_WEBHOOK_URL
  delete process.env.RESEND_API_KEY
  vi.stubGlobal('fetch', vi.fn(async () => new Response('ok', { status: 200 })))
  rotas = {
    exportar: await import('../src/app/api/v1/conta/exportar/route'),
    sessoes: await import('../src/app/api/v1/conta/sessoes/route'),
    sessaoId: await import('../src/app/api/v1/conta/sessoes/[id]/route'),
    exclusao: await import('../src/app/api/v1/conta/exclusao/route'),
  }
})

afterAll(async () => {
  vi.unstubAllGlobals()
  for (const [chave, valor] of Object.entries(envOriginal)) {
    if (valor === undefined) delete process.env[chave]
    else process.env[chave] = valor
  }
  if (dir) await rm(dir, { recursive: true, force: true })
})

let empresaId = ''
let usuarioId = ''
let token = ''

beforeEach(async () => {
  setBancoAtivo(await criarBancoTeste())
  const [empresa] = await db.insert(empresas).values({ nome: 'Org Conta' }).returning()
  empresaId = empresa.id
  const [usuario] = await db
    .insert(usuarios)
    .values({
      empresaId,
      email: 'titular@conta.local',
      nome: 'Titular',
      papel: 'proprietario',
      statusMembro: 'ativo',
      senhaHash: await hashSenha('SenhaForte123'),
      emailVerificadoEm: new Date(),
    })
    .returning()
  usuarioId = usuario.id
  await db.insert(membrosOrganizacao).values({
    empresaId,
    usuarioId,
    papel: 'proprietario',
    statusMembro: 'ativo',
  })
  await db.insert(visitas).values({
    empresaId,
    clientId: '11111111-1111-4111-8111-111111111111',
    status: 'sincronizada',
    dados: { cliente: 'Padaria', tipo: 'Visita', observacoes: 'Teste' },
    capturadoEm: new Date('2026-12-14T10:00:00.000Z'),
    criadoPor: usuarioId,
  })
  token = await criarSessao(usuarioId, empresaId)
})

afterEach(() => {
  setBancoAtivo(undefined)
})

function reqAutenticada(url: string, init: RequestInit = {}) {
  return new Request(`http://localhost${url}`, {
    ...init,
    headers: {
      cookie: `sessao=${token}`,
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  })
}

describe('rotas reais da conta', () => {
  it('exporta os dados da conta em JSON sem hashes ou segredos', async () => {
    const resposta = await rotas.exportar.GET(reqAutenticada('/api/v1/conta/exportar'))
    expect(resposta.status).toBe(200)
    expect(resposta.headers.get('content-disposition')).toContain('attachment')
    const texto = await resposta.text()
    const dados = JSON.parse(texto) as {
      conta: { email: string }
      laudos: unknown[]
      organizacoes: Array<{ nome: string }>
    }
    expect(dados.conta.email).toBe('titular@conta.local')
    expect(dados.laudos).toHaveLength(1)
    expect(dados.organizacoes[0]?.nome).toBe('Org Conta')
    expect(texto).not.toContain('senhaHash')
    expect(texto).not.toContain('argon2')
  })

  it('lista e encerra sessões da própria conta sem derrubar a sessão atual', async () => {
    const outra = await criarSessao(usuarioId, empresaId)

    const lista = await rotas.sessoes.GET(reqAutenticada('/api/v1/conta/sessoes'))
    const corpo = (await lista.json()) as {
      sessoes: Array<{ id: string; atual: boolean }>
    }
    expect(corpo.sessoes).toHaveLength(2)
    expect(corpo.sessoes.filter((item) => item.atual)).toHaveLength(1)
    expect(corpo.sessoes.find((item) => item.atual)?.id).toBe(hashTokenSessao(token))

    const encerrarOutra = await rotas.sessaoId.DELETE(
      reqAutenticada(`/api/v1/conta/sessoes/${hashTokenSessao(outra)}`, { method: 'DELETE' }),
      { params: Promise.resolve({ id: hashTokenSessao(outra) }) },
    )
    expect(encerrarOutra.status).toBe(200)

    const atualErr = await rotas.sessaoId.DELETE(
      reqAutenticada(`/api/v1/conta/sessoes/${hashTokenSessao(token)}`, { method: 'DELETE' }),
      { params: Promise.resolve({ id: hashTokenSessao(token) }) },
    )
    expect(atualErr.status).toBe(400)

    await criarSessao(usuarioId, empresaId)
    const encerrarTodas = await rotas.sessoes.DELETE(
      reqAutenticada('/api/v1/conta/sessoes', { method: 'DELETE' }),
    )
    const resultado = (await encerrarTodas.json()) as { ok: boolean; encerradas: number }
    expect(resultado.ok).toBe(true)
    expect(resultado.encerradas).toBe(1)
    const restantes = await db
      .select()
      .from(sessoes)
      .where(eq(sessoes.usuarioId, usuarioId))
    expect(restantes).toHaveLength(1)
    expect(restantes[0].id).toBe(hashTokenSessao(token))
  })

  it('registra o pedido de exclusão, suspende o acesso e encerra sessões', async () => {
    const resumo = await rotas.exclusao.GET(reqAutenticada('/api/v1/conta/exclusao'))
    const dadosResumo = (await resumo.json()) as {
      conta: { temSenha: boolean }
      resumo: { podeExcluir: boolean; laudos: number }
    }
    expect(dadosResumo.conta.temSenha).toBe(true)
    expect(dadosResumo.resumo.podeExcluir).toBe(true)
    expect(dadosResumo.resumo.laudos).toBe(1)

    const erroSenha = await rotas.exclusao.POST(
      reqAutenticada('/api/v1/conta/exclusao', {
        method: 'POST',
        body: JSON.stringify({ confirmar: 'EXCLUIR', senha: 'errada' }),
      }),
    )
    expect(erroSenha.status).toBe(403)

    const pedido = await rotas.exclusao.POST(
      reqAutenticada('/api/v1/conta/exclusao', {
        method: 'POST',
        body: JSON.stringify({ confirmar: 'EXCLUIR', senha: 'SenhaForte123' }),
      }),
    )
    expect(pedido.status).toBe(201)
    const corpo = (await pedido.json()) as { ok: boolean; protocolo: string; emailStatus: string }
    expect(corpo.ok).toBe(true)
    expect(corpo.protocolo).toBeTruthy()
    expect(corpo.emailStatus).toBe('enviado')
    expect(pedido.headers.get('set-cookie')).toContain('sessao=')

    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.id, usuarioId))
    expect(usuario.statusMembro).toBe('suspenso')
    const sessoesRestantes = await db
      .select()
      .from(sessoes)
      .where(eq(sessoes.usuarioId, usuarioId))
    expect(sessoesRestantes).toHaveLength(0)
  })
})
