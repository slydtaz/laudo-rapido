import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { GET as getModelos, POST as postModelo } from '../src/app/api/v1/modelos/route'
import { DELETE as deleteModelo, GET as getModelo, PATCH as patchModelo } from '../src/app/api/v1/modelos/[id]/route'
import { DELETE as revogarCompartilhamento, POST as compartilharModelo } from '../src/app/api/v1/modelos/[id]/compartilhar/route'
import { POST as importarModelo } from '../src/app/api/v1/modelos/importar/[token]/route'
import { POST as postVisita, GET as getVisitas } from '../src/app/api/v1/visitas/route'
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
import { MODELOS_PRONTOS } from '../src/lib/modelos/prontos'
import { normalizarCamposModelo } from '../src/lib/modelos/tipos'

const ORIGINAIS = {
  EMAIL_PERMITIDO: process.env.EMAIL_PERMITIDO,
  SESSION_SECRET: process.env.SESSION_SECRET,
}

let empresaA = ''
let empresaB = ''
let usuarioA = ''
let usuarioB = ''
let usuarioLeitor = ''
let tokenA = ''
let tokenB = ''
let tokenLeitor = ''

function req(
  caminho: string,
  opcoes: { metodo?: string; token?: string; corpo?: unknown; headers?: Record<string, string> } = {},
) {
  const { metodo = 'GET', token = tokenA, corpo, headers = {} } = opcoes
  return new Request(`http://localhost${caminho}`, {
    method: metodo,
    headers: {
      ...(token ? { cookie: `sessao=${token}` } : {}),
      ...(corpo === undefined ? {} : { 'content-type': 'application/json' }),
      origin: 'http://localhost',
      ...headers,
    },
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
  })
}

beforeEach(async () => {
  process.env.EMAIL_PERMITIDO = 'modelos-a@exemplo.local'
  process.env.SESSION_SECRET = 'segredo-testes-modelos-com-32-bytes'
  setBancoAtivo(await criarBancoTeste())

  const [a] = await db.insert(empresas).values({ nome: 'Org Modelos A' }).returning()
  const [b] = await db.insert(empresas).values({ nome: 'Org Modelos B' }).returning()
  empresaA = a.id
  empresaB = b.id

  // Estes testes cobrem o CRUD de modelos personalizados no plano pago.
  await db.insert(planosEmpresa).values([
    { empresaId: empresaA, planoId: 'pro', status: 'ativa' },
    { empresaId: empresaB, planoId: 'pro', status: 'ativa' },
  ])

  const [ua] = await db
    .insert(usuarios)
    .values({ empresaId: empresaA, email: 'modelos-a@exemplo.local', papel: 'proprietario' })
    .returning()
  const [ub] = await db
    .insert(usuarios)
    .values({ empresaId: empresaB, email: 'modelos-b@exemplo.local', papel: 'proprietario' })
    .returning()
  const [ul] = await db
    .insert(usuarios)
    .values({ empresaId: empresaA, email: 'modelos-leitor@exemplo.local', papel: 'leitor' })
    .returning()
  usuarioA = ua.id
  usuarioB = ub.id
  usuarioLeitor = ul.id

  await db.insert(membrosOrganizacao).values([
    { empresaId: empresaA, usuarioId: usuarioA, papel: 'proprietario', statusMembro: 'ativo' },
    { empresaId: empresaA, usuarioId: usuarioLeitor, papel: 'leitor', statusMembro: 'ativo' },
    { empresaId: empresaB, usuarioId: usuarioB, papel: 'proprietario', statusMembro: 'ativo' },
  ])

  tokenA = await criarSessao(usuarioA, empresaA)
  tokenB = await criarSessao(usuarioB, empresaB)
  tokenLeitor = await criarSessao(usuarioLeitor, empresaA)
})

afterEach(() => {
  setBancoAtivo(undefined)
  for (const [chave, valor] of Object.entries(ORIGINAIS)) {
    if (valor === undefined) delete process.env[chave]
    else process.env[chave] = valor
  }
})

describe('biblioteca de modelos prontos', () => {
  it('tem modelos únicos nas três categorias e todos os campos são válidos', () => {
    expect(MODELOS_PRONTOS.length).toBeGreaterThanOrEqual(15)
    const ids = MODELOS_PRONTOS.map((modelo) => modelo.id)
    expect(new Set(ids).size).toBe(ids.length)

    const categorias = new Set(MODELOS_PRONTOS.map((modelo) => modelo.categoria))
    expect(categorias).toEqual(new Set(['Técnico', 'Saúde', 'Serviços']))

    for (const modelo of MODELOS_PRONTOS) {
      expect(modelo.nome.trim().length, modelo.id).toBeGreaterThan(3)
      expect(modelo.descricao.trim().length, modelo.id).toBeGreaterThan(10)
      const normalizados = normalizarCamposModelo(modelo.campos)
      expect(normalizados, modelo.id).toHaveLength(modelo.campos.length)
      expect(normalizados.filter((campo) => campo.tipo === 'secao').length, modelo.id).toBeGreaterThanOrEqual(2)
      expect(normalizados.filter((campo) => campo.tipo !== 'secao').length, modelo.id).toBeGreaterThanOrEqual(6)
      for (const campo of normalizados) {
        if (campo.tipo === 'Seleção') {
          expect(campo.opcoes?.length ?? 0, `${modelo.id}:${campo.rotulo}`).toBeGreaterThanOrEqual(2)
        }
      }
    }
  })

  it('lista os modelos prontos junto com os modelos salvos da organização', async () => {
    await db.insert(modelosVisita).values({
      empresaId: empresaA,
      nome: 'Meu modelo',
      campos: [{ id: 1, rotulo: 'Cliente', tipo: 'Texto curto', obrigatorio: true }],
      criadoPor: usuarioA,
    })
    await db.insert(modelosVisita).values({
      empresaId: empresaB,
      nome: 'Modelo secreto B',
      campos: [],
      criadoPor: usuarioB,
    })

    const resposta = await getModelos(req('/api/v1/modelos'))
    expect(resposta.status).toBe(200)
    const corpo = (await resposta.json()) as {
      modelos: Array<{ nome: string }>
      prontos: unknown[]
    }
    expect(corpo.modelos.map((modelo) => modelo.nome)).toEqual(['Meu modelo'])
    expect(corpo.prontos.length).toBe(MODELOS_PRONTOS.length)
  })
})

describe('CRUD de modelos com isolamento por organização', () => {
  it('cria o modelo com campos saneados, autor e campos de seleção', async () => {
    const resposta = await postModelo(
      req('/api/v1/modelos', {
        metodo: 'POST',
        corpo: {
          nome: 'Modelo personalizado',
          campos: [
            { id: 1, rotulo: 'Paciente', tipo: 'Texto curto', obrigatorio: true, extra: 'ignorado' },
            { id: 2, rotulo: 'Risco', tipo: 'Seleção', obrigatorio: true, opcoes: ['Baixo', 'Alto'] },
            { id: 3, rotulo: 'Seção extra', tipo: 'secao', obrigatorio: true },
          ],
        },
      }),
    )
    expect(resposta.status).toBe(201)
    const { modelo } = (await resposta.json()) as {
      modelo: { id: string; nome: string; campos: Array<Record<string, unknown>>; criadoPor: string | null }
    }
    expect(modelo.nome).toBe('Modelo personalizado')
    expect(modelo.criadoPor).toBe(usuarioA)
    expect(modelo.campos[0]).toEqual({ id: 1, rotulo: 'Paciente', tipo: 'Texto curto', obrigatorio: true })
    expect(modelo.campos[1]).toMatchObject({ tipo: 'Seleção', opcoes: ['Baixo', 'Alto'] })
    expect(modelo.campos[2]).toMatchObject({ tipo: 'secao', obrigatorio: false })
  })

  it('aceita metadados e campos técnicos avançados, descartando propriedades desconhecidas', async () => {
    const resposta = await postModelo(
      req('/api/v1/modelos', {
        metodo: 'POST',
        corpo: {
          nome: 'Modelo técnico',
          descricao: 'Descrição do modelo técnico.',
          categoria: 'Técnico',
          campos: [
            {
              id: 1,
              rotulo: 'E-mail do responsável',
              tipo: 'E-mail',
              obrigatorio: true,
              dica: 'Usado para contato',
              placeholder: 'nome@empresa.com',
              valorPadrao: 'contato@empresa.com',
              largura: 'meia',
              forjado: 'x',
            },
            {
              id: 2,
              rotulo: 'Pressão',
              tipo: 'Número',
              obrigatorio: false,
              minimo: '1',
              maximo: '10',
              unidade: 'bar',
            },
          ],
        },
      }),
    )
    expect(resposta.status).toBe(201)
    const { modelo } = (await resposta.json()) as {
      modelo: {
        descricao: string
        categoria: string
        campos: Array<Record<string, unknown>>
      }
    }
    expect(modelo.descricao).toBe('Descrição do modelo técnico.')
    expect(modelo.categoria).toBe('Técnico')
    expect(modelo.campos[0]).toEqual({
      id: 1,
      rotulo: 'E-mail do responsável',
      tipo: 'E-mail',
      obrigatorio: true,
      dica: 'Usado para contato',
      placeholder: 'nome@empresa.com',
      valorPadrao: 'contato@empresa.com',
      largura: 'meia',
    })
    expect(modelo.campos[1]).toMatchObject({
      tipo: 'Número',
      minimo: 1,
      maximo: 10,
      unidade: 'bar',
    })
  })

  it('edita o próprio modelo, mas leitor e outra organização não podem alterar', async () => {
    const [modelo] = await db
      .insert(modelosVisita)
      .values({
        empresaId: empresaA,
        nome: 'Original',
        campos: [{ id: 1, rotulo: 'Cliente', tipo: 'Texto curto', obrigatorio: true }],
        criadoPor: usuarioA,
      })
      .returning()

    const lido = await getModelo(req(`/api/v1/modelos/${modelo.id}`), {
      params: Promise.resolve({ id: modelo.id }),
    })
    expect(lido.status).toBe(200)

    const leitor = await patchModelo(
      req(`/api/v1/modelos/${modelo.id}`, {
        metodo: 'PATCH',
        token: tokenLeitor,
        corpo: { nome: 'Tentativa', campos: [] },
      }),
      { params: Promise.resolve({ id: modelo.id }) },
    )
    expect(leitor.status).toBe(403)

    const outroTenant = await patchModelo(
      req(`/api/v1/modelos/${modelo.id}`, {
        metodo: 'PATCH',
        token: tokenB,
        corpo: { nome: 'Invadido', campos: [] },
      }),
      { params: Promise.resolve({ id: modelo.id }) },
    )
    expect(outroTenant.status).toBe(404)

    const editado = await patchModelo(
      req(`/api/v1/modelos/${modelo.id}`, {
        metodo: 'PATCH',
        corpo: {
          nome: 'Editado',
          campos: [{ id: 5, rotulo: 'Novo campo', tipo: 'Número', obrigatorio: false }],
        },
      }),
      { params: Promise.resolve({ id: modelo.id }) },
    )
    expect(editado.status).toBe(200)
    const corpo = (await editado.json()) as { modelo: { nome: string; campos: unknown[] } }
    expect(corpo.modelo.nome).toBe('Editado')
    expect(corpo.modelo.campos).toHaveLength(1)
  })

  it('exclui o modelo, solta a referência dos laudos e bloqueia leitor/outro tenant', async () => {
    const [modelo] = await db
      .insert(modelosVisita)
      .values({
        empresaId: empresaA,
        nome: 'Para excluir',
        campos: [],
        criadoPor: usuarioA,
      })
      .returning()
    const [visita] = await db
      .insert(visitas)
      .values({
        empresaId: empresaA,
        modeloId: modelo.id,
        clientId: '77777777-7777-4777-8777-777777777777',
        dados: {
          cliente: 'Cliente',
          tipo: 'Visita',
          observacoes: 'ok',
          camposExtras: [{ id: 1, rotulo: 'Campo', tipo: 'Texto curto', valor: 'guardado' }],
        },
        token: 'token-modelo-excluido',
        criadoPor: usuarioA,
        capturadoEm: new Date(),
      })
      .returning()

    const leitor = await deleteModelo(
      req(`/api/v1/modelos/${modelo.id}`, { metodo: 'DELETE', token: tokenLeitor }),
      { params: Promise.resolve({ id: modelo.id }) },
    )
    expect(leitor.status).toBe(403)

    const outroTenant = await deleteModelo(
      req(`/api/v1/modelos/${modelo.id}`, { metodo: 'DELETE', token: tokenB }),
      { params: Promise.resolve({ id: modelo.id }) },
    )
    expect(outroTenant.status).toBe(404)

    const apagado = await deleteModelo(
      req(`/api/v1/modelos/${modelo.id}`, { metodo: 'DELETE' }),
      { params: Promise.resolve({ id: modelo.id }) },
    )
    expect(apagado.status).toBe(200)

    const [visitaAtualizada] = await db.select().from(visitas).where(eq(visitas.id, visita.id))
    expect(visitaAtualizada.modeloId).toBeNull()
    expect(visitaAtualizada.dados.camposExtras?.[0].valor).toBe('guardado')

    const repetido = await deleteModelo(
      req(`/api/v1/modelos/${modelo.id}`, { metodo: 'DELETE' }),
      { params: Promise.resolve({ id: modelo.id }) },
    )
    expect(repetido.status).toBe(404)
  })
})

describe('compartilhamento de modelos por link', () => {
  it('gera link estável, importa uma cópia para outra conta e pode ser revogado', async () => {
    const [modelo] = await db
      .insert(modelosVisita)
      .values({
        empresaId: empresaA,
        nome: 'Modelo compartilhado',
        campos: [
          { id: 1, rotulo: 'Seção', tipo: 'secao', obrigatorio: false },
          { id: 2, rotulo: 'Cliente', tipo: 'Texto curto', obrigatorio: true },
          { id: 3, rotulo: 'Risco', tipo: 'Seleção', obrigatorio: false, opcoes: ['Baixo', 'Alto'] },
        ],
        criadoPor: usuarioA,
      })
      .returning()

    const compartilhado = await compartilharModelo(
      req(`/api/v1/modelos/${modelo.id}/compartilhar`, { metodo: 'POST', corpo: {} }),
      { params: Promise.resolve({ id: modelo.id }) },
    )
    expect(compartilhado.status).toBe(200)
    const dadosLink = (await compartilhado.json()) as { token: string; caminho: string }
    expect(dadosLink.token.length).toBeGreaterThan(10)
    expect(dadosLink.caminho).toBe(`/m/${dadosLink.token}`)

    const repetido = await compartilharModelo(
      req(`/api/v1/modelos/${modelo.id}/compartilhar`, { metodo: 'POST', corpo: {} }),
      { params: Promise.resolve({ id: modelo.id }) },
    )
    expect(((await repetido.json()) as { token: string }).token).toBe(dadosLink.token)

    const mesmoDono = await importarModelo(
      req(`/api/v1/modelos/importar/${dadosLink.token}`, { metodo: 'POST', corpo: {} }),
      { params: Promise.resolve({ token: dadosLink.token }) },
    )
    expect(mesmoDono.status).toBe(409)

    const leitor = await importarModelo(
      req(`/api/v1/modelos/importar/${dadosLink.token}`, {
        metodo: 'POST',
        token: tokenLeitor,
        corpo: {},
      }),
      { params: Promise.resolve({ token: dadosLink.token }) },
    )
    expect(leitor.status).toBe(403)

    const importado = await importarModelo(
      req(`/api/v1/modelos/importar/${dadosLink.token}`, {
        metodo: 'POST',
        token: tokenB,
        corpo: {},
      }),
      { params: Promise.resolve({ token: dadosLink.token }) },
    )
    expect(importado.status).toBe(201)
    const corpoImportado = (await importado.json()) as {
      modelo: { id: string; empresaId: string; nome: string; campos: Array<Record<string, unknown>>; criadoPor: string }
    }
    expect(corpoImportado.modelo.id).not.toBe(modelo.id)
    expect(corpoImportado.modelo.empresaId).toBe(empresaB)
    expect(corpoImportado.modelo.criadoPor).toBe(usuarioB)
    expect(corpoImportado.modelo.nome).toBe('Modelo compartilhado')
    expect(corpoImportado.modelo.campos).toHaveLength(3)

    const revogado = await revogarCompartilhamento(
      req(`/api/v1/modelos/${modelo.id}/compartilhar`, { metodo: 'DELETE' }),
      { params: Promise.resolve({ id: modelo.id }) },
    )
    expect(revogado.status).toBe(200)
    const aposRevogar = await importarModelo(
      req(`/api/v1/modelos/importar/${dadosLink.token}`, {
        metodo: 'POST',
        token: tokenB,
        corpo: {},
      }),
      { params: Promise.resolve({ token: dadosLink.token }) },
    )
    expect(aposRevogar.status).toBe(404)
  })
})

describe('campos extras do modelo no laudo', () => {
  it('salva e devolve campos extras validados sem aceitar propriedades forjadas', async () => {
    const corpo = {
      clientId: '88888888-8888-4888-8888-888888888888',
      dados: {
        cliente: 'Paciente Exemplo',
        tipo: 'Laudo médico pericial',
        observacoes: 'Sem alterações',
        camposExtras: [
          { id: 1, rotulo: 'Seção', tipo: 'secao', valor: null },
          { id: 2, rotulo: 'CRM', tipo: 'Texto curto', valor: 'CRM-SP 12345' },
          { id: 3, rotulo: 'Apto', tipo: 'Sim / não', valor: true },
          { id: 4, rotulo: 'Valor', tipo: 'Número', valor: 150.5 },
        ],
      },
      capturadoEm: '2026-12-15T12:00:00.000Z',
    }
    const resposta = await postVisita(req('/api/v1/visitas', { metodo: 'POST', corpo }))
    expect(resposta.status).toBe(201)
    const criada = (await resposta.json()) as { visita: { dados: { camposExtras: unknown[] } } }
    expect(criada.visita.dados.camposExtras).toHaveLength(4)

    const lista = await getVisitas(req('/api/v1/visitas'))
    expect(await lista.text()).toContain('CRM-SP 12345')

    const invalida = await postVisita(
      req('/api/v1/visitas', {
        metodo: 'POST',
        corpo: {
          ...corpo,
          clientId: '99999999-9999-4999-8999-999999999999',
          dados: {
            ...corpo.dados,
            camposExtras: [{ id: 1, rotulo: 'X', tipo: 'Texto curto', valor: 'ok', forjado: true }],
          },
        },
      }),
    )
    expect(invalida.status).toBe(400)

    const tipoInvalido = await postVisita(
      req('/api/v1/visitas', {
        metodo: 'POST',
        corpo: {
          ...corpo,
          clientId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          dados: {
            ...corpo.dados,
            camposExtras: [{ id: 1, rotulo: 'X', tipo: 'Executável', valor: 'ok' }],
          },
        },
      }),
    )
    expect(tipoInvalido.status).toBe(400)
  })
})
