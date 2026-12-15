import { createHmac, timingSafeEqual } from 'node:crypto'

export type FatorAdmin = 'google' | 'github' | 'senha' | 'local'

export type PendenteAdmin = {
  tipo: 'pendente'
  fatores: FatorAdmin[]
  ipHash: string
  exp: number
  githubLogin?: string
  googleEmail?: string
}

export type SessaoAdmin = {
  tipo: 'sessao'
  fatores: FatorAdmin[]
  ipHash: string
  exp: number
  jti?: string
  githubLogin?: string
  googleEmail?: string
}

export const COOKIE_ADMIN_PENDENTE = 'admin_pendente'
export const COOKIE_ADMIN_SESSAO = 'sessao_admin'
export const COOKIE_ADMIN_OAUTH_GITHUB = 'admin_oauth_github'
export const COOKIE_ADMIN_OAUTH_GOOGLE = 'admin_oauth_google'

function segredoToken(): string | null {
  return process.env.ADMIN_SESSION_SECRET?.trim() || null
}

/** Assina um payload curto com HMAC-SHA256. Sem segredo, falha fechado. */
export function assinarTokenAdmin(
  payload: Record<string, unknown>,
  segundos: number,
): string | null {
  const segredo = segredoToken()
  if (!segredo) return null
  const corpo = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + Math.max(1, segundos),
  }
  const b64 = Buffer.from(JSON.stringify(corpo), 'utf8').toString('base64url')
  const assinatura = createHmac('sha256', segredo).update(b64).digest('base64url')
  return `${b64}.${assinatura}`
}

/** Verifica assinatura, formato e expiração. Nunca lança. */
export function lerTokenAdmin<T extends { exp: number }>(token: string | undefined | null): T | null {
  const segredo = segredoToken()
  if (!segredo || !token) return null
  const partes = token.split('.')
  if (partes.length !== 2) return null
  const [b64, assinatura] = partes
  if (!b64 || !assinatura) return null

  const esperada = createHmac('sha256', segredo).update(b64).digest()
  const recebida = Buffer.from(assinatura, 'base64url')
  if (recebida.length !== esperada.length || !timingSafeEqual(recebida, esperada)) return null

  try {
    const dados = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8')) as unknown
    if (typeof dados !== 'object' || dados === null || Array.isArray(dados)) return null
    const payload = dados as T
    if (typeof payload.exp !== 'number' || payload.exp <= Math.floor(Date.now() / 1000)) return null
    return payload
  } catch {
    return null
  }
}
