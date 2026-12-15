import { randomBytes } from 'node:crypto'

import { definirCookieOAuth, redirecionar } from '@/lib/auth/cookie'
import { configuracaoGithub, montarUrlGithub } from '@/lib/auth/github'

/** Inicia o OAuth do GitHub para login/registro de usuários comuns. */
export async function GET(req: Request) {
  const origem = new URL(req.url).origin
  const cfg = configuracaoGithub(origem)
  if (!cfg) {
    return Response.json(
      { erro: 'Login com GitHub não configurado.' },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    )
  }

  const state = randomBytes(32).toString('base64url')
  return redirecionar(new URL(montarUrlGithub(cfg, state)), 307, [
    definirCookieOAuth({ state, verifier: '' }),
  ])
}
