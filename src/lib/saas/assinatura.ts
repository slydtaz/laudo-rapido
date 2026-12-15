import { eq } from 'drizzle-orm'

import { db, type Banco } from '@/lib/db/client'
import { planosEmpresa, type PlanoEmpresa } from '@/lib/db/schema'

import {
  PLANO_PADRAO,
  PLANO_RECURSOS,
  type EntitlementsPlano,
  type IdPlano,
} from './planos'

export type StatusPlano = 'ativa' | 'trial' | 'inadimplente' | 'cancelada'

export type PlanoEfetivo = {
  id: IdPlano
  status: StatusPlano
  origem: 'manual' | 'gateway' | null
  assentos: number | null
  trialAte: Date | null
  periodoFim: Date | null
  recursos: EntitlementsPlano
}

const PLANOS: readonly IdPlano[] = ['gratuito', 'pro', 'equipe', 'empresas']

function ehPlano(valor: unknown): valor is IdPlano {
  return typeof valor === 'string' && (PLANOS as readonly string[]).includes(valor)
}

function ehStatus(valor: unknown): valor is StatusPlano {
  return (
    valor === 'ativa' ||
    valor === 'trial' ||
    valor === 'inadimplente' ||
    valor === 'cancelada'
  )
}

function planoGratuito(): PlanoEfetivo {
  return {
    id: PLANO_PADRAO,
    status: 'ativa',
    origem: null,
    assentos: null,
    trialAte: null,
    periodoFim: null,
    recursos: PLANO_RECURSOS[PLANO_PADRAO],
  }
}

/**
 * Lê o plano da organização. Uma tabela ausente (rollout em andamento) ou
 * qualquer erro de banco não pode bloquear o app: cai para o Gratuito.
 */
export async function obterRegistroPlano(
  empresaId: string,
  banco: Banco = db,
): Promise<PlanoEmpresa | null> {
  try {
    const [registro] = await banco
      .select()
      .from(planosEmpresa)
      .where(eq(planosEmpresa.empresaId, empresaId))
      .limit(1)
    return registro ?? null
  } catch {
    return null
  }
}

/**
 * Resolve o plano efetivo. Contrato cancelado, inadimplente, período vencido
 * ou trial vencido voltam ao Gratuito. O cliente nunca decide isso.
 */
export function resolverPlano(registro: PlanoEmpresa | null, agora = new Date()): PlanoEfetivo {
  if (!registro) return planoGratuito()

  const plano = ehPlano(registro.planoId) ? registro.planoId : PLANO_PADRAO
  if (plano === PLANO_PADRAO) {
    return {
      ...planoGratuito(),
      status: ehStatus(registro.status) ? registro.status : 'ativa',
      origem: registro.origem === 'gateway' ? 'gateway' : 'manual',
      assentos: registro.assentos ?? null,
    }
  }

  const status = ehStatus(registro.status) ? registro.status : 'ativa'
  const venceuPeriodo = Boolean(registro.periodoFim && registro.periodoFim <= agora)
  const venceuTrial = Boolean(
    status === 'trial' && registro.trialAte && registro.trialAte <= agora,
  )

  if (status === 'cancelada' || status === 'inadimplente' || venceuPeriodo || venceuTrial) {
    return planoGratuito()
  }

  return {
    id: plano,
    status,
    origem: registro.origem === 'gateway' ? 'gateway' : 'manual',
    assentos: registro.assentos ?? null,
    trialAte: registro.trialAte ?? null,
    periodoFim: registro.periodoFim ?? null,
    recursos: PLANO_RECURSOS[plano],
  }
}

export async function obterPlanoEfetivo(
  empresaId: string,
  banco: Banco = db,
): Promise<PlanoEfetivo> {
  return resolverPlano(await obterRegistroPlano(empresaId, banco))
}
