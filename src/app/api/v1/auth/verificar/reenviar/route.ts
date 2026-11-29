import { z } from 'zod'

import { reenviarVerificacao } from '@/lib/auth/conta'
import {
  MENSAGEM_BLOQUEIO,
  chaveTentativa,
  ipDaRequisicao,
  registrarTentativa,
} from '@/lib/auth/rate-limit'

const esquema = z.object({ email: z.email() })

/** Sempre 202 e sempre o mesmo corpo: não revela se a conta existe. */
export async function POST(req: Request) {
  try {
    const dados = esquema.safeParse(await req.json())
    if (dados.success) {
      const { bloqueado } = await registrarTentativa(
        chaveTentativa(ipDaRequisicao(req), 'reenviar-verificacao'),
      )
      if (bloqueado) {
        return Response.json({ erro: MENSAGEM_BLOQUEIO }, { status: 429 })
      }
      await reenviarVerificacao(dados.data.email)
    }
  } catch {
    // Resposta idêntica para corpo inválido.
  }
  return Response.json({ ok: true }, { status: 202 })
}
