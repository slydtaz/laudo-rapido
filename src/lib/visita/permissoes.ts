import { and, asc, eq } from 'drizzle-orm'

import { db } from '../db/client'
import {
  membrosOrganizacao,
  usuarios,
  visitaPermissoes,
  visitas,
} from '../db/schema'
import { registrarEvento } from '../organizacao/eventos'
import { papelDoUsuario } from '../organizacao/service'

export const NIVEIS_PERMISSAO = ['leitura', 'edicao'] as const
export type NivelPermissao = (typeof NIVEIS_PERMISSAO)[number]

export class PermissaoInvalida extends Error {
  constructor(message = 'Permissão inválida.') {
    super(message)
    this.name = 'PermissaoInvalida'
  }
}

export class SemPermissaoVisita extends Error {
  constructor() {
    super('Somente o autor, um gestor ou alguém com edição pode compartilhar este laudo.')
    this.name = 'SemPermissaoVisita'
  }
}

export class UsuarioNaoMembro extends Error {
  constructor() {
    super('A pessoa precisa ser membro ativo da mesma organização.')
    this.name = 'UsuarioNaoMembro'
  }
}

export type PermissaoDto = {
  usuarioId: string
  nome: string
  email: string
  nivel: NivelPermissao
  criadoEm: string | null
}

function nivelValido(valor: string): NivelPermissao {
  return valor === 'edicao' ? 'edicao' : 'leitura'
}

async function exigirGestorDaVisita(
  visitaId: string,
  empresaId: string,
  atorId: string,
): Promise<{ id: string; criadoPor: string | null }> {
  const [visita] = await db
    .select({ id: visitas.id, criadoPor: visitas.criadoPor })
    .from(visitas)
    .where(and(eq(visitas.id, visitaId), eq(visitas.empresaId, empresaId)))
    .limit(1)
  if (!visita) throw new PermissaoInvalida('Laudo não encontrado.')

  const papel = await papelDoUsuario(atorId, empresaId)
  if (!papel) throw new SemPermissaoVisita()
  if (
    papel === 'proprietario' ||
    papel === 'admin' ||
    (visita.criadoPor === atorId && papel !== 'leitor')
  ) {
    return visita
  }
  throw new SemPermissaoVisita()
}

export async function listarPermissoes(
  visitaId: string,
  empresaId: string,
  atorId: string,
): Promise<PermissaoDto[]> {
  await exigirGestorDaVisita(visitaId, empresaId, atorId)

  const linhas = await db
    .select({
      usuarioId: visitaPermissoes.usuarioId,
      nome: usuarios.nome,
      email: usuarios.email,
      nivel: visitaPermissoes.nivel,
      criadoEm: visitaPermissoes.criadoEm,
    })
    .from(visitaPermissoes)
    .innerJoin(usuarios, eq(usuarios.id, visitaPermissoes.usuarioId))
    .where(
      and(
        eq(visitaPermissoes.visitaId, visitaId),
        eq(visitaPermissoes.empresaId, empresaId),
      ),
    )
    .orderBy(asc(usuarios.nome), asc(usuarios.email))

  return linhas.map((linha) => ({
    usuarioId: linha.usuarioId,
    nome: linha.nome?.trim() || linha.email,
    email: linha.email,
    nivel: nivelValido(linha.nivel),
    criadoEm: linha.criadoEm?.toISOString() ?? null,
  }))
}

export async function concederPermissao(
  visitaId: string,
  empresaId: string,
  atorId: string,
  usuarioId: string,
  nivel: NivelPermissao,
): Promise<PermissaoDto> {
  await exigirGestorDaVisita(visitaId, empresaId, atorId)

  if (!(NIVEIS_PERMISSAO as readonly string[]).includes(nivel)) {
    throw new PermissaoInvalida('Use leitura ou edição.')
  }

  const [membro] = await db
    .select({ id: membrosOrganizacao.id })
    .from(membrosOrganizacao)
    .where(
      and(
        eq(membrosOrganizacao.empresaId, empresaId),
        eq(membrosOrganizacao.usuarioId, usuarioId),
        eq(membrosOrganizacao.statusMembro, 'ativo'),
      ),
    )
    .limit(1)
  if (!membro) throw new UsuarioNaoMembro()

  const [pessoa] = await db
    .select({ nome: usuarios.nome, email: usuarios.email })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId))
    .limit(1)
  if (!pessoa) throw new UsuarioNaoMembro()

  const [existente] = await db
    .select({ nivel: visitaPermissoes.nivel })
    .from(visitaPermissoes)
    .where(
      and(
        eq(visitaPermissoes.visitaId, visitaId),
        eq(visitaPermissoes.usuarioId, usuarioId),
      ),
    )
    .limit(1)

  if (existente) {
    await db
      .update(visitaPermissoes)
      .set({ nivel, criadoPor: atorId })
      .where(
        and(
          eq(visitaPermissoes.visitaId, visitaId),
          eq(visitaPermissoes.usuarioId, usuarioId),
        ),
      )
  } else {
    await db.insert(visitaPermissoes).values({
      empresaId,
      visitaId,
      usuarioId,
      nivel,
      criadoPor: atorId,
    })
  }

  await registrarEvento({
    empresaId,
    tipo: existente ? 'permissao.atualizada' : 'permissao.concedida',
    atorId,
    entidadeId: visitaId,
    titulo: `Acesso de ${pessoa.nome?.trim() || pessoa.email} atualizado`,
    detalhe: `Nível: ${nivel}`,
  })

  return {
    usuarioId,
    nome: pessoa.nome?.trim() || pessoa.email,
    email: pessoa.email,
    nivel,
    criadoEm: new Date().toISOString(),
  }
}

export async function removerPermissao(
  visitaId: string,
  empresaId: string,
  atorId: string,
  usuarioId: string,
): Promise<void> {
  await exigirGestorDaVisita(visitaId, empresaId, atorId)

  const [removida] = await db
    .delete(visitaPermissoes)
    .where(
      and(
        eq(visitaPermissoes.visitaId, visitaId),
        eq(visitaPermissoes.empresaId, empresaId),
        eq(visitaPermissoes.usuarioId, usuarioId),
      ),
    )
    .returning({ usuarioId: visitaPermissoes.usuarioId })

  if (!removida) throw new PermissaoInvalida('Permissão não encontrada.')

  await registrarEvento({
    empresaId,
    tipo: 'permissao.revogada',
    atorId,
    entidadeId: visitaId,
    titulo: 'Acesso a laudo revogado',
    detalhe: `Usuário: ${usuarioId}`,
  })
}
