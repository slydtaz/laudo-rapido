import { randomBytes } from 'node:crypto'

import { and, eq } from 'drizzle-orm'

import { db, type Banco } from '../db/client'
import { modelosVisita, visitas, type Visita } from '../db/schema'
import { registrarEvento } from '../organizacao/eventos'
import { enfileirarAlertaLaudo } from './alertas'
import { registrarVersao } from './historico'
import type { CriarVisita } from './dto'

export { criarVisitaSchema } from './dto'
export type { CriarVisita }

export class ModeloNaoEncontrado extends Error {
  constructor() {
    super('Modelo de visita não encontrado para esta empresa.')
    this.name = 'ModeloNaoEncontrado'
  }
}

export class VisitaNaoEncontrada extends Error {
  constructor() {
    super('Laudo não encontrado para esta empresa.')
    this.name = 'VisitaNaoEncontrada'
  }
}

export class VisitaConcluida extends Error {
  constructor() {
    super('Laudos entregues são somente leitura.')
    this.name = 'VisitaConcluida'
  }
}

export type DadosVisitaEditavel = {
  cliente: string
  tipo: string
  observacoes: string
}

/**
 * A presença de um UUID não comprova posse. A associação só é válida quando
 * o modelo pertence ao mesmo tenant que será usado para gravar a visita.
 * O cliente Drizzle pode ser a conexão global ou a transação do sync.
 */
export async function validarModeloDaEmpresa(
  modeloId: string | null | undefined,
  empresaId: string,
  banco: Banco = db,
): Promise<void> {
  if (!modeloId) return

  const [modelo] = await banco
    .select({ id: modelosVisita.id })
    .from(modelosVisita)
    .where(and(eq(modelosVisita.id, modeloId), eq(modelosVisita.empresaId, empresaId)))
    .limit(1)

  if (!modelo) throw new ModeloNaoEncontrado()
}

/**
 * Grava uma visita no tenant informado. O token opaco de 24 bytes (base64url)
 * é a credencial do link público de compartilhamento (`/o/:token`).
 */
export async function criarVisita(
  input: CriarVisita,
  empresaId: string,
  autorId?: string | null,
): Promise<Visita> {
  await validarModeloDaEmpresa(input.modeloId, empresaId)

  const [visita] = await db
    .insert(visitas)
    .values({
      empresaId,
      clientId: input.clientId,
      modeloId: input.modeloId ?? null,
      status: 'sincronizada',
      dados: input.dados,
      token: randomBytes(24).toString('base64url'),
      criadoPor: autorId ?? null,
      capturadoEm: input.capturadoEm,
    })
    .returning()

  await registrarVersao(visita, autorId)
  await registrarEvento({
    empresaId,
    tipo: 'laudo.criado',
    atorId: autorId ?? null,
    entidadeId: visita.id,
    titulo: `Laudo de ${typeof visita.dados.cliente === 'string' ? visita.dados.cliente : 'cliente'}`,
    detalhe: `${typeof visita.dados.tipo === 'string' ? visita.dados.tipo : 'Visita técnica'} · ${visita.status}`,
  })
  await enfileirarAlertaLaudo(visita, 'criado')
  return visita
}

/** Lista somente as visitas do tenant da sessão (RF-08). */
export async function listarVisitas(empresaId: string): Promise<Visita[]> {
  return db.select().from(visitas).where(eq(visitas.empresaId, empresaId))
}

/** Rascunhos e sincronizados podem ser editados; entregues são somente leitura. */
export async function atualizarVisita(
  id: string,
  empresaId: string,
  dados: DadosVisitaEditavel,
  autorId?: string | null,
): Promise<Visita> {
  const [visita] = await db
    .select()
    .from(visitas)
    .where(and(eq(visitas.id, id), eq(visitas.empresaId, empresaId)))
    .limit(1)
  if (!visita) throw new VisitaNaoEncontrada()
  if (visita.status === 'entregue') throw new VisitaConcluida()

  const [atualizada] = await db
    .update(visitas)
    .set({ dados, atualizadoEm: new Date() })
    .where(and(eq(visitas.id, id), eq(visitas.empresaId, empresaId)))
    .returning()
  await registrarVersao(atualizada, autorId)
  await registrarEvento({
    empresaId,
    tipo: 'laudo.atualizado',
    atorId: autorId ?? null,
    entidadeId: atualizada.id,
    titulo: `Laudo de ${typeof atualizada.dados.cliente === 'string' ? atualizada.dados.cliente : 'cliente'} atualizado`,
    detalhe: `${typeof atualizada.dados.tipo === 'string' ? atualizada.dados.tipo : 'Visita técnica'} · ${atualizada.status}`,
  })
  await enfileirarAlertaLaudo(atualizada, 'atualizado')
  return atualizada
}
