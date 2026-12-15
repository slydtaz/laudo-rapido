import { and, asc, eq } from 'drizzle-orm'

import { db } from '../db/client'
import { empresas, membrosOrganizacao, sessoes, usuarios } from '../db/schema'
import { processarAvatar } from '../imagem/avatar'

export const PAPEIS = ['proprietario', 'admin', 'colaborador', 'leitor'] as const
export type PapelMembro = (typeof PAPEIS)[number]

export const PRIORIDADES = ['alta', 'media', 'baixa'] as const
export type PrioridadeMembro = (typeof PRIORIDADES)[number]

export const STATUS_MEMBRO = ['ativo', 'suspenso', 'convidado'] as const
export type StatusMembro = (typeof STATUS_MEMBRO)[number]

export class MembroNaoEncontrado extends Error {
  constructor() {
    super('Membro não encontrado nesta organização.')
    this.name = 'MembroNaoEncontrado'
  }
}

export class SemPermissaoOrganizacao extends Error {
  constructor() {
    super('Somente proprietários e administradores podem gerenciar membros.')
    this.name = 'SemPermissaoOrganizacao'
  }
}

export class UltimoProprietario extends Error {
  constructor() {
    super('A organização precisa de pelo menos um proprietário ativo.')
    this.name = 'UltimoProprietario'
  }
}

export class AcaoExclusivaProprietario extends Error {
  constructor() {
    super('Somente um proprietário pode alterar outro proprietário ou promover alguém a proprietário.')
    this.name = 'AcaoExclusivaProprietario'
  }
}

export type MembroDto = {
  id: string
  nome: string
  email: string
  papel: PapelMembro
  prioridade: PrioridadeMembro
  statusMembro: StatusMembro
  criadoEm: string | null
}

function papelValido(valor: string): PapelMembro {
  return (PAPEIS as readonly string[]).includes(valor) ? (valor as PapelMembro) : 'leitor'
}

function prioridadeValida(valor: string): PrioridadeMembro {
  return (PRIORIDADES as readonly string[]).includes(valor)
    ? (valor as PrioridadeMembro)
    : 'media'
}

function statusValido(valor: string): StatusMembro {
  return (STATUS_MEMBRO as readonly string[]).includes(valor)
    ? (valor as StatusMembro)
    : 'ativo'
}

function membroDto(linha: {
  id: string
  nome: string | null
  email: string
  papel: string
  prioridade: string
  statusMembro: string
  criadoEm: Date | null
}): MembroDto {
  return {
    id: linha.id,
    nome: linha.nome?.trim() || linha.email,
    email: linha.email,
    papel: papelValido(linha.papel),
    prioridade: prioridadeValida(linha.prioridade),
    statusMembro: statusValido(linha.statusMembro),
    criadoEm: linha.criadoEm?.toISOString() ?? null,
  }
}

export async function listarMembros(empresaId: string): Promise<MembroDto[]> {
  const vinculos = await db
    .select({
      id: usuarios.id,
      nome: usuarios.nome,
      email: usuarios.email,
      papel: membrosOrganizacao.papel,
      prioridade: membrosOrganizacao.prioridade,
      statusMembro: membrosOrganizacao.statusMembro,
      criadoEm: membrosOrganizacao.criadoEm,
    })
    .from(membrosOrganizacao)
    .innerJoin(usuarios, eq(usuarios.id, membrosOrganizacao.usuarioId))
    .where(eq(membrosOrganizacao.empresaId, empresaId))
    .orderBy(asc(membrosOrganizacao.criadoEm), asc(usuarios.email))

  if (vinculos.length > 0) return vinculos.map(membroDto)

  // Compatibilidade com bases ainda não migradas.
  const linhas = await db
    .select({
      id: usuarios.id,
      nome: usuarios.nome,
      email: usuarios.email,
      papel: usuarios.papel,
      prioridade: usuarios.prioridade,
      statusMembro: usuarios.statusMembro,
      criadoEm: usuarios.criadoEm,
    })
    .from(usuarios)
    .where(eq(usuarios.empresaId, empresaId))
    .orderBy(asc(usuarios.criadoEm), asc(usuarios.email))
  return linhas.map(membroDto)
}

export async function papelDoUsuario(
  usuarioId: string,
  empresaId: string,
): Promise<PapelMembro | null> {
  const [vinculo] = await db
    .select({ papel: membrosOrganizacao.papel, statusMembro: membrosOrganizacao.statusMembro })
    .from(membrosOrganizacao)
    .where(
      and(
        eq(membrosOrganizacao.usuarioId, usuarioId),
        eq(membrosOrganizacao.empresaId, empresaId),
      ),
    )
    .limit(1)

  if (vinculo) {
    return vinculo.statusMembro === 'ativo' ? papelValido(vinculo.papel) : null
  }

  // Compatibilidade com testes/instalações sem a tabela preenchida.
  const [linha] = await db
    .select({ papel: usuarios.papel, statusMembro: usuarios.statusMembro })
    .from(usuarios)
    .where(and(eq(usuarios.id, usuarioId), eq(usuarios.empresaId, empresaId)))
    .limit(1)
  if (!linha || linha.statusMembro !== 'ativo') return null
  return papelValido(linha.papel)
}

export async function exigirGestor(usuarioId: string, empresaId: string): Promise<PapelMembro> {
  const papel = await papelDoUsuario(usuarioId, empresaId)
  if (papel !== 'proprietario' && papel !== 'admin') throw new SemPermissaoOrganizacao()
  return papel
}

/** Normaliza e salva a logo da organização; exige proprietário ou administrador. */
export async function atualizarLogo(
  empresaId: string,
  usuarioId: string,
  dataUrl: string,
): Promise<string> {
  await exigirGestor(usuarioId, empresaId)
  const logoUrl = await processarAvatar(dataUrl)
  const [atualizada] = await db
    .update(empresas)
    .set({ logoUrl })
    .where(eq(empresas.id, empresaId))
    .returning({ logoUrl: empresas.logoUrl })
  return atualizada?.logoUrl ?? logoUrl
}

export async function removerLogo(empresaId: string, usuarioId: string): Promise<void> {
  await exigirGestor(usuarioId, empresaId)
  await db.update(empresas).set({ logoUrl: null }).where(eq(empresas.id, empresaId))
}

export async function atualizarMembro(
  id: string,
  empresaId: string,
  atorId: string,
  input: { papel?: PapelMembro; prioridade?: PrioridadeMembro; statusMembro?: StatusMembro },
): Promise<MembroDto> {
  const atorPapel = await exigirGestor(atorId, empresaId)

  const [vinculo] = await db
    .select({
      id: usuarios.id,
      nome: usuarios.nome,
      email: usuarios.email,
      empresaPrincipal: usuarios.empresaId,
      papel: membrosOrganizacao.papel,
      prioridade: membrosOrganizacao.prioridade,
      statusMembro: membrosOrganizacao.statusMembro,
      criadoEm: membrosOrganizacao.criadoEm,
    })
    .from(membrosOrganizacao)
    .innerJoin(usuarios, eq(usuarios.id, membrosOrganizacao.usuarioId))
    .where(
      and(
        eq(membrosOrganizacao.empresaId, empresaId),
        eq(membrosOrganizacao.usuarioId, id),
      ),
    )
    .limit(1)

  const [legado] = vinculo
    ? [undefined]
    : await db
        .select({
          id: usuarios.id,
          nome: usuarios.nome,
          email: usuarios.email,
          empresaPrincipal: usuarios.empresaId,
          papel: usuarios.papel,
          prioridade: usuarios.prioridade,
          statusMembro: usuarios.statusMembro,
          criadoEm: usuarios.criadoEm,
        })
        .from(usuarios)
        .where(and(eq(usuarios.id, id), eq(usuarios.empresaId, empresaId)))
        .limit(1)

  const atual = vinculo ?? legado
  if (!atual) throw new MembroNaoEncontrado()

  const papelAtual = papelValido(atual.papel)
  const novoPapel = input.papel ?? papelAtual
  const novaPrioridade = input.prioridade ?? prioridadeValida(atual.prioridade)
  const novoStatus = input.statusMembro ?? statusValido(atual.statusMembro)

  if (
    atorPapel === 'admin' &&
    (papelAtual === 'proprietario' || novoPapel === 'proprietario')
  ) {
    throw new AcaoExclusivaProprietario()
  }

  const perdePropriedade =
    papelAtual === 'proprietario' &&
    (novoPapel !== 'proprietario' || novoStatus !== 'ativo')
  if (perdePropriedade) {
    let proprietarios = await db
      .select({ id: membrosOrganizacao.usuarioId })
      .from(membrosOrganizacao)
      .where(
        and(
          eq(membrosOrganizacao.empresaId, empresaId),
          eq(membrosOrganizacao.papel, 'proprietario'),
          eq(membrosOrganizacao.statusMembro, 'ativo'),
        ),
      )
    if (proprietarios.length === 0) {
      proprietarios = await db
        .select({ id: usuarios.id })
        .from(usuarios)
        .where(
          and(
            eq(usuarios.empresaId, empresaId),
            eq(usuarios.papel, 'proprietario'),
            eq(usuarios.statusMembro, 'ativo'),
          ),
        )
    }
    if (proprietarios.length <= 1) throw new UltimoProprietario()
  }

  if (vinculo) {
    await db
      .update(membrosOrganizacao)
      .set({
        papel: novoPapel,
        prioridade: novaPrioridade,
        statusMembro: novoStatus,
      })
      .where(
        and(
          eq(membrosOrganizacao.empresaId, empresaId),
          eq(membrosOrganizacao.usuarioId, id),
        ),
      )

    if (vinculo.empresaPrincipal === empresaId) {
      await db
        .update(usuarios)
        .set({
          papel: novoPapel,
          prioridade: novaPrioridade,
          statusMembro: novoStatus,
        })
        .where(eq(usuarios.id, id))
    }

    if (novoStatus === 'suspenso') {
      await db
        .delete(sessoes)
        .where(and(eq(sessoes.usuarioId, id), eq(sessoes.empresaId, empresaId)))
    }

    return membroDto({
      ...atual,
      papel: novoPapel,
      prioridade: novaPrioridade,
      statusMembro: novoStatus,
    })
  }

  const [atualizado] = await db
    .update(usuarios)
    .set({
      papel: novoPapel,
      prioridade: novaPrioridade,
      statusMembro: novoStatus,
    })
    .where(and(eq(usuarios.id, id), eq(usuarios.empresaId, empresaId)))
    .returning()
  if (novoStatus === 'suspenso') {
    await db
      .delete(sessoes)
      .where(and(eq(sessoes.usuarioId, id), eq(sessoes.empresaId, empresaId)))
  }
  return membroDto(atualizado)
}
