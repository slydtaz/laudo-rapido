import { z } from 'zod'

import {
  cookieDesafio2FAExpirado,
  definirCookieSessao,
  lerCookieDesafio2FA,
} from '@/lib/auth/cookie'
import {
  MENSAGEM_BLOQUEIO,
  chaveTentativa,
  ipDaRequisicao,
  registrarTentativa,
} from '@/lib/auth/rate-limit'
import { criarSessao } from '@/lib/auth/session'
import { criarDesafioLogin2FA, verificarDesafioLogin2FA } from '@/lib/auth/two-factor'

const esquema = z.object({
  desafio: z.string().regex(/^[A-Za-z0-9_-]{43}$/).optional(),
  codigo: z.string().trim().min(6).max(29),
}).strict()

export async function POST(req: Request) {
  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }

  const dados = esquema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Informe o código do autenticador ou um código de recuperação.' }, { status: 400 })
  }

  const { bloqueado } = await registrarTentativa(
    chaveTentativa(ipDaRequisicao(req), 'login-2fa'),
  )
  if (bloqueado) {
    return Response.json({ erro: MENSAGEM_BLOQUEIO }, { status: 429 })
  }

  const desafio = dados.data.desafio ?? lerCookieDesafio2FA(req)
  if (!desafio) {
    return Response.json({ erro: 'Desafio de autenticação ausente ou expirado.' }, { status: 401 })
  }

  const identidade = await verificarDesafioLogin2FA(desafio, dados.data.codigo)
  if (!identidade) {
    return Response.json({ erro: 'Código inválido, expirado ou já utilizado.' }, { status: 401 })
  }

  const sessao = await criarSessao(identidade.usuarioId, identidade.empresaId)
  const resposta = Response.json({ ok: true })
  resposta.headers.append('Set-Cookie', definirCookieSessao(sessao))
  if (lerCookieDesafio2FA(req)) resposta.headers.append('Set-Cookie', cookieDesafio2FAExpirado())
  return resposta
}
