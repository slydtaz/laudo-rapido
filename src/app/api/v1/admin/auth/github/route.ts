import { randomBytes } from 'node:crypto'

import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

import { cookieSeguroAdmin, githubAdminConfig } from '@/lib/admin/config'
import { montarUrlGithub } from '@/lib/admin/github'
import { ipHashDaRequisicao, lerPendenteAdmin } from '@/lib/admin/sessao'
import { COOKIE_ADMIN_OAUTH_GITHUB, assinarTokenAdmin } from '@/lib/admin/token'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Início do OAuth do GitHub do painel admin.
 * Sem GITHUB_CLIENT_ID/SECRET responde 503 e não inicia fluxo.
 */
export async function GET(req: Request) {
  const cfg = githubAdminConfig()
  if (!cfg) {
    return NextResponse.json(
      { erro: 'Login com GitHub indisponível.' },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    )
  }

  try {
    const state = randomBytes(32).toString('base64url')
    const ipHash = ipHashDaRequisicao(req)
    const pendente = await lerPendenteAdmin()
    const cookie = assinarTokenAdmin(
      { tipo: 'oauth-github', state, ipHash, fatores: pendente?.fatores ?? [] },
      10 * 60,
    )
    if (!cookie) {
      return NextResponse.json(
        { erro: 'Login com GitHub indisponível.' },
        { status: 503, headers: { 'cache-control': 'no-store' } },
      )
    }

    const jar = await cookies()
    jar.set(COOKIE_ADMIN_OAUTH_GITHUB, cookie, {
      httpOnly: true,
      secure: cookieSeguroAdmin(),
      sameSite: 'lax',
      path: '/',
      maxAge: 10 * 60,
    })

    return NextResponse.redirect(montarUrlGithub(cfg, state))
  } catch {
    return NextResponse.json(
      { erro: 'Login com GitHub indisponível.' },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    )
  }
}

export function POST() {
  return NextResponse.json(
    { erro: 'Método não permitido.' },
    { status: 405, headers: { allow: 'GET', 'cache-control': 'no-store' } },
  )
}
