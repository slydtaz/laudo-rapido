import { githubLoginsAdmin } from './config'

export type GithubAdminConfig = {
  clientId: string
  clientSecret: string
  redirectUri: string
}

export type ContaGithub = {
  login: string
  id: number
  email: string | null
  doisFatores: boolean | null
}

/** URL de consentimento. O segredo do cliente nunca entra na URL. */
export function montarUrlGithub(cfg: GithubAdminConfig, state: string): string {
  const url = new URL('https://github.com/login/oauth/authorize')
  url.searchParams.set('client_id', cfg.clientId)
  url.searchParams.set('redirect_uri', cfg.redirectUri)
  url.searchParams.set('scope', 'read:user user:email')
  url.searchParams.set('state', state)
  url.searchParams.set('allow_signup', 'false')
  return url.toString()
}

export function loginGithubPermitido(login: string): boolean {
  const permitidos = githubLoginsAdmin()
  return permitidos.includes(login.trim().toLowerCase())
}

/** Troca o code pelo access token. Não registra código nem token. */
export async function trocarCodigoGithub(
  cfg: GithubAdminConfig,
  code: string,
): Promise<string> {
  const resposta = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/x-www-form-urlencoded',
      'user-agent': 'LaudoRapidoAdmin/1.0',
    },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      code,
      redirect_uri: cfg.redirectUri,
    }).toString(),
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  })

  if (!resposta.ok) throw new Error('Falha ao trocar o código do GitHub.')
  const dados = (await resposta.json().catch(() => null)) as {
    access_token?: unknown
    error?: unknown
  } | null
  if (!dados || typeof dados.access_token !== 'string' || !dados.access_token) {
    throw new Error('O GitHub não devolveu um access token.')
  }
  return dados.access_token
}

async function apiGithub<T>(caminho: string, token: string): Promise<T> {
  const resposta = await fetch(`https://api.github.com${caminho}`, {
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'x-github-api-version': '2022-11-28',
      'user-agent': 'LaudoRapidoAdmin/1.0',
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  })
  if (!resposta.ok) throw new Error('Falha ao consultar a API do GitHub.')
  return (await resposta.json()) as T
}

/** Lê o usuário e, quando disponível, o e-mail primário verificado. */
export async function lerContaGithub(token: string): Promise<ContaGithub> {
  const usuario = await apiGithub<{
    login?: unknown
    id?: unknown
    two_factor_authentication?: unknown
  }>('/user', token)
  if (typeof usuario.login !== 'string' || typeof usuario.id !== 'number') {
    throw new Error('Perfil do GitHub inválido.')
  }

  let email: string | null = null
  try {
    const emails = await apiGithub<Array<{ email?: unknown; primary?: unknown; verified?: unknown }>>(
      '/user/emails',
      token,
    )
    const principal = emails.find(
      (item) => item.primary === true && item.verified === true && typeof item.email === 'string',
    )
    if (principal && typeof principal.email === 'string') email = principal.email
  } catch {
    // Sem `user:email`: o login allowlist continua sendo o fator.
  }

  return {
    login: usuario.login,
    id: usuario.id,
    email,
    doisFatores:
      typeof usuario.two_factor_authentication === 'boolean'
        ? usuario.two_factor_authentication
        : null,
  }
}
