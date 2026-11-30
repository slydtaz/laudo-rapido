import { COOKIE_SESSAO, DURACAO_SESSAO_SEGUNDOS } from './session'

/**
 * `Response.redirect()` devolve headers imutáveis; este helper permite anexar
 * cookies ao redirecionamento sem violar essa restrição.
 */
export function redirecionar(
  destino: URL | string,
  status: 307 | 303,
  cookies: string[] = [],
): Response {
  const headers = new Headers({ Location: String(destino) })
  for (const cookie of cookies) {
    headers.append('Set-Cookie', cookie)
  }
  return new Response(null, { status, headers })
}

/** Cookie de curta duração usado apenas durante o fluxo OAuth. */
export const COOKIE_OAUTH = 'oauth'
export const COOKIE_DESAFIO_2FA = 'desafio_2fa'
export const DURACAO_COOKIE_OAUTH_SEGUNDOS = 600
export const DURACAO_COOKIE_2FA_SEGUNDOS = 300

/** Desafio TOTP: curto, HttpOnly e sem acesso ao token por JavaScript. */
export const COOKIE_DESAFIO_2FA = 'desafio_2fa'
export const DURACAO_COOKIE_DESAFIO_2FA_SEGUNDOS = 300

type FluxoOAuth = { state: string; verifier: string }

function atributos(maxAge: number, sameSite: 'Lax' | 'Strict' = 'Lax'): string[] {
  const partes = ['HttpOnly', `SameSite=${sameSite}`, 'Path=/', `Max-Age=${maxAge}`]
  if (process.env.NODE_ENV === 'production') {
    partes.push('Secure')
  }
  return partes
}

export function definirCookieSessao(token: string): string {
  return [`${COOKIE_SESSAO}=${token}`, ...atributos(DURACAO_SESSAO_SEGUNDOS)].join('; ')
}

export function cookieSessaoExpirado(): string {
  return [`${COOKIE_SESSAO}=`, ...atributos(0)].join('; ')
}

export function definirCookieDesafio2fa(token: string): string {
  return [`${COOKIE_DESAFIO_2FA}=${token}`, ...atributos(DURACAO_COOKIE_DESAFIO_2FA_SEGUNDOS, 'Strict')].join('; ')
}

export function cookieDesafio2faExpirado(): string {
  return [`${COOKIE_DESAFIO_2FA}=`, ...atributos(0, 'Strict')].join('; ')
}

/** Desafio temporário OAuth→2FA, sem token exposto na URL ou no JavaScript. */
export function definirCookieDesafio2FA(token: string): string {
  return [`${COOKIE_DESAFIO_2FA}=${token}`, ...atributos(DURACAO_COOKIE_2FA_SEGUNDOS)].join('; ')
}

export function cookieDesafio2FAExpirado(): string {
  return [`${COOKIE_DESAFIO_2FA}=`, ...atributos(0)].join('; ')
}

export function lerCookieDesafio2FA(req: Request): string | null {
  return lerCookie(req, COOKIE_DESAFIO_2FA)
}

export function definirCookieOAuth(valor: FluxoOAuth): string {
  const codificado = Buffer.from(JSON.stringify(valor), 'utf8').toString('base64url')
  return [`${COOKIE_OAUTH}=${codificado}`, ...atributos(DURACAO_COOKIE_OAUTH_SEGUNDOS)].join(
    '; ',
  )
}

export function cookieOAuthExpirado(): string {
  return [`${COOKIE_OAUTH}=`, ...atributos(0)].join('; ')
}

function lerCookie(req: Request, nome: string): string | null {
  const cabecalho = req.headers.get('cookie')
  if (!cabecalho) {
    return null
  }
  for (const parte of cabecalho.split(';')) {
    const separador = parte.indexOf('=')
    if (separador === -1) {
      continue
    }
    if (parte.slice(0, separador).trim() === nome) {
      return parte.slice(separador + 1).trim()
    }
  }
  return null
}

export function lerCookieDesafio2fa(req: Request): string | null {
  const bruto = lerCookie(req, COOKIE_DESAFIO_2FA)
  return bruto && /^[A-Za-z0-9_-]{43}$/.test(bruto) ? bruto : null
}

/** Lê state e verifier do cookie, devolvendo null se ausente ou corrompido. */
export function lerCookieOAuth(req: Request): FluxoOAuth | null {
  const bruto = lerCookie(req, COOKIE_OAUTH)
  if (!bruto) {
    return null
  }
  try {
    const dados: unknown = JSON.parse(Buffer.from(bruto, 'base64url').toString('utf8'))
    if (
      typeof dados === 'object' &&
      dados !== null &&
      typeof (dados as FluxoOAuth).state === 'string' &&
      typeof (dados as FluxoOAuth).verifier === 'string'
    ) {
      return dados as FluxoOAuth
    }
  } catch {
    // Cookie corrompido conta como ausente.
  }
  return null
}
