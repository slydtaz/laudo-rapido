import { eq } from 'drizzle-orm'
import { z } from 'zod'

import { cookieDesafio2FAExpirado, definirCookieSessao, lerCookieDesafio2FA } from '@/lib/auth/cookie'
import { MENSAGEM_BLOQUEIO, chaveTentativa, ipDaRequisicao, registrarTentativa } from '@/lib/auth/rate-limit'
import { criarSessao } from '@/lib/auth/session'
import { emailPermitido } from '@/lib/auth/allowlist'
import { db } from '@/lib/db/client'
import { usuarios } from '@/lib/db/schema'
import { verificarDesafioLogin2FA } from '@/lib/auth/two-factor'
import { enviarAvisoSeguranca } from '@/lib/auth/email'

const esquema = z.object({ codigo: z.string().trim().min(6).max(29) }).strict()

export async function POST(req: Request) {
  const desafio = lerCookieDesafio2FA(req)
  if (!desafio) {
    return Response.json({ erro: 'Desafio de autenticação ausente ou expirado.' }, {
      status: 401,
      headers: { 'Set-Cookie': cookieDesafio2FAExpirado() },
    })
  }

  let corpo: unknown
  try { corpo = await req.json() } catch {
    return Response.json({ erro: 'Código inválido.' }, { status: 400 })
  }
  const dados = esquema.safeParse(corpo)
  if (!dados.success) return Response.json({ erro: 'Informe o código do autenticador ou de recuperação.' }, { status: 400 })

  const limite = await registrarTentativa(chaveTentativa(ipDaRequisicao(req), `login-2fa:${desafio}`))
  if (limite.bloqueado) {
    return Response.json({ erro: MENSAGEM_BLOQUEIO }, {
      status: 429,
      headers: { 'Set-Cookie': cookieDesafio2FAExpirado() },
    })
  }

  const identidade = await verificarDesafioLogin2FA(desafio, dados.data.codigo)
  if (!identidade) return Response.json({ erro: 'Código inválido, expirado ou já utilizado.' }, { status: 401 })

  // Reconfirma a conta no banco no momento de emitir a sessão: não reutiliza
  // tenant, verificação de e-mail ou allowlist guardados num desafio antigo.
  const [usuario] = await db
    .select({ email: usuarios.email, empresaId: usuarios.empresaId, emailVerificadoEm: usuarios.emailVerificadoEm })
    .from(usuarios)
    .where(eq(usuarios.id, identidade.usuarioId))
    .limit(1)

  if (
    !usuario ||
    !usuario.emailVerificadoEm ||
    !emailPermitido(usuario.email) ||
    usuario.empresaId !== identidade.empresaId
  ) {
    return Response.json({ erro: 'Conta não autorizada.' }, {
      status: 403,
      headers: { 'Set-Cookie': cookieDesafio2FAExpirado() },
    })
  }

  const sessao = await criarSessao(identidade.usuarioId, usuario.empresaId)
  const resposta = Response.json({ ok: true })
  resposta.headers.append('Set-Cookie', definirCookieSessao(sessao))
  resposta.headers.append('Set-Cookie', cookieDesafio2FAExpirado())
  if (/^[a-fA-F0-9]{4}(-[a-fA-F0-9]{4}){5}$/.test(dados.data.codigo)) {
    await enviarAvisoSeguranca(usuario.email, 'codigo_recuperacao_usado')
  }
  return resposta
}
