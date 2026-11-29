import { createHash, randomBytes } from 'node:crypto'

import { and, desc, eq, gt, isNull } from 'drizzle-orm'

import { db, type Banco } from '../db/client'
import { tokensAuth, usuarios } from '../db/schema'

export type TipoToken = 'verificar_email' | 'redefinir_senha'

/** Validade de cada finalidade, em segundos. */
export const VALIDADE_TOKEN_SEGUNDOS: Record<TipoToken, number> = {
  verificar_email: 24 * 60 * 60,
  redefinir_senha: 30 * 60,
}

/** Intervalo mínimo entre duas emissões para o mesmo usuário e finalidade. */
export const COOLDOWN_TOKEN_SEGUNDOS = 60

export function gerarToken(): string {
  return randomBytes(32).toString('base64url')
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** Emite um token opaco e persiste apenas seu hash. Devolve o token bruto. */
export async function criarToken(usuarioId: string, tipo: TipoToken): Promise<string> {
  const token = gerarToken()
  await db.insert(tokensAuth).values({
    id: hashToken(token),
    usuarioId,
    tipo,
    expiraEm: new Date(Date.now() + VALIDADE_TOKEN_SEGUNDOS[tipo] * 1000),
  })
  return token
}

/** Verifica a validade sem consumir o token nem alterar seu estado. */
export async function tokenAtivo(token: string, tipo: TipoToken): Promise<boolean> {
  const [linha] = await db
    .select({ id: tokensAuth.id })
    .from(tokensAuth)
    .where(
      and(
        eq(tokensAuth.id, hashToken(token)),
        eq(tokensAuth.tipo, tipo),
        isNull(tokensAuth.usadoEm),
        gt(tokensAuth.expiraEm, new Date()),
      ),
    )
    .limit(1)

  return Boolean(linha)
}

/**
 * Emite um token respeitando o cooldown sob lock da linha do usuário.
 * O lock serializa requisições concorrentes sem bloquear outros usuários.
 */
export async function criarTokenComCooldown(
  usuarioId: string,
  tipo: TipoToken,
): Promise<string | null> {
  const token = gerarToken()
  return db.transaction(async (tx) => {
    const [usuario] = await tx
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(eq(usuarios.id, usuarioId))
      .limit(1)
      .for('update')

    if (!usuario) {
      return null
    }

    const [ultimo] = await tx
      .select({ criadoEm: tokensAuth.criadoEm })
      .from(tokensAuth)
      .where(and(eq(tokensAuth.usuarioId, usuarioId), eq(tokensAuth.tipo, tipo)))
      .orderBy(desc(tokensAuth.criadoEm))
      .limit(1)

    if (ultimo?.criadoEm && Date.now() - ultimo.criadoEm.getTime() < COOLDOWN_TOKEN_SEGUNDOS * 1000) {
      return null
    }

    await tx.insert(tokensAuth).values({
      id: hashToken(token),
      usuarioId,
      tipo,
      expiraEm: new Date(Date.now() + VALIDADE_TOKEN_SEGUNDOS[tipo] * 1000),
    })
    return token
  })
}

/**
 * Consome o token atomicamente; devolve o usuário uma única vez. O cliente
 * opcional permite que o consumo e a mudança que ele autoriza ocorram na mesma
 * transação — se a mudança falhar, o token continua utilizável.
 */
export async function consumirToken(
  token: string,
  tipo: TipoToken,
  cliente: Banco = db,
): Promise<string | null> {
  const [linha] = await cliente
    .update(tokensAuth)
    .set({ usadoEm: new Date() })
    .where(
      and(
        eq(tokensAuth.id, hashToken(token)),
        eq(tokensAuth.tipo, tipo),
        isNull(tokensAuth.usadoEm),
        gt(tokensAuth.expiraEm, new Date()),
      ),
    )
    .returning({ usuarioId: tokensAuth.usuarioId })

  return linha?.usuarioId ?? null
}

/** Respeita o cooldown para evitar reenvios em sequência. */
export async function podeEmitirToken(
  usuarioId: string,
  tipo: TipoToken,
): Promise<boolean> {
  const [ultimo] = await db
    .select()
    .from(tokensAuth)
    .where(and(eq(tokensAuth.usuarioId, usuarioId), eq(tokensAuth.tipo, tipo)))
    .orderBy(desc(tokensAuth.criadoEm))
    .limit(1)

  if (!ultimo) {
    return true
  }
  return Date.now() - (ultimo.criadoEm?.getTime() ?? 0) >= COOLDOWN_TOKEN_SEGUNDOS * 1000
}
