import { randomBytes } from 'node:crypto'

import { and, eq } from 'drizzle-orm'

import { db, type Banco } from '../db/client'
import { modelosVisita, visitas, type Visita } from '../db/schema'
import type { CriarVisita } from './dto'

export { criarVisitaSchema } from './dto'
export type { CriarVisita }

export class ModeloNaoEncontrado extends Error {
  constructor() {
    super('Modelo de visita não encontrado para esta empresa.')
    this.name = 'ModeloNaoEncontrado'
  }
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
export async function criarVisita(input: CriarVisita, empresaId: string): Promise<Visita> {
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
      capturadoEm: input.capturadoEm,
    })
    .returning()

  return visita
}

/** Lista somente as visitas do tenant da sessão (RF-08). */
export async function listarVisitas(empresaId: string): Promise<Visita[]> {
  return db.select().from(visitas).where(eq(visitas.empresaId, empresaId))
}
