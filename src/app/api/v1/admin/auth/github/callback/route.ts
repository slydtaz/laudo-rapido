import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

import { baseUrlAdmin, githubAdminConfig } from '@/lib/admin/config'
import {
  lerContaGithub,
  loginGithubPermitido,
  trocarCodigoGithub,
} from '@/lib/admin/github'
import { ipAdmin } from '@/lib/admin/ip'
import { adicionarFatorAdmin, ipHashDaRequisicao } from '@/lib/admin/sessao'
import { ipBloqueadoAdmin, registrarEventoAdmin } from '@/lib/admin/store'
import {
  COOKIE_ADMIN_OAUTH_GITHUB,
  lerTokenAdmin,
  type FatorAdmin,
} from '@/lib/admin/token'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function destino(caminho: string, erro?: boolean) {
  const url = new URL(caminho, baseUrlAdmin())
  if (erro) url.searchParams.set('erro', 'github')
  return NextResponse.redirect(url)
}

async function apagarCookieEstado() {
  const jar = await cookies()
  jar.delete(COOKIE_ADMIN_OAUTH_GITHUB)
}

export async function GET(req: Request) {
  const cfg = githubAdminConfig()
  if (!cfg) {
    return NextResponse.json(
      { erro: 'Login com GitHub indisponível.' },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    )
  }

  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const jar = await cookies()
  const estado = lerTokenAdmin<{
    tipo: 'oauth-github'
    state: string
    ipHash: string
    fatores?: FatorAdmin[]
    exp: number
  }>(jar.get(COOKIE_ADMIN_OAUTH_GITHUB)?.value)

  await apagarCookieEstado()

  if (!code || !state || !estado || estado.tipo !== 'oauth-github') {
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
      detalhe: 'callback github de IP bloqueado',
    })
    return destino('/admin/login', true)
  }

  try {
    const token = await trocarCodigoGithub(cfg, code)
    const conta = await lerContaGithub(token)
    if (conta.doisFatores === false) {
      await registrarEventoAdmin({
        tipo: 'login-negado',
        severidade: 'alto',
        ip: ipAdmin(req),
        detalhe: 'github: conta sem 2FA',
      })
      return destino('/admin/login', true)
    }
    if (!loginGithubPermitido(conta.login)) {
      await registrarEventoAdmin({
        tipo: 'login-negado',
        severidade: 'alto',
        ip: ipAdmin(req),
        detalhe: 'github: login fora da allowlist',
      })
      return destino('/admin/login', true)
    }

    await registrarEventoAdmin({
      tipo: 'login-admin',
      severidade: 'info',
      ip: ipAdmin(req),
      detalhe: 'fator github confirmado',
    })
    const resultado = await adicionarFatorAdmin(
      'github',
      req,
      { githubLogin: conta.login },
      Array.isArray(estado.fatores) ? estado.fatores : [],
    )
    return destino(resultado.completo ? '/admin' : '/admin/login?github=ok')
  } catch {
    return destino('/admin/login', true)
  }
}

export async function POST() {
  return NextResponse.json(
    { erro: 'Método não permitido.' },
    { status: 405, headers: { allow: 'GET', 'cache-control': 'no-store' } },
  )
}
