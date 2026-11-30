import { z } from 'zod'

import { redefinirSenha } from '@/lib/auth/conta'
import {
  MENSAGEM_BLOQUEIO,
  chaveTentativa,
  chaveTentativaConta,
  ipDaRequisicao,
  registrarTentativa,
} from '@/lib/auth/rate-limit'

const esquema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  senha: z.string().min(8).max(128),
  codigo2fa: z.string().trim().min(6).max(29).optional(),
}).strict().strict()

export async function POST(req: Request) {
  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ ok: false, erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }

  const dados = esquema.safeParse(corpo)
  if (!dados.success) {
    return Response.json(
      { ok: false, erro: 'Informe um link válido e uma senha de pelo menos 8 caracteres.' },
      { status: 400 },
    )
  }

  // O limite é por IP, independente do token informado. Isso impede que
  // tokens inválidos sejam usados para consumir CPU em tentativas ilimitadas.
  const [limiteIp, limiteToken] = await Promise.all([
    registrarTentativa(chaveTentativa(ipDaRequisicao(req), 'redefinicao-senha')),
    registrarTentativa(chaveTentativaConta(dados.data.token, 'senha-redefinir')),
  ])
  if (limiteIp.bloqueado || limiteToken.bloqueado) {
    return Response.json({ ok: false, erro: MENSAGEM_BLOQUEIO }, { status: 429 })
  }

  const resultado = await redefinirSenha(dados.data.token, dados.data.senha, dados.data.codigo2fa)
  if (!resultado.ok) {
    return Response.json({ ok: false, erro: resultado.erro }, { status: 400 })
  }
  return Response.json({ ok: true })
}
