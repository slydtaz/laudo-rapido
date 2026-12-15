import { randomBytes } from 'node:crypto'

import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

import { cookieSeguroAdmin, googleAdminConfig } from '@/lib/admin/config'
import { ipHashDaRequisicao, lerPendenteAdmin } from '@/lib/admin/sessao'
import { COOKIE_ADMIN_OAUTH_GOOGLE, assinarTokenAdmin } from '@/lib/admin/token'
import { criarFluxoOAuth } from '@/lib/auth/google'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const cfg = googleAdminConfig()
  if (!cfg) {
    return NextResponse.json(
      { erro: 'Login com Google indisponível.' },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    )
  }

  try {
    const { state, verifier, url } = criarFluxoOAuth(cfg)
    const ipHash = ipHashDaRequisicao(req)
    const pendente = await lerPendenteAdmin()
    const cookie = assinarTokenAdmin(
      {
        tipo: 'oauth-google',
        state,
        verifier,
        ipHash,
        fatores: pendente?.fatores ?? [],
      },
      10 * 60,
    )
    if (!cookie) {
      return NextResponse.json(
        { erro: 'Login com Google indisponível.' },
        { status: 503, headers: { 'cache-control': 'no-store' } },
      )
    }

    const jar = await cookies()
    jar.set(COOKIE_ADMIN_OAUTH_GOOGLE, cookie, {
      httpOnly: true,
      secure: cookieSeguroAdmin(),
      sameSite: 'lax',
      path: '/',
      maxAge: 10 * 60,
    })

    return NextResponse.redirect(url)
  } catch {
    return NextResponse.json(
      { erro: 'Login com Google indisponível.' },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    )
  }
}
