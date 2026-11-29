import { z } from 'zod'

import { solicitarRedefinicao } from '@/lib/auth/conta'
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
    // Resposta idêntica para corpo inválido.
  }

  if (email) {
    const ip = ipDaRequisicao(req)
    const [limiteIp, limiteIpConta, limiteConta] = await Promise.all([
      registrarTentativa(chaveTentativa(ip, 'senha-esqueci')),
      registrarTentativa(chaveTentativa(ip, email)),
      registrarTentativa(chaveTentativaConta(email, 'senha-esqueci')),
    ])
    if (limiteIp.bloqueado || limiteIpConta.bloqueado || limiteConta.bloqueado) {
      return Response.json({ erro: MENSAGEM_BLOQUEIO }, { status: 429 })
    }
    try {
      await solicitarRedefinicao(email)
    } catch {
      // Resposta idêntica para falha de envio.
    }
  }

  return Response.json({ ok: true }, { status: 202 })
}
