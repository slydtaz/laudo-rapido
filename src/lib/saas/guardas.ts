import type { Banco } from '@/lib/db/client'

import { obterPlanoEfetivo, type PlanoEfetivo } from './assinatura'
import type { IdPlano, RecursoPlano } from './planos'

const MENSAGENS_RECURSO: Partial<Record<RecursoPlano, string>> = {
  modelosPersonalizados:
    'Os modelos personalizados estão disponíveis apenas nos planos pagos. No plano Gratuito você pode usar os modelos prontos.',
}

/** Erro de regra de plano: o recurso existe, mas o plano atual não inclui. */
export class RecursoPlanoLimitado extends Error {
  readonly codigo = 'RECURSO_PAGO'

  constructor(
    readonly recurso: RecursoPlano,
    readonly plano: IdPlano,
    mensagem?: string,
  ) {
    super(
      mensagem ??
        MENSAGENS_RECURSO[recurso] ??
        'Este recurso está disponível apenas nos planos pagos.',
    )
    this.name = 'RecursoPlanoLimitado'
  }
}

/** Resolve o plano no servidor e falha fechado se o recurso não estiver incluído. */
export async function exigirRecursoPlano(
  empresaId: string,
  recurso: RecursoPlano,
  banco?: Banco,
): Promise<PlanoEfetivo> {
  const plano = await obterPlanoEfetivo(empresaId, banco)
  if (!plano.recursos[recurso]) {
    throw new RecursoPlanoLimitado(recurso, plano.id)
  }
  return plano
}

export function respostaRecursoPlanoLimitado(erro: RecursoPlanoLimitado): Response {
  return Response.json(
    {
      erro: erro.message,
      codigo: erro.codigo,
      recurso: erro.recurso,
      plano: erro.plano,
    },
    { status: 403, headers: { 'Cache-Control': 'no-store' } },
  )
}

/** Retorna uma resposta 403 pronta quando o plano não inclui o recurso. */
export async function bloqueioRecursoPlano(
  empresaId: string,
  recurso: RecursoPlano,
): Promise<Response | null> {
  try {
    await exigirRecursoPlano(empresaId, recurso)
    return null
  } catch (erro) {
    if (erro instanceof RecursoPlanoLimitado) return respostaRecursoPlanoLimitado(erro)
    throw erro
  }
}
