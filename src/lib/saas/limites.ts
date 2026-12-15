import { and, count, eq, gte, lt } from 'drizzle-orm'

import { db, type Banco } from '@/lib/db/client'
import { visitas } from '@/lib/db/schema'

import { obterPlanoEfetivo } from './assinatura'
import type { IdPlano } from './planos'

/** O Brasil não usa horário de verão desde 2019; o dia comercial fecha em UTC-3. */
const OFFSET_BRASIL_MS = 3 * 60 * 60 * 1000
const UM_DIA_MS = 24 * 60 * 60 * 1000

export function inicioDiaBrasil(agora = new Date()): Date {
  const local = new Date(agora.getTime() - OFFSET_BRASIL_MS)
  return new Date(
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) +
      OFFSET_BRASIL_MS,
  )
}

export function fimDiaBrasil(agora = new Date()): Date {
  return new Date(inicioDiaBrasil(agora).getTime() + UM_DIA_MS)
}

export class LimiteLaudosPlano extends Error {
  readonly codigo = 'LIMITE_LAUDOS_DIA'

  constructor(
    readonly limite: number,
    readonly plano: IdPlano,
    readonly usados: number,
  ) {
    super(
      `O plano Gratuito permite criar até ${limite} laudos por dia. Você já criou ${usados} hoje; tente novamente amanhã.`,
    )
    this.name = 'LimiteLaudosPlano'
  }
}

export async function contarLaudosCriadosNoDia(
  empresaId: string,
  banco: Banco = db,
  agora = new Date(),
): Promise<number> {
  const [linha] = await banco
    .select({ total: count() })
    .from(visitas)
    .where(
      and(
        eq(visitas.empresaId, empresaId),
        gte(visitas.criadoEm, inicioDiaBrasil(agora)),
        lt(visitas.criadoEm, fimDiaBrasil(agora)),
      ),
    )
  return Number(linha?.total ?? 0)
}

/**
 * Confere a cota diária antes de criar `quantidade` laudos novos. Duplicatas
 * idempotentes (mesmo clientId) não devem chamar esta função.
 */
export async function exigirLimiteLaudos(
  empresaId: string,
  quantidade = 1,
  banco: Banco = db,
  agora = new Date(),
): Promise<{ limite: number | null; usados: number }> {
  if (quantidade <= 0) return { limite: null, usados: 0 }
  const plano = await obterPlanoEfetivo(empresaId, banco)
  const limite = plano.recursos.limiteLaudosDia
  if (limite === null) return { limite: null, usados: 0 }

  const usados = await contarLaudosCriadosNoDia(empresaId, banco, agora)
  if (usados + quantidade > limite) {
    throw new LimiteLaudosPlano(limite, plano.id, usados)
  }
  return { limite, usados }
}

export function respostaLimiteLaudos(erro: LimiteLaudosPlano): Response {
  return Response.json(
    {
      ok: false,
      erro: erro.message,
      codigo: erro.codigo,
      limite: erro.limite,
      usados: erro.usados,
      plano: erro.plano,
    },
    { status: 429, headers: { 'Cache-Control': 'no-store' } },
  )
}
