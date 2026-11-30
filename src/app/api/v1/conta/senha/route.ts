import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import { MENSAGEM_BLOQUEIO, chaveTentativa, chaveTentativaConta, ipDaRequisicao, registrarTentativa } from '@/lib/auth/rate-limit'
import { trocarSenha } from '@/lib/auth/conta'
import { enviarAvisoSeguranca } from '@/lib/auth/email'
import { extrairTokenCookie } from '@/lib/auth/session'

const esquema = z.object({
  senhaAtual: z.string().nullable().optional(),
  senhaNova: z.string().min(8).max(128),
  codigo2fa: z.string().trim().min(6).max(29).nullable().optional(),
}).strict()

export async function POST(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const [limite, limiteConta] = await Promise.all([
    registrarTentativa(chaveTentativa(ipDaRequisicao(req), `senha-alterar:${acesso.usuarioId}`)),
    registrarTentativa(chaveTentativaConta(acesso.usuarioId, 'senha-alterar')),
  ])
  if (limite.bloqueado || limiteConta.bloqueado) {
    return Response.json({ erro: MENSAGEM_BLOQUEIO }, { status: 429 })
  }

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = esquema.safeParse(corpo)
  if (!dados.success) {
    return Response.json(
      { erro: 'Informe a senha atual (se houver) e uma nova senha de pelo menos 8 caracteres.' },
      { status: 400 },
    )
  }

  const troca = await trocarSenha(
    acesso.usuarioId,
    dados.data.senhaAtual ?? null,
    dados.data.senhaNova,
    extrairTokenCookie(req),
    dados.data.codigo2fa ?? null,
  )
  if (!troca.ok) {
    return Response.json({ erro: troca.erro }, { status: 400 })
  }
  await enviarAvisoSeguranca(acesso.email, 'senha_alterada')
  return Response.json({ ok: true })
}
