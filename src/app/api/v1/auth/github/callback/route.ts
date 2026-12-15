import { eq } from 'drizzle-orm'

import {
  cookieOAuthExpirado,
  definirCookieSessao,
  lerCookieOAuth,
  redirecionar,
} from '@/lib/auth/cookie'
import { vincularOuCriarGithub } from '@/lib/auth/conta'
import {
  configuracaoGithub,
  lerPerfilGithub,
  trocarCodigoGithub,
} from '@/lib/auth/github'
import { criarSessao } from '@/lib/auth/session'
import { db } from '@/lib/db/client'
import { usuarios } from '@/lib/db/schema'

function erroLogin(origem: string) {
  const destino = new URL('/login', origem)
  destino.searchParams.set('erro', 'github')
  return redirecionar(destino, 303, [cookieOAuthExpirado()])
}

export async function GET(req: Request) {
  const url = new URL(req.url)
  const state = url.searchParams.get('state')
  const fluxo = lerCookieOAuth(req)
  if (!state || !fluxo || state !== fluxo.state) {
    return redirecionar(
      new URL('/login?erro=github', url.origin),
      303,
      [cookieOAuthExpirado()],
    )
  }

  const code = url.searchParams.get('code')
  const cfg = configuracaoGithub(url.origin)
  if (!code || !cfg) return erroLogin(url.origin)

  try {
    const token = await trocarCodigoGithub(cfg, code)
    const perfil = await lerPerfilGithub(token)
    if (!perfil) return erroLogin(url.origin)

    const vinculo = await vincularOuCriarGithub(perfil)
    if (!vinculo.ok) {
      const destino = new URL('/login', url.origin)
      destino.searchParams.set('erro', vinculo.codigo)
      return redirecionar(destino, 303, [cookieOAuthExpirado()])
    }

    const [usuario] = await db
      .select({ empresaId: usuarios.empresaId })
      .from(usuarios)
      .where(eq(usuarios.id, vinculo.usuarioId))
      .limit(1)
    if (!usuario) return erroLogin(url.origin)

    const tokenSessao = await criarSessao(vinculo.usuarioId, usuario.empresaId)
    return redirecionar(new URL('/visitas', url.origin), 303, [
      definirCookieSessao(tokenSessao),
      cookieOAuthExpirado(),
    ])
  } catch {
    return erroLogin(url.origin)
  }
}
