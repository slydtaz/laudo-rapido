import { eq } from 'drizzle-orm'
import { z } from 'zod'

import { definirCookieDesafio2fa, definirCookieSessao } from '@/lib/auth/cookie'
import { verificarSenha } from '@/lib/auth/password'
import {
  MENSAGEM_BLOQUEIO,
  chaveTentativa,
  chaveTentativaConta,
  ipDaRequisicao,
  registrarTentativa,
} from '@/lib/auth/rate-limit'
import { criarSessao } from '@/lib/auth/session'
import { criarDesafioTotp } from '@/lib/auth/totp-service'
import { criarDesafioLogin2FA, doisFatoresAtivos } from '@/lib/auth/two-factor'
import { db } from '@/lib/db/client'
import { usuarios } from '@/lib/db/schema'

const esquemaLogin = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  senha: z.string().min(1),
}).strict()

export async function POST(req: Request) {
  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }

  const dados = esquemaLogin.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'E-mail ou senha inválidos.' }, { status: 400 })
  }

  // O limite por conta continua valendo mesmo que o solicitante alterne IPs.
  const ip = ipDaRequisicao(req)
  const [limiteIpConta, limiteConta] = await Promise.all([
    registrarTentativa(chaveTentativa(ip, dados.data.email)),
    registrarTentativa(chaveTentativaConta(dados.data.email, 'login')),
  ])
  if (limiteIpConta.bloqueado || limiteConta.bloqueado) {
    return Response.json({ erro: MENSAGEM_BLOQUEIO }, { status: 429 })
  }

  const [usuario] = await db
    .select()
    .from(usuarios)
    .where(eq(usuarios.email, dados.data.email))
    .limit(1)

  if (!usuario?.senhaHash || !(await verificarSenha(dados.data.senha, usuario.senhaHash))) {
    return Response.json({ erro: 'E-mail ou senha incorretos.' }, { status: 401 })
  }

  // O endereço precisa ser confirmado antes de emitir qualquer sessão.
  // A resposta é a mesma de senha incorreta para não revelar o estado da conta.
  if (!usuario.emailVerificadoEm) {
    return Response.json({ erro: 'E-mail ou senha incorretos.' }, { status: 401 })
  }

  if (doisFatoresAtivos(usuario)) {
    const desafio = await criarDesafioLogin2FA(usuario.id)
    return Response.json({ ok: true, requer2FA: true, desafio })
  }

  if (usuario.totpAtivadoEm) {
    const desafio = await criarDesafioTotp(usuario.id)
    const resposta = Response.json({ twoFactorRequired: true })
    resposta.headers.append('Set-Cookie', definirCookieDesafio2fa(desafio))
    return resposta
  }

  const token = await criarSessao(usuario.id, usuario.empresaId)
  const resposta = Response.json({ ok: true })
  resposta.headers.append('Set-Cookie', definirCookieSessao(token))
  return resposta
}
