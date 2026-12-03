import { and, asc, eq } from 'drizzle-orm'

import { db } from '../db/client'
import { comentarios, usuarios, visitas } from '../db/schema'

export class ComentarioInvalido extends Error {
  constructor() {
    super('O comentário deve ter entre 1 e 2000 caracteres.')
    this.name = 'ComentarioInvalido'
  }
}

export class VisitaDoComentarioNaoEncontrada extends Error {
  constructor() {
    super('Laudo não encontrado para esta empresa.')
    this.name = 'VisitaDoComentarioNaoEncontrada'
  }
}

export type ComentarioDto = {
  id: string
  corpo: string
  autorNome: string
  autorEmail: string
  criadoEm: string
}

async function exigirVisita(visitaId: string, empresaId: string): Promise<void> {
  const [visita] = await db
    .select({ id: visitas.id })
    .from(visitas)
    .where(and(eq(visitas.id, visitaId), eq(visitas.empresaId, empresaId)))
    .limit(1)
  if (!visita) throw new VisitaDoComentarioNaoEncontrada()
}

export async function listarComentarios(
  visitaId: string,
  empresaId: string,
): Promise<ComentarioDto[]> {
  await exigirVisita(visitaId, empresaId)
  const linhas = await db
    .select({
      id: comentarios.id,
      corpo: comentarios.corpo,
      criadoEm: comentarios.criadoEm,
      autorNome: usuarios.nome,
      autorEmail: usuarios.email,
    })
    .from(comentarios)
    .innerJoin(usuarios, eq(usuarios.id, comentarios.autorId))
    .where(and(eq(comentarios.visitaId, visitaId), eq(comentarios.empresaId, empresaId)))
    .orderBy(asc(comentarios.criadoEm))

  return linhas.map((linha) => ({
    id: linha.id,
    corpo: linha.corpo,
    autorNome: linha.autorNome?.trim() || linha.autorEmail,
    autorEmail: linha.autorEmail,
    criadoEm: linha.criadoEm?.toISOString() ?? new Date(0).toISOString(),
  }))
}

export async function criarComentario(
  visitaId: string,
  empresaId: string,
  autorId: string,
  corpo: string,
): Promise<ComentarioDto> {
  const texto = corpo.trim()
  if (texto.length < 1 || texto.length > 2000) throw new ComentarioInvalido()
  await exigirVisita(visitaId, empresaId)

  const [criado] = await db
    .insert(comentarios)
    .values({ empresaId, visitaId, autorId, corpo: texto })
    .returning()
  const [autor] = await db
    .select({ nome: usuarios.nome, email: usuarios.email })
    .from(usuarios)
    .where(eq(usuarios.id, autorId))
    .limit(1)

  return {
    id: criado.id,
    corpo: criado.corpo,
    autorNome: autor?.nome?.trim() || autor?.email || 'Pessoa',
    autorEmail: autor?.email ?? '',
    criadoEm: criado.criadoEm?.toISOString() ?? new Date().toISOString(),
  }
}
