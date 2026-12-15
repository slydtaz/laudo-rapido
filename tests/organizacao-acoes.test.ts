import { randomUUID } from 'node:crypto'

import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { criarSessao, lerSessao } from '../src/lib/auth/session'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import {
  empresas,
  membrosOrganizacao,
  sessoes,
  usuarios,
  visitas,
} from '../src/lib/db/schema'
import {
  excluirOrganizacao,
  OrganizacaoInvalida,
  OrganizacaoSemPermissao,
  sairDaOrganizacao,
} from '../src/lib/organizacao/organizacoes'
import {
  atualizarMembro,
  UltimoProprietario,
} from '../src/lib/organizacao/service'

beforeEach(async () => {
  setBancoAtivo(await criarBancoTeste())
})

afterEach(() => {
  setBancoAtivo(undefined)
})

async function criarOrg(nome: string) {
  const [empresa] = await db.insert(empresas).values({ nome }).returning()
  return empresa
}

async function criarUsuario(
  empresaId: string,
  email: string,
  papel: 'proprietario' | 'admin' | 'colaborador' | 'leitor' = 'colaborador',
) {
  const [usuario] = await db
    .insert(usuarios)
    .values({ empresaId, email, nome: email, papel, statusMembro: 'ativo' })
    .returning()
  await db.insert(membrosOrganizacao).values({
    empresaId,
    usuarioId: usuario.id,
    papel,
    statusMembro: 'ativo',
  })
  return usuario
}

describe('sair e excluir organização (reais)', () => {
  it('sai da organização atual, troca a sessão para outra ativa e bloqueia o último proprietário', async () => {
    const orgA = await criarOrg('Org A')
    const orgB = await criarOrg('Org B')
    const dono = await criarUsuario(orgA.id, 'dono@a.local', 'proprietario')
    await db.insert(membrosOrganizacao).values({
      empresaId: orgB.id,
      usuarioId: dono.id,
      papel: 'proprietario',
      statusMembro: 'ativo',
    })
    const token = await criarSessao(dono.id, orgA.id)
    const req = new Request('http://localhost/', { headers: { cookie: `sessao=${token}` } })

    await expect(sairDaOrganizacao(dono.id, orgA.id)).rejects.toBeInstanceOf(OrganizacaoInvalida)

    const outroDono = await criarUsuario(orgA.id, 'outro@a.local', 'proprietario')
    expect(outroDono.id).toBeTruthy()

    const resultado = await sairDaOrganizacao(dono.id, orgA.id)
    expect(resultado.novaEmpresaId).toBe(orgB.id)
    await expect(lerSessao(req)).resolves.toEqual({ usuarioId: dono.id, empresaId: orgB.id })

    const vinculoA = await db
      .select()
      .from(membrosOrganizacao)
      .where(eq(membrosOrganizacao.usuarioId, dono.id))
    expect(vinculoA.some((item) => item.empresaId === orgA.id)).toBe(false)
  })

  it('exige o nome exato, bloqueia com outros membros e exclui organização + conta quando é a única', async () => {
    const org = await criarOrg('Org Única')
    const dono = await criarUsuario(org.id, 'unico@org.local', 'proprietario')
    await db.insert(visitas).values({
      empresaId: org.id,
      clientId: randomUUID(),
      status: 'sincronizada',
      dados: { cliente: 'Cliente', tipo: 'Visita', observacoes: '' },
      capturadoEm: new Date(),
      criadoPor: dono.id,
    })

    await expect(excluirOrganizacao(dono.id, org.id, 'nome errado')).rejects.toBeInstanceOf(
      OrganizacaoInvalida,
    )

    const convidado = await criarUsuario(org.id, 'membro@org.local', 'colaborador')
    await expect(excluirOrganizacao(dono.id, org.id, org.nome)).rejects.toBeInstanceOf(
      OrganizacaoInvalida,
    )
    expect(convidado.id).toBeTruthy()

    await db.delete(membrosOrganizacao).where(eq(membrosOrganizacao.usuarioId, convidado.id))
    await db.delete(usuarios).where(eq(usuarios.id, convidado.id))

    const admin = await criarUsuario(org.id, 'admin@org.local', 'admin')
    await expect(excluirOrganizacao(admin.id, org.id, org.nome)).rejects.toBeInstanceOf(
      OrganizacaoSemPermissao,
    )
    await db.delete(membrosOrganizacao).where(eq(membrosOrganizacao.usuarioId, admin.id))
    await db.delete(usuarios).where(eq(usuarios.id, admin.id))

    await criarSessao(dono.id, org.id)
    const resultado = await excluirOrganizacao(dono.id, org.id, org.nome)
    expect(resultado.contaEncerrada).toBe(true)

    const restantesEmpresa = await db.select().from(empresas).where(eq(empresas.id, org.id))
    const restantesUsuario = await db.select().from(usuarios).where(eq(usuarios.id, dono.id))
    const restantesVisitas = await db.select().from(visitas).where(eq(visitas.empresaId, org.id))
    const restantesSessoes = await db.select().from(sessoes).where(eq(sessoes.usuarioId, dono.id))
    expect(restantesEmpresa).toHaveLength(0)
    expect(restantesUsuario).toHaveLength(0)
    expect(restantesVisitas).toHaveLength(0)
    expect(restantesSessoes).toHaveLength(0)
  })
})

describe('propriedade e suspensão de membros (reais)', () => {
  it('permite promover a proprietário, protege o último proprietário e encerra sessões ao suspender', async () => {
    const org = await criarOrg('Org Equipe')
    const dono = await criarUsuario(org.id, 'dono@equipe.local', 'proprietario')
    const admin = await criarUsuario(org.id, 'admin@equipe.local', 'admin')

    await expect(
      atualizarMembro(admin.id, org.id, dono.id, { papel: 'proprietario' }),
    ).resolves.toMatchObject({ papel: 'proprietario' })

    await expect(
      atualizarMembro(dono.id, org.id, dono.id, { papel: 'admin' }),
    ).resolves.toMatchObject({ papel: 'admin' })

    await expect(
      atualizarMembro(admin.id, org.id, admin.id, { papel: 'admin' }),
    ).rejects.toBeInstanceOf(UltimoProprietario)

    const membro = await criarUsuario(org.id, 'membro@equipe.local', 'colaborador')
    await criarSessao(membro.id, org.id)
    await atualizarMembro(membro.id, org.id, admin.id, { statusMembro: 'suspenso' })
    const sessoesDoMembro = await db
      .select()
      .from(sessoes)
      .where(eq(sessoes.usuarioId, membro.id))
    expect(sessoesDoMembro).toHaveLength(0)
  })
})
