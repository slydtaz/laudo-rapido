import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import {
  MENSAGEM_BLOQUEIO,
  chaveTentativa,
  chaveTentativaConta,
  ipDaRequisicao,
  registrarTentativa,
} from '@/lib/auth/rate-limit'
import {
  aceitarConvitePorCodigo,
  ConviteInvalido,
} from '@/lib/organizacao/convites'

const esquema = z
  .object({
    codigo: z.string().trim().toUpperCase().regex(/^[A-Z2-9]{6}$/),
  })
  .strict()

export async function POST(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }

  const dados = esquema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Código inválido ou expirado.' }, { status: 400 })
  }

  const [limiteIp, limiteConta] = await Promise.all([
    registrarTentativa(chaveTentativa(ipDaRequisicao(req), 'convite-codigo')),
    registrarTentativa(chaveTentativaConta(resultado.acesso.email, 'convite-codigo')),
  ])
  if (limiteIp.bloqueado || limiteConta.bloqueado) {
    return Response.json({ erro: MENSAGEM_BLOQUEIO }, { status: 429 })
  }

  try {
    const aceite = await aceitarConvitePorCodigo(
      dados.data.codigo,
      resultado.acesso.usuarioId,
    )
    return Response.json({ ok: true, ...aceite })
  } catch (erro) {
    if (erro instanceof ConviteInvalido) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    throw erro
  }
}
