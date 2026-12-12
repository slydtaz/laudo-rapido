import { createHash, randomBytes } from 'node:crypto'

import { and, eq, gt, inArray } from 'drizzle-orm'

import { db } from '../db/client'
import { sessoes } from '../db/schema'

/** Nome do cookie de sessão. O middleware repete o literal: ele roda no Edge. */
export const COOKIE_SESSAO = 'sessao'

/** Validade da sessão: 7 dias. */
export const DURACAO_SESSAO_SEGUNDOS = 60 * 60 * 24 * 7

/** Identidade autenticada e o tenant (empresa) a que ela pertence. */
export type Sessao = { usuarioId: string; empresaId: string }

/**
 * O token aleatório tem 256 bits de entropia. Apenas seu SHA-256 é persistido;
 * a versão bruta continua existindo somente no cookie HttpOnly do navegador.
 */
export function hashTokenSessao(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function extrairCookie(cabecalho: string | null, nome: string): string | null {
  if (!cabecalho) {
    return null
  }
  for (const parte of cabecalho.split(';')) {
    const separador = parte.indexOf('=')
    if (separador === -1) {
      continue
    }
    if (parte.slice(0, separador).trim() === nome) {
      try {
        return decodeURIComponent(parte.slice(separador + 1).trim())
      } catch {
        // Cookie malformado é tratado como ausente; nunca derruba a rota.
        return null
      }
    }
  }
  return null
}

/**
 * Cria uma sessão com token opaco de 32 bytes (base64url) e devolve o token,
 * que o chamador entrega no cookie `sessao`.
 */
export async function criarSessao(usuarioId: string, empresaId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  const expiraEm = new Date(Date.now() + DURACAO_SESSAO_SEGUNDOS * 1000)

  await db.insert(sessoes).values({ id: hashTokenSessao(token), usuarioId, empresaId, expiraEm })

  return token
}

/** Token opaco do cookie `sessao`, ou `null` quando ausente. */
export function extrairTokenCookie(req: Request): string | null {
  return extrairCookie(req.headers.get('cookie'), COOKIE_SESSAO)
}

/**
 * Lê o cookie `sessao` e devolve a identidade da sessão ainda válida, ou
 * `null` quando o cookie está ausente, é desconhecido ou já expirou.
 */
export async function lerSessao(req: Request): Promise<Sessao | null> {
  const token = extrairTokenCookie(req)
  if (!token) {
    return null
  }

  const tokenHash = hashTokenSessao(token)
  const agora = new Date()

  const [sessao] = await db
    .select({ usuarioId: sessoes.usuarioId, empresaId: sessoes.empresaId })
    .from(sessoes)
    .where(and(eq(sessoes.id, tokenHash), gt(sessoes.expiraEm, agora)))
    .limit(1)

  if (sessao) return sessao

  // Migração transparente: sessões criadas antes desta versão ainda guardam
  // o token bruto. O primeiro acesso válido troca o identificador pelo hash.
  const [legada] = await db
    .select({ usuarioId: sessoes.usuarioId, empresaId: sessoes.empresaId })
    .from(sessoes)
    .where(and(eq(sessoes.id, token), gt(sessoes.expiraEm, agora)))
    .limit(1)

  if (!legada) return null

  const [migrada] = await db
    .update(sessoes)
    .set({ id: tokenHash })
    .where(and(eq(sessoes.id, token), gt(sessoes.expiraEm, agora)))
    .returning({ usuarioId: sessoes.usuarioId, empresaId: sessoes.empresaId })

  if (migrada) return migrada

  // Outra requisição concorrente pode ter migrado a mesma sessão primeiro.
  const [migradaPorOutraRequisicao] = await db
    .select({ usuarioId: sessoes.usuarioId, empresaId: sessoes.empresaId })
    .from(sessoes)
    .where(and(eq(sessoes.id, tokenHash), gt(sessoes.expiraEm, agora)))
    .limit(1)

  return migradaPorOutraRequisicao ?? null
}

/**
 * Encerra a sessão ao remover o token do banco. Idempotente: não há erro
 * quando o cookie está ausente ou o token já é desconhecido/expirado.
 * A expiração do cookie em si é feita pela rota de logout.
 */
export async function encerrarSessao(req: Request): Promise<void> {
  const token = extrairTokenCookie(req)
  if (!token) {
    return
  }
  await db.delete(sessoes).where(inArray(sessoes.id, [token, hashTokenSessao(token)]))
}
