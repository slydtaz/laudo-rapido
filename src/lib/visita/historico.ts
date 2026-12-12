import { and, desc, eq } from 'drizzle-orm'

import { db, type Banco } from '../db/client'
import { usuarios, visitas, visitasHistorico, type Visita } from '../db/schema'
import type { DadosVisitaEditavel } from './service'

export class VersaoNaoEncontrada extends Error {
  constructor() {
    super('Versão do laudo não encontrada.')
    this.name = 'VersaoNaoEncontrada'
  }
}

export class HistoricoBloqueado extends Error {
  constructor() {
    super('Laudos entregues são somente leitura.')
    this.name = 'HistoricoBloqueado'
  }
}

export type VersaoHistorico = {
  id: string
  autorId: string | null
  autorNome: string | null
  dados: DadosVisitaEditavel
  status: Visita['status']
  pastaId: string | null
  criadoEm: string
}

export async function registrarVersao(
  visita: Visita,
  autorId?: string | null,
  banco: Banco = db,
): Promise<void> {
  await banco.insert(visitasHistorico).values({
    empresaId: visita.empresaId,
    visitaId: visita.id,
    autorId: autorId ?? visita.criadoPor,
    dados: visita.dados as DadosVisitaEditavel,
    status: visita.status,
    pastaId: visita.pastaId,
  })
}

export async function listarHistorico(
  visitaId: string,
  empresaId: string,
): Promise<VersaoHistorico[]> {
  const linhas = await db
    .select({
      id: visitasHistorico.id,
      autorId: visitasHistorico.autorId,
      autorNome: usuarios.nome,
      autorEmail: usuarios.email,
      dados: visitasHistorico.dados,
      status: visitasHistorico.status,
      pastaId: visitasHistorico.pastaId,
      criadoEm: visitasHistorico.criadoEm,
    })
    .from(visitasHistorico)
    .leftJoin(usuarios, eq(usuarios.id, visitasHistorico.autorId))
    .where(
      and(
        eq(visitasHistorico.visitaId, visitaId),
        eq(visitasHistorico.empresaId, empresaId),
      ),
    )
    .orderBy(desc(visitasHistorico.criadoEm), desc(visitasHistorico.id))

  return linhas.map((linha) => ({
    id: linha.id,
    autorId: linha.autorId,
    autorNome: linha.autorNome ?? linha.autorEmail ?? null,
    dados: linha.dados,
    status: linha.status,
    pastaId: linha.pastaId,
    criadoEm: (linha.criadoEm ?? new Date()).toISOString(),
  }))
}

export async function reverterParaVersao(
  visitaId: string,
  versaoId: string,
  empresaId: string,
  autorId: string,
): Promise<Visita> {
  const [versao] = await db
    .select()
    .from(visitasHistorico)
    .where(
      and(
        eq(visitasHistorico.id, versaoId),
        eq(visitasHistorico.visitaId, visitaId),
        eq(visitasHistorico.empresaId, empresaId),
      ),
    )
    .limit(1)
  if (!versao) throw new VersaoNaoEncontrada()

  const [visita] = await db
    .select()
    .from(visitas)
    .where(and(eq(visitas.id, visitaId), eq(visitas.empresaId, empresaId)))
    .limit(1)
  if (!visita) throw new VersaoNaoEncontrada()
  if (visita.status === 'entregue') throw new HistoricoBloqueado()

  const [atualizada] = await db
    .update(visitas)
    .set({
      dados: versao.dados,
      pastaId: versao.pastaId,
      atualizadoEm: new Date(),
    })
    .where(and(eq(visitas.id, visitaId), eq(visitas.empresaId, empresaId)))
    .returning()
  await registrarVersao(atualizada, autorId)
  return atualizada
}
