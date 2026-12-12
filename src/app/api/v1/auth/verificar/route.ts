import { z } from 'zod'

import { verificarEmail, verificarEmailPorCodigo } from '@/lib/auth/conta'
import {
  MENSAGEM_BLOQUEIO,
  chaveTentativa,
  chaveTentativaConta,
  ipDaRequisicao,
  registrarTentativa,
} from '@/lib/auth/rate-limit'

const esquema = z.union([
  z.object({ token: z.string().min(1) }).strict(),
  z
    .object({
      email: z.email(),
      codigo: z.string().regex(/^\d{6}$/),
    })
    .strict(),
])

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
      { ok: false, erro: 'Informe o link ou o código de 6 dígitos.' },
      { status: 400 },
    )
  }

  if ('token' in dados.data) {
    const resultado = await verificarEmail(dados.data.token)
    if (!resultado.ok) {
      return Response.json({ ok: false, erro: resultado.erro }, { status: 400 })
    }
    return Response.json({ ok: true })
  }

  // O código tem 6 dígitos: o limite por IP e por conta torna a força bruta
  // inviável sem punir quem digitou errado uma vez.
  const [limiteIp, limiteConta] = await Promise.all([
    registrarTentativa(chaveTentativa(ipDaRequisicao(req), 'verificar-codigo')),
    registrarTentativa(chaveTentativaConta(dados.data.email, 'verificar-codigo')),
  ])
  if (limiteIp.bloqueado || limiteConta.bloqueado) {
    return Response.json({ ok: false, erro: MENSAGEM_BLOQUEIO }, { status: 429 })
  }

  const resultado = await verificarEmailPorCodigo(dados.data.email, dados.data.codigo)
  if (!resultado.ok) {
    return Response.json({ ok: false, erro: resultado.erro }, { status: 400 })
  }
  return Response.json({ ok: true })
}
