import { z } from 'zod'

import { reenviarVerificacao } from '@/lib/auth/conta'
import {
  MENSAGEM_BLOQUEIO,
  chaveTentativa,
  chaveTentativaConta,
  ipDaRequisicao,
  registrarTentativa,
} from '@/lib/auth/rate-limit'

const esquema = z.object({ email: z.email() })

/** Sempre 202 para e-mails não bloqueados, sem revelar se a conta existe. */
export async function POST(req: Request) {
  let email: string | undefined
  try {
    const dados = esquema.safeParse(await req.json())
    if (dados.success) email = dados.data.email
  } catch {
    // Corpo inválido recebe a mesma resposta neutra.
  }

  if (email) {
    const ip = ipDaRequisicao(req)
    const [limiteIp, limiteIpConta, limiteConta] = await Promise.all([
      registrarTentativa(chaveTentativa(ip, 'reenviar-verificacao')),
      registrarTentativa(chaveTentativa(ip, email)),
      registrarTentativa(chaveTentativaConta(email, 'reenviar-verificacao')),
    ])
    if (limiteIp.bloqueado || limiteIpConta.bloqueado || limiteConta.bloqueado) {
      return Response.json({ erro: MENSAGEM_BLOQUEIO }, { status: 429 })
    }
    try {
      await reenviarVerificacao(email)
    } catch {
      // Falha de entrega não revela se a conta existe.
    }
  }

  return Response.json({ ok: true }, { status: 202 })
}
