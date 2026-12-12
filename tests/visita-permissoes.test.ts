import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import {
  empresas,
  membrosOrganizacao,
  usuarios,
  visitas,
} from '../src/lib/db/schema'
import {
  concederPermissao,
  listarPermissoes,
  removerPermissao,
  SemPermissaoVisita,
  UsuarioNaoMembro,
} from '../src/lib/visita/permissoes'
import {
  listarVisitasComAcesso,
  visitaComAcesso,
} from '../src/lib/visita/acesso'
import { criarVisita } from '../src/lib/visita/service'

let empresaId = ''
let outraEmpresaId = ''
let proprietarioId = ''
let autorId = ''
let leitorId = ''
let editorId = ''
let externoId = ''
let autorLeitorId = ''
let visitaId = ''
let visitaLeitorId = ''

async function criarUsuario(
  empresa: string,
  email: string,
  papel: 'proprietario' | 'colaborador' | 'leitor',
  comVinculo = true,
) {
  const [usuario] = await db
    .insert(usuarios)
    .values({
      empresaId: empresa,
      email,
      nome: email,
      papel,
      statusMembro: 'ativo',
    })
    .returning()
  if (comVinculo) {
    await db.insert(membrosOrganizacao).values({
      empresaId: empresa,
      usuarioId: usuario.id,
      papel,
      statusMembro: 'ativo',
    })
  }
  return usuario.id
}

beforeEach(async () => {
  setBancoAtivo(await criarBancoTeste())
  const [empresa] = await db.insert(empresas).values({ nome: 'Org Laudos' }).returning()
  const [outra] = await db.insert(empresas).values({ nome: 'Org Externa' }).returning()
  empresaId = empresa.id
  outraEmpresaId = outra.id

  proprietarioId = await criarUsuario(empresaId, 'dono@laudos.local', 'proprietario')
  autorId = await criarUsuario(empresaId, 'autor@laudos.local', 'colaborador')
  leitorId = await criarUsuario(empresaId, 'leitor@laudos.local', 'colaborador')
  editorId = await criarUsuario(empresaId, 'editor@laudos.local', 'colaborador')
  externoId = await criarUsuario(outraEmpresaId, 'externo@laudos.local', 'colaborador')
  autorLeitorId = await criarUsuario(empresaId, 'autor-leitor@laudos.local', 'leitor')

  const visita = await criarVisita(
    {
      clientId: '11111111-1111-4111-8111-111111111111',
      dados: { cliente: 'Padaria', tipo: 'HVAC', observacoes: 'Filtro' },
      capturadoEm: new Date('2026-12-01T10:00:00Z'),
    },
    empresaId,
    autorId,
  )
  visitaId = visita.id

  const visitaLeitor = await criarVisita(
    {
      clientId: '22222222-2222-4222-8222-222222222222',
      dados: { cliente: 'Mercado', tipo: 'Elétrica', observacoes: 'Quadro' },
      capturadoEm: new Date('2026-12-02T10:00:00Z'),
    },
    empresaId,
    autorLeitorId,
    db,
    { permitirLeitor: true },
  )
  visitaLeitorId = visitaLeitor.id
})

afterEach(() => setBancoAtivo(undefined))

describe('permissões por laudo', () => {
  it('autor edita e membro sem concessão não lê', async () => {
    expect(await visitaComAcesso(visitaId, empresaId, autorId, 'editar')).toBeTruthy()
    expect(await visitaComAcesso(visitaId, empresaId, leitorId, 'ler')).toBeNull()
    expect(await visitaComAcesso(visitaId, empresaId, leitorId, 'editar')).toBeNull()
    expect(await visitaComAcesso(visitaId, empresaId, externoId, 'ler')).toBeNull()
  })

  it('gestor lê e edita qualquer laudo da organização', async () => {
    expect(await visitaComAcesso(visitaId, empresaId, proprietarioId, 'editar')).toBeTruthy()
    expect(await visitaComAcesso(visitaId, empresaId, proprietarioId, 'ler')).toBeTruthy()
  })

  it('concede leitura e edição com níveis distintos', async () => {
    await concederPermissao(visitaId, empresaId, autorId, leitorId, 'leitura')
    await concederPermissao(visitaId, empresaId, autorId, editorId, 'edicao')

    expect(await visitaComAcesso(visitaId, empresaId, leitorId, 'ler')).toBeTruthy()
    expect(await visitaComAcesso(visitaId, empresaId, leitorId, 'editar')).toBeNull()
    expect(await visitaComAcesso(visitaId, empresaId, editorId, 'ler')).toBeTruthy()
    expect(await visitaComAcesso(visitaId, empresaId, editorId, 'editar')).toBeTruthy()

    const permissoes = await listarPermissoes(visitaId, empresaId, autorId)
    expect(permissoes.map((item) => item.usuarioId).sort()).toEqual(
      [leitorId, editorId].sort(),
    )
  })

  it('lista laudos conforme autoria e concessões', async () => {
    const doAutor = await listarVisitasComAcesso(empresaId, autorId)
    expect(doAutor.map((item) => item.id)).toContain(visitaId)

    const doLeitorAntes = await listarVisitasComAcesso(empresaId, leitorId)
    expect(doLeitorAntes).toHaveLength(0)

    await concederPermissao(visitaId, empresaId, autorId, leitorId, 'leitura')
    const doLeitorDepois = await listarVisitasComAcesso(empresaId, leitorId)
    expect(doLeitorDepois.map((item) => item.id)).toContain(visitaId)

    const doGestor = await listarVisitasComAcesso(empresaId, proprietarioId)
    expect(doGestor.map((item) => item.id)).toContain(visitaId)
  })

  it('não deixa quem só lê compartilhar o laudo', async () => {
    await concederPermissao(visitaId, empresaId, autorId, leitorId, 'leitura')
    await expect(
      concederPermissao(visitaId, empresaId, leitorId, editorId, 'leitura'),
    ).rejects.toBeInstanceOf(SemPermissaoVisita)
  })

  it('exige vínculo ativo na mesma organização', async () => {
    await expect(
      concederPermissao(visitaId, empresaId, autorId, externoId, 'leitura'),
    ).rejects.toBeInstanceOf(UsuarioNaoMembro)
  })

  it('revoga a concessão e remove o acesso', async () => {
    await concederPermissao(visitaId, empresaId, autorId, leitorId, 'leitura')
    expect(await visitaComAcesso(visitaId, empresaId, leitorId, 'ler')).toBeTruthy()

    await removerPermissao(visitaId, empresaId, autorId, leitorId)
    expect(await visitaComAcesso(visitaId, empresaId, leitorId, 'ler')).toBeNull()
  })

  it('laudo de equipe entregue é legível, mas não editável', async () => {
    await db
      .update(visitas)
      .set({ escopo: 'equipe', status: 'entregue' })
      .where(eq(visitas.id, visitaId))

    expect(await visitaComAcesso(visitaId, empresaId, leitorId, 'ler')).toBeTruthy()
    expect(await visitaComAcesso(visitaId, empresaId, leitorId, 'editar')).toBeNull()
  })

  it('papel leitor lê o próprio laudo, mas não edita nem compartilha', async () => {
    expect(await visitaComAcesso(visitaLeitorId, empresaId, autorLeitorId, 'ler')).toBeTruthy()
    expect(await visitaComAcesso(visitaLeitorId, empresaId, autorLeitorId, 'editar')).toBeNull()
    await expect(
      concederPermissao(visitaLeitorId, empresaId, autorLeitorId, editorId, 'leitura'),
    ).rejects.toBeInstanceOf(SemPermissaoVisita)

    const lista = await listarVisitasComAcesso(empresaId, autorLeitorId)
    expect(lista.map((item) => item.id)).toContain(visitaLeitorId)
  })
})
