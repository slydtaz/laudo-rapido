import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

import { baseUrlAdmin, emailsAdmin, googleAdminConfig } from '@/lib/admin/config'
import { ipAdmin } from '@/lib/admin/ip'
import { adicionarFatorAdmin, ipHashDaRequisicao } from '@/lib/admin/sessao'
import { ipBloqueadoAdmin, registrarEventoAdmin } from '@/lib/admin/store'
import {
  COOKIE_ADMIN_OAUTH_GOOGLE,
  lerTokenAdmin,
  type FatorAdmin,
} from '@/lib/admin/token'
import { trocarCodigo, validarIdToken } from '@/lib/auth/google'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function destino(caminho: string, erro?: boolean) {
  const url = new URL(caminho, baseUrlAdmin())
  if (erro) url.searchParams.set('erro', 'google')
  return NextResponse.redirect(url)
}

export async function GET(req: Request) {
  const cfg = googleAdminConfig()
  if (!cfg) {
    return NextResponse.json(
      { erro: 'Login com Google indisponível.' },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    )
  }

  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const jar = await cookies()
  const estado = lerTokenAdmin<{
    tipo: 'oauth-google'
    state: string
    verifier: string
    ipHash: string
    fatores?: FatorAdmin[]
    exp: number
  }>(jar.get(COOKIE_ADMIN_OAUTH_GOOGLE)?.value)

  jar.delete(COOKIE_ADMIN_OAUTH_GOOGLE)

  if (!code || !state || !estado || estado.tipo !== 'oauth-google') {
    return destino('/admin/login', true)
  }
  if (estado.state !== state || estado.ipHash !== ipHashDaRequisicao(req)) {
    return destino('/admin/login', true)
  }
  if (await ipBloqueadoAdmin(ipAdmin(req))) {
    await registrarEventoAdmin({
      tipo: 'login-bloqueado',
      severidade: 'alto',
      ip: ipAdmin(req),
      detalhe: 'callback google de IP bloqueado',
    })
    return destino('/admin/login', true)
  }

  try {
    const { idToken } = await trocarCodigo(code, estado.verifier, cfg)
    const perfil = await validarIdToken(idToken, cfg)
    if (!perfil || !perfil.emailVerificado) {
      return destino('/admin/login', true)
    }
    if (!emailsAdmin().includes(perfil.email.toLowerCase())) {
      await registrarEventoAdmin({
        tipo: 'login-negado',
        severidade: 'alto',
        ip: ipAdmin(req),
        detalhe: 'google: conta fora da allowlist',
      })
      return destino('/admin/login', true)
    }

    await registrarEventoAdmin({
      tipo: 'login-admin',
      severidade: 'info',
      ip: ipAdmin(req),
      detalhe: 'fator google confirmado',
    })
    const resultado = await adicionarFatorAdmin(
      'google',
      req,
      { googleEmail: perfil.email.toLowerCase() },
      Array.isArray(estado.fatores) ? estado.fatores : [],
    )
    return destino(resultado.completo ? '/admin' : '/admin/login?google=ok')
  } catch {
    return destino('/admin/login', true)
  }
}
