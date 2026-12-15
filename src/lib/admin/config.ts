import type { FatorAdmin } from './token'

export function baseUrlAdmin(): string {
  return (process.env.ADMIN_BASE_URL?.trim() || 'http://localhost:3100').replace(/\/+$/, '')
}

function listaEnv(nome: string): string[] {
  return (process.env[nome] || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function emailsAdmin(): string[] {
  return listaEnv('ADMIN_EMAILS').map((email) => email.toLowerCase())
}

/** Emails extras que apenas veem o card da home (ex.: conta preview local). */
export function emailsCardAdmin(): string[] {
  return [
    ...emailsAdmin(),
    ...listaEnv('ADMIN_CARD_EMAILS').map((email) => email.toLowerCase()),
  ]
}

export function githubLoginsAdmin(): string[] {
  return listaEnv('ADMIN_GITHUB_LOGINS').map((login) => login.toLowerCase())
}

/** Fatores exigidos. Padrão: os três do pedido. */
export function fatoresAdmin(): FatorAdmin[] {
  const validos: FatorAdmin[] = ['google', 'github', 'senha']
  const pedidos = listaEnv('ADMIN_FATORES')
    .map((item) => item.toLowerCase())
    .filter((item): item is FatorAdmin => (validos as string[]).includes(item))
  return pedidos.length ? pedidos : ['google', 'github', 'senha']
}

export function segredoAdmin(): string | null {
  return process.env.ADMIN_SESSION_SECRET?.trim() || null
}

export function googleAdminConfig(): {
  clientId: string
  clientSecret: string
  redirectUri: string
} | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) return null
  return {
    clientId,
    clientSecret,
    redirectUri: `${baseUrlAdmin()}/api/v1/admin/auth/google/callback`,
  }
}

export function githubAdminConfig(): {
  clientId: string
  clientSecret: string
  redirectUri: string
} | null {
  const clientId = process.env.GITHUB_CLIENT_ID?.trim()
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) return null
  return {
    clientId,
    clientSecret,
    redirectUri:
      process.env.GITHUB_ADMIN_REDIRECT_URI?.trim() ||
      `${baseUrlAdmin()}/api/v1/admin/auth/github/callback`,
  }
}

export function cookieSeguroAdmin(): boolean {
  try {
    const url = new URL(baseUrlAdmin())
    const local = ['localhost', '127.0.0.1', '::1'].includes(url.hostname)
    // Local continua em HTTP; em produção o cookie é Secure mesmo se a env
    // estiver errada, o que faz o login falhar fechado em vez de vazar.
    if (local) return false
    return url.protocol === 'https:' || process.env.NODE_ENV === 'production'
  } catch {
    return true
  }
}
