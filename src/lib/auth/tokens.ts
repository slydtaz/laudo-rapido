import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto'

import { and, desc, eq, gt, isNull, lt } from 'drizzle-orm'

import { db, type Banco } from '../db/client'
import { tokensAuth, usuarios } from '../db/schema'

export type TipoToken = 'verificar_email' | 'redefinir_senha'

/** Par emitido: o link opaco e o código curto que aparece no e-mail. */
export type TokenEmitido = { token: string; codigo: string }

/** Validade de cada finalidade, em segundos. */
export const VALIDADE_TOKEN_SEGUNDOS: Record<TipoToken, number> = {
  verificar_email: 24 * 60 * 60,
  redefinir_senha: 30 * 60,
}

/** Intervalo mínimo entre duas emissões para o mesmo usuário e finalidade. */
export const COOLDOWN_TOKEN_SEGUNDOS = 60

/** O código curto vive menos que o link e é invalidado após poucas tentativas. */
export const VALIDADE_CODIGO_SEGUNDOS = 15 * 60
export const MAX_TENTATIVAS_CODIGO = 5

function normalizarEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function gerarToken(): string {
  return randomBytes(32).toString('base64url')
}

/** Código de 6 dígitos, com zeros à esquerda preservados. */
export function gerarCodigo(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0')
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/**
 * Código de 6 dígitos tem só 1 milhão de possibilidades; SHA-256 puro seria
 * reversível a partir de um dump. HMAC com segredo do servidor impede isso.
 */
export function hashCodigo(codigo: string): string {
  const segredo =
    process.env.CODE_SECRET?.trim() || process.env.SESSION_SECRET?.trim()
  if (!segredo && process.env.NODE_ENV === 'production') {
    throw new Error('Configure CODE_SECRET ou SESSION_SECRET para proteger os códigos.')
  }
  return createHmac('sha256', segredo || 'laudo-rapido-code-dev')
    .update(`codigo:${codigo}`)
    .digest('hex')
}

async function invalidarPendentes(
  usuarioId: string,
  tipo: TipoToken,
  cliente: Banco,
): Promise<void> {
  await cliente
    .update(tokensAuth)
    .set({ usadoEm: new Date() })
    .where(
      and(
        eq(tokensAuth.usuarioId, usuarioId),
        eq(tokensAuth.tipo, tipo),
        isNull(tokensAuth.usadoEm),
      ),
    )
}

/** Emite um token opaco e persiste apenas seu hash. Devolve o token bruto. */
export async function criarToken(usuarioId: string, tipo: TipoToken): Promise<string> {
  const token = gerarToken()
  const codigo = gerarCodigo()
  await db.transaction(async (tx) => {
    await invalidarPendentes(usuarioId, tipo, tx)
    await tx.insert(tokensAuth).values({
      id: hashToken(token),
      usuarioId,
      tipo,
      codigoHash: hashCodigo(codigo),
      codigoExpiraEm: new Date(Date.now() + VALIDADE_CODIGO_SEGUNDOS * 1000),
      expiraEm: new Date(Date.now() + VALIDADE_TOKEN_SEGUNDOS[tipo] * 1000),
    })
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

/** Verifica o código de 6 dígitos vinculado ao e-mail, sem consumi-lo. */
export async function codigoAtivo(
  email: string,
  codigo: string,
  tipo: TipoToken,
): Promise<boolean> {
  const [usuario] = await db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(eq(usuarios.email, normalizarEmail(email)))
    .limit(1)
  if (!usuario) return false

  const [linha] = await db
    .select({ id: tokensAuth.id })
    .from(tokensAuth)
    .where(
      and(
        eq(tokensAuth.usuarioId, usuario.id),
        eq(tokensAuth.codigoHash, hashCodigo(codigo)),
        eq(tokensAuth.tipo, tipo),
        isNull(tokensAuth.usadoEm),
        gt(tokensAuth.codigoExpiraEm, new Date()),
        lt(tokensAuth.tentativasCodigo, MAX_TENTATIVAS_CODIGO),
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
): Promise<TokenEmitido | null> {
  const token = gerarToken()
  const codigo = gerarCodigo()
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

    await invalidarPendentes(usuarioId, tipo, tx)
    await tx.insert(tokensAuth).values({
      id: hashToken(token),
      usuarioId,
      tipo,
      codigoHash: hashCodigo(codigo),
      codigoExpiraEm: new Date(Date.now() + VALIDADE_CODIGO_SEGUNDOS * 1000),
      expiraEm: new Date(Date.now() + VALIDADE_TOKEN_SEGUNDOS[tipo] * 1000),
    })
    return { token, codigo }
  })
}

/**
 * Consome o token atomicamente; devolve o usuário uma única vez. O cliente
 * opcional permite que o consumo e a mudança que ele autoriza ocorram na mesma
 * transação - se a mudança falhar, o token continua utilizável.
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

  if (!linha) return null
  await invalidarPendentes(linha.usuarioId, tipo, cliente)
  return linha.usuarioId
}

async function registrarFalhaCodigo(
  email: string,
  tipo: TipoToken,
  cliente: Banco,
): Promise<void> {
  const [usuario] = await cliente
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(eq(usuarios.email, normalizarEmail(email)))
    .limit(1)
  if (!usuario) return

  const [ultimo] = await cliente
    .select({ id: tokensAuth.id, tentativas: tokensAuth.tentativasCodigo })
    .from(tokensAuth)
    .where(
      and(
        eq(tokensAuth.usuarioId, usuario.id),
        eq(tokensAuth.tipo, tipo),
        isNull(tokensAuth.usadoEm),
        gt(tokensAuth.codigoExpiraEm, new Date()),
      ),
    )
    .orderBy(desc(tokensAuth.criadoEm))
    .limit(1)
  if (!ultimo) return

  const tentativas = ultimo.tentativas + 1
  await cliente
    .update(tokensAuth)
    .set({
      tentativasCodigo: tentativas,
      usadoEm: tentativas >= MAX_TENTATIVAS_CODIGO ? new Date() : null,
    })
    .where(eq(tokensAuth.id, ultimo.id))
}

/**
 * Consome o código de 6 dígitos do e-mail informado. O e-mail entra na
 * consulta para que códigos iguais de pessoas diferentes nunca se confundam.
 */
export async function consumirCodigo(
  email: string,
  codigo: string,
  tipo: TipoToken,
  cliente: Banco = db,
): Promise<string | null> {
  const [usuario] = await cliente
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(eq(usuarios.email, normalizarEmail(email)))
    .limit(1)
  if (!usuario) return null

  const [linha] = await cliente
    .update(tokensAuth)
    .set({ usadoEm: new Date() })
    .where(
      and(
        eq(tokensAuth.usuarioId, usuario.id),
        eq(tokensAuth.codigoHash, hashCodigo(codigo)),
        eq(tokensAuth.tipo, tipo),
        isNull(tokensAuth.usadoEm),
        gt(tokensAuth.codigoExpiraEm, new Date()),
        lt(tokensAuth.tentativasCodigo, MAX_TENTATIVAS_CODIGO),
      ),
    )
    .returning({ usuarioId: tokensAuth.usuarioId })

  if (!linha) {
    await registrarFalhaCodigo(email, tipo, cliente)
    return null
  }

  await invalidarPendentes(linha.usuarioId, tipo, cliente)
  return linha.usuarioId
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
