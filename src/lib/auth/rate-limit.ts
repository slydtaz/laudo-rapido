import { createHmac } from 'node:crypto'

import { sql } from 'drizzle-orm'

import { db } from '@/lib/db/client'
import { tentativasLogin } from '@/lib/db/schema'

/** 10 tentativas em 15 minutos: a tentativa que atinge o limite já é bloqueada. */
export const JANELA_TENTATIVAS_MINUTOS = 15
export const LIMITE_TENTATIVAS = 10
export const MENSAGEM_BLOQUEIO = 'Muitas tentativas. Tente novamente em instantes.'

type FinalidadeConta =
  | 'login'
  | 'senha-esqueci'
  | 'reenviar-verificacao'
  | 'verificar-codigo'
  | 'redefinicao-codigo'
  | 'convite-codigo'
  | 'registro'

/** Prefere o segredo dedicado; usa a credencial obrigatória do banco como fallback. */
function segredoRateLimit(): string {
  const segredo = process.env.SESSION_SECRET?.trim() || process.env.DATABASE_URL?.trim()
  if (!segredo) {
    throw new Error('Configure SESSION_SECRET ou DATABASE_URL para proteger o rate limit.')
  }
  return segredo
}

function derivarChave(escopo: string, valor: string): string {
  return createHmac('sha256', segredoRateLimit())
    .update(`laudo-rapido:rate-limit:v1:${escopo}:${valor}`)
    .digest('hex')
}

/** Primeiro valor de x-forwarded-for é o cliente original; o resto é proxy. */
export function ipDaRequisicao(req: Request): string | null {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null
}

/** Chave HMAC por IP + e-mail, sem gravar os valores originais no banco. */
export function chaveTentativa(ip: string | null, email: string): string {
  const origem = ip?.trim() || 'desconhecido'
  return derivarChave('ip-email', `${origem}:${email.trim().toLowerCase()}`)
}

/** Chave HMAC por conta e finalidade, efetiva mesmo quando o IP muda. */
export function chaveTentativaConta(email: string, finalidade: FinalidadeConta): string {
  return derivarChave(`conta:${finalidade}`, email.trim().toLowerCase())
}

/**
 * Conta tentativas atomicamente. Remove chaves legadas em texto puro e
 * registros com mais de 24 horas, limitando a retenção da tabela.
 */
export async function registrarTentativa(
  chave: string,
): Promise<{ bloqueado: boolean }> {
  await db.delete(tentativasLogin).where(
    sql`${tentativasLogin.criadoEm} < now() - interval '24 hours'
      OR ${tentativasLogin.chave} !~ '^[0-9a-f]{64}$'`,
  )

  const expirada = sql`${tentativasLogin.criadoEm} < now() - (${JANELA_TENTATIVAS_MINUTOS} * interval '1 minute')`

  const [linha] = await db
    .insert(tentativasLogin)
    .values({ chave, tentativas: 1 })
    .onConflictDoUpdate({
      target: tentativasLogin.chave,
      set: {
        tentativas: sql`CASE WHEN ${expirada} THEN 1 ELSE ${tentativasLogin.tentativas} + 1 END`,
        criadoEm: sql`CASE WHEN ${expirada} THEN now() ELSE ${tentativasLogin.criadoEm} END`,
      },
    })
    .returning({ tentativas: tentativasLogin.tentativas })

  return { bloqueado: (linha?.tentativas ?? LIMITE_TENTATIVAS) >= LIMITE_TENTATIVAS }
}
