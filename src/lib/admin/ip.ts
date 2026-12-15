import { createHmac } from 'node:crypto'
import { isIP } from 'node:net'

import { baseUrlAdmin } from './config'

function baseLocal(): boolean {
  try {
    const host = new URL(baseUrlAdmin()).hostname
    return host === 'localhost' || host === '127.0.0.1' || host === '::1'
  } catch {
    return false
  }
}

function primeiroIp(valor: string | null): string | null {
  if (!valor) return null
  for (const parte of valor.split(',')) {
    const candidato = parte.trim()
    if (isIP(candidato)) return candidato
  }
  return null
}

/**
 * IP do cliente. Só confia em headers de proxy quando a plataforma/proxy está
 * configurado; fora disso, local usa `local` e produção falha para
 * `desconhecido` em vez de aceitar um header forjável.
 */
export function ipAdmin(req: Request): string {
  const confiar =
    process.env.ADMIN_CONFIAR_PROXY === '1' || Boolean(process.env.VERCEL_ENV?.trim())
  if (confiar) {
    for (const header of [
      'x-vercel-forwarded-for',
      'x-forwarded-for',
      'x-real-ip',
    ]) {
      const ip = primeiroIp(req.headers.get(header))
      if (ip) return ip
    }
  }
  return baseLocal() ? 'local' : 'desconhecido'
}

/** HMAC do IP: o valor bruto não vai para cookies, logs ou relatórios. */
export function hashIpAdmin(ip: string): string {
  const segredo = process.env.ADMIN_SESSION_SECRET?.trim()
  if (!segredo) throw new Error('ADMIN_SESSION_SECRET ausente.')
  return createHmac('sha256', segredo).update(`admin-ip:${ip}`).digest('hex')
}

/** IPv4 esconde o último octeto; IPv6 mantém só o prefixo curto. */
export function mascararIp(ip: string): string {
  const valor = ip.trim()
  if (!valor || valor === 'local') return 'local'
  if (valor === 'desconhecido') return 'desconhecido'

  const versao = isIP(valor)
  if (versao === 4) {
    const partes = valor.split('.')
    return `${partes[0]}.${partes[1]}.${partes[2]}.x`
  }

  if (versao === 6) {
    const minusculo = valor.toLowerCase()
    if (minusculo.startsWith('::ffff:')) {
      const v4 = minusculo.slice(7)
      if (isIP(v4) === 4) return mascararIp(v4)
    }
    const grupos = valor.split(':').filter(Boolean)
    return `${grupos.slice(0, 3).join(':')}::…`
  }

  return 'desconhecido'
}
