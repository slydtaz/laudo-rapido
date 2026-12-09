import { desc, eq } from 'drizzle-orm'

import { db, type Banco } from '../db/client'
import { eventosOrganizacao } from '../db/schema'

export type EventoDto = {
  id: string
  tipo: string
  titulo: string
  detalhe: string | null
  atorId: string | null
  entidadeId: string | null
  criadoEm: string
}

export type NovoEvento = {
  empresaId: string
  tipo: string
  titulo: string
  detalhe?: string | null
  atorId?: string | null
  entidadeId?: string | null
  metadata?: Record<string, unknown> | null
}

/**
 * Registra um evento append-only. O chamador pode passar a transação para que
 * o evento e a mudança de domínio sejam confirmados juntos.
 */
export async function registrarEvento(
  input: NovoEvento,
  banco: Banco = db,
): Promise<void> {
  await banco.insert(eventosOrganizacao).values({
    empresaId: input.empresaId,
    tipo: input.tipo,
    titulo: input.titulo,
    detalhe: input.detalhe ?? null,
    atorId: input.atorId ?? null,
    entidadeId: input.entidadeId ?? null,
    metadata: input.metadata ?? null,
  })
}

export async function listarEventos(
  empresaId: string,
  limite = 100,
): Promise<EventoDto[]> {
  const linhas = await db
    .select()
    .from(eventosOrganizacao)
    .where(eq(eventosOrganizacao.empresaId, empresaId))
    .orderBy(desc(eventosOrganizacao.criadoEm))
    .limit(Math.min(Math.max(limite, 1), 200))

  return linhas.map((linha) => ({
    id: linha.id,
    tipo: linha.tipo,
    titulo: linha.titulo,
    detalhe: linha.detalhe,
    atorId: linha.atorId,
    entidadeId: linha.entidadeId,
    criadoEm: (linha.criadoEm ?? new Date()).toISOString(),
  }))
}
