import { beforeEach, afterEach, describe, expect, it } from 'vitest'

import { POST as postVisita } from '../src/app/api/v1/visitas/route'
import { POST as postSync } from '../src/app/api/v1/visitas/sync/route'
import { GET as getModelos, POST as postModelo } from '../src/app/api/v1/modelos/route'
import {
  DELETE as deleteModelo,
  PATCH as patchModelo,
} from '../src/app/api/v1/modelos/[id]/route'
import { GET as getPlano } from '../src/app/api/v1/plano/route'
import { criarSessao } from '../src/lib/auth/session'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import {
  empresas,
  membrosOrganizacao,
  modelosVisita,
  planosEmpresa,
  usuarios,
  visitas,
} from '../src/lib/db/schema'
import {
  contarLaudosCriadosNoDia,
  fimDiaBrasil,
  inicioDiaBrasil,
  LimiteLaudosPlano,
} from '../src/lib/saas/limites'
import { criarVisita } from '../src/lib/visita/service'

const ORIGINAIS = {
  EMAIL_PERMITIDO: process.env.EMAIL_PERMITIDO,
  SESSION_SECRET: process.env.SESSION_SECRET,
}

let empresaFree = ''
let empresaPaga = ''
let usuarioFree = ''
let usuarioPago = ''
let tokenFree = ''
let tokenPago = ''
let modeloFreeId = ''

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function req(
  caminho: string,
  opcoes: { metodo?: string; token?: string; corpo?: unknown } = {},
) {
  const { metodo = 'GET', token = tokenFree, corpo } = opcoes
  return new Request(`http://localhost${caminho}`, {
    method: metodo,
    headers: {
      cookie: `sessao=${token}`,
      origin: 'http://localhost',
      ...(corpo === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
  })
}

function corpoVisita(clientId: string, modeloId?: string) {
  return {
    clientId,
    ...(modeloId ? { modeloId } : {}),
    dados: { cliente: 'Cliente Teste', tipo: 'Vistoria', observacoes: 'ok' },
    capturadoEm: '2026-12-15T12:00:00.000Z',
  }
}

function visitaDireta(clientId: string) {
  return {
    clientId,
    dados: { cliente: 'Cliente Teste', tipo: 'Vistoria', observacoes: 'ok' },
    capturadoEm: new Date('2026-12-15T12:00:00.000Z'),
  }
}

beforeEach(async () => {
  process.env.EMAIL_PERMITIDO = 'free@planos.local'
  process.env.SESSION_SECRET = 'segredo-testes-planos-gating-32b'
  setBancoAtivo(await criarBancoTeste())

  const [free] = await db.insert(empresas).values({ nome: 'Org Free' }).returning()
  const [paga] = await db.insert(empresas).values({ nome: 'Org Paga' }).returning()
  empresaFree = free.id
  empresaPaga = paga.id

  const [uf] = await db
    .insert(usuarios)
    .values({ empresaId: empresaFree, email: 'free@planos.local', papel: 'proprietario' })
    .returning()
  const [up] = await db
    .insert(usuarios)
    .values({ empresaId: empresaPaga, email: 'pago@planos.local', papel: 'proprietario' })
    .returning()
  usuarioFree = uf.id
  usuarioPago = up.id

  await db.insert(membrosOrganizacao).values([
    { empresaId: empresaFree, usuarioId: usuarioFree, papel: 'proprietario', statusMembro: 'ativo' },
    { empresaId: empresaPaga, usuarioId: usuarioPago, papel: 'proprietario', statusMembro: 'ativo' },
  ])
  await db.insert(planosEmpresa).values({
    empresaId: empresaPaga,
    planoId: 'pro',
    status: 'ativa',
  })

  const [modelo] = await db
    .insert(modelosVisita)
    .values({
      empresaId: empresaFree,
      nome: 'Modelo antigo da Free',
      campos: [{ id: 1, rotulo: 'Campo', tipo: 'Texto curto', obrigatorio: true }],
      criadoPor: usuarioFree,
    })
    .returning()
  modeloFreeId = modelo.id

  tokenFree = await criarSessao(usuarioFree, empresaFree)
  tokenPago = await criarSessao(usuarioPago, empresaPaga)
})

afterEach(() => {
  setBancoAtivo(undefined)
  for (const [chave, valor] of Object.entries(ORIGINAIS)) {
    if (valor === undefined) delete process.env[chave]
    else process.env[chave] = valor
  }
})

describe('limite diário do plano Gratuito', () => {
  it('permite 2 laudos novos por dia e bloqueia o terceiro com 429', async () => {
    const c1 = '11111111-1111-4111-8111-111111111111'
    const c2 = '22222222-2222-4222-8222-222222222222'
    const c3 = '33333333-3333-4333-8333-333333333333'

    expect((await postVisita(req('/api/v1/visitas', { metodo: 'POST', corpo: corpoVisita(c1) }))).status).toBe(201)
    expect((await postVisita(req('/api/v1/visitas', { metodo: 'POST', corpo: corpoVisita(c2) }))).status).toBe(201)

    const terceira = await postVisita(
      req('/api/v1/visitas', { metodo: 'POST', corpo: corpoVisita(c3) }),
    )
    expect(terceira.status).toBe(429)
    const corpo = (await terceira.json()) as Record<string, unknown>
    expect(corpo.codigo).toBe('LIMITE_LAUDOS_DIA')
    expect(corpo.limite).toBe(2)
    expect(corpo.usados).toBe(2)

    const lista = await db.select().from(visitas)
    expect(lista).toHaveLength(2)
  })

  it('reenvio idempotente do mesmo clientId não consome a cota', async () => {
    const c1 = '44444444-4444-4444-8444-444444444444'
    const c2 = '55555555-5555-4555-8555-555555555555'
    const primeira = await criarVisita(visitaDireta(c1), empresaFree)
    await criarVisita(visitaDireta(c2), empresaFree)

    const repetida = await criarVisita(visitaDireta(c1), empresaFree)
    expect(repetida.id).toBe(primeira.id)
    expect(await contarLaudosCriadosNoDia(empresaFree)).toBe(2)
  })

  it('lote offline do Gratuito é recusado inteiro se passar do limite', async () => {
    const lote = [
      corpoVisita('66666666-6666-4666-8666-666666666666'),
      corpoVisita('77777777-7777-4777-8777-777777777777'),
      corpoVisita('88888888-8888-4888-8888-888888888888'),
    ]
    const resposta = await postSync(
      new Request('http://localhost/api/v1/visitas/sync', {
        method: 'POST',
        headers: {
          cookie: `sessao=${tokenFree}`,
          origin: 'http://localhost',
          'content-type': 'application/json',
        },
        body: JSON.stringify(lote),
      }),
    )
    expect(resposta.status).toBe(429)
    expect(await db.select().from(visitas)).toHaveLength(0)
  })

  it('plano pago não tem limite diário de laudos', async () => {
    for (let i = 0; i < 4; i++) {
      const id = `9999999${i}-9999-4999-8999-99999999999${i}`
      const resposta = await postVisita(
        req('/api/v1/visitas', { metodo: 'POST', token: tokenPago, corpo: corpoVisita(id) }),
      )
      expect(resposta.status, id).toBe(201)
    }
    expect(await contarLaudosCriadosNoDia(empresaPaga)).toBe(4)
  })

  it('conta o dia no fuso do Brasil (UTC-3)', async () => {
    const agora = new Date('2026-12-16T02:30:00.000Z') // 23:30 de 15/12 no Brasil
    expect(inicioDiaBrasil(agora).toISOString()).toBe('2026-12-15T03:00:00.000Z')
    expect(fimDiaBrasil(agora).toISOString()).toBe('2026-12-16T03:00:00.000Z')
  })

  it('expõe uso e limite no /api/v1/plano', async () => {
    await criarVisita(visitaDireta('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), empresaFree)
    const resposta = await getPlano(req('/api/v1/plano'))
    expect(resposta.status).toBe(200)
    const corpo = (await resposta.json()) as {
      plano: { id: string; recursos: Record<string, unknown> }
      uso: { laudosCriadosHoje: number; limiteLaudosDia: number | null }
    }
    expect(corpo.plano.id).toBe('gratuito')
    expect(corpo.plano.recursos).toMatchObject({
      modelosPersonalizados: false,
      limiteLaudosDia: 2,
    })
    expect(corpo.uso).toEqual({ laudosCriadosHoje: 1, limiteLaudosDia: 2 })
  })
})

describe('modelos personalizados são exclusivos dos planos pagos', () => {
  it('bloqueia criação, edição e exclusão de modelo no Gratuito com 403', async () => {
    const criar = await postModelo(
      req('/api/v1/modelos', {
        metodo: 'POST',
        corpo: { nome: 'Novo modelo', campos: [{ id: 1, rotulo: 'X', tipo: 'Texto curto' }] },
      }),
    )
    expect(criar.status).toBe(403)
    expect(((await criar.json()) as { codigo: string }).codigo).toBe('RECURSO_PAGO')

    const editar = await patchModelo(
      req(`/api/v1/modelos/${modeloFreeId}`, {
        metodo: 'PATCH',
        corpo: { nome: 'Editado', campos: [] },
      }),
      { params: Promise.resolve({ id: modeloFreeId }) },
    )
    expect(editar.status).toBe(403)

    const excluir = await deleteModelo(
      req(`/api/v1/modelos/${modeloFreeId}`, { metodo: 'DELETE' }),
      { params: Promise.resolve({ id: modeloFreeId }) },
    )
    expect(excluir.status).toBe(403)
  })

  it('lista apenas modelos prontos no Gratuito e libera todos no plano pago', async () => {
    const free = await getModelos(req('/api/v1/modelos'))
    const corpoFree = (await free.json()) as {
      modelos: unknown[]
      prontos: unknown[]
      podePersonalizar: boolean
      totalPersonalizados: number
    }
    expect(corpoFree.modelos).toEqual([])
    expect(corpoFree.podePersonalizar).toBe(false)
    expect(corpoFree.totalPersonalizados).toBe(1)
    expect(corpoFree.prontos.length).toBeGreaterThan(0)

    const pago = await getModelos(req('/api/v1/modelos', { token: tokenPago }))
    const corpoPago = (await pago.json()) as { podePersonalizar: boolean }
    expect(corpoPago.podePersonalizar).toBe(true)
  })

  it('aceita modelo pronto no Gratuito e rejeita modelo personalizado da própria organização', async () => {
    const comPronto = await postVisita(
      req('/api/v1/visitas', {
        metodo: 'POST',
        corpo: corpoVisita('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'pronto:vistoria-imovel'),
      }),
    )
    expect(comPronto.status).toBe(201)
    const json = (await comPronto.json()) as { visita: { modeloId: string | null } }
    expect(json.visita.modeloId).toBeNull()

    const comPersonalizado = await postVisita(
      req('/api/v1/visitas', {
        metodo: 'POST',
        corpo: corpoVisita('cccccccc-cccc-4ccc-8ccc-cccccccccccc', modeloFreeId),
      }),
    )
    expect(comPersonalizado.status).toBe(403)
    expect(((await comPersonalizado.json()) as { codigo: string }).codigo).toBe('RECURSO_PAGO')
  })

  it('rejeita id de modelo pronto inexistente', async () => {
    const resposta = await postVisita(
      req('/api/v1/visitas', {
        metodo: 'POST',
        corpo: corpoVisita('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'pronto:nao-existe'),
      }),
    )
    expect(resposta.status).toBe(404)
  })

  it('erro de cota é instância de LimiteLaudosPlano e não grava a terceira visita', async () => {
    await criarVisita(visitaDireta('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'), empresaFree)
    await criarVisita(visitaDireta('ffffffff-ffff-4fff-8fff-ffffffffffff'), empresaFree)
    await expect(
      criarVisita(visitaDireta('12121212-1212-4212-8212-121212121212'), empresaFree),
    ).rejects.toBeInstanceOf(LimiteLaudosPlano)
    expect(UUID_RE.test(modeloFreeId)).toBe(true)
  })
})
