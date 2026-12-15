export type ConfigGithub = {
  clientId: string
  clientSecret: string
  redirectUri: string
}

export type PerfilGithub = {
  id: string
  login: string
  email: string
  emailVerificado: boolean
  nome: string
}

export function configuracaoGithub(origem: string): ConfigGithub | null {
  const clientId = process.env.GITHUB_CLIENT_ID?.trim()
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) return null
  const redirectUri =
    process.env.GITHUB_LOGIN_REDIRECT_URI?.trim() ||
    `${origem.replace(/\/+$/, '')}/api/v1/auth/github/callback`
  return { clientId, clientSecret, redirectUri }
}

export function montarUrlGithub(cfg: ConfigGithub, state: string): string {
  const url = new URL('https://github.com/login/oauth/authorize')
  url.searchParams.set('client_id', cfg.clientId)
  url.searchParams.set('redirect_uri', cfg.redirectUri)
  url.searchParams.set('scope', 'read:user user:email')
  url.searchParams.set('state', state)
  url.searchParams.set('allow_signup', 'false')
  return url.toString()
}

export async function trocarCodigoGithub(
  cfg: ConfigGithub,
  code: string,
): Promise<string> {
  const resposta = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/x-www-form-urlencoded',
      'user-agent': 'LaudoRapido/1.0',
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
      'user-agent': 'LaudoRapido/1.0',
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  })
  if (!resposta.ok) throw new Error('Falha ao consultar a API do GitHub.')
  return (await resposta.json()) as T
}

export async function lerPerfilGithub(token: string): Promise<PerfilGithub | null> {
  try {
    const usuario = await apiGithub<{
      id?: unknown
      login?: unknown
      name?: unknown
    }>('/user', token)
    if (typeof usuario.id !== 'number' || typeof usuario.login !== 'string') return null

    const emails = await apiGithub<
      Array<{ email?: unknown; primary?: unknown; verified?: unknown }>
    >('/user/emails', token)
    const principal = emails.find(
      (item) => item.primary === true && item.verified === true && typeof item.email === 'string',
    )
    if (!principal || typeof principal.email !== 'string') return null

    return {
      id: String(usuario.id),
      login: usuario.login,
      email: principal.email.toLowerCase(),
      emailVerificado: true,
      nome: typeof usuario.name === 'string' && usuario.name.trim() ? usuario.name : usuario.login,
    }
  } catch {
    return null
  }
}
