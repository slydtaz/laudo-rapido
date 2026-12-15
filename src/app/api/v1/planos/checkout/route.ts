import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import { ErroBilling, iniciarCheckout, respostaErroBilling } from '@/lib/billing/servico'
import { papelDoUsuario } from '@/lib/organizacao/service'

const checkoutSchema = z.object({ planoId: z.enum(['pro', 'equipe']) }).strict()

export async function POST(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const papel = await papelDoUsuario(acesso.usuarioId, acesso.empresaId)
  if (!papel || (papel !== 'proprietario' && papel !== 'admin')) {
    return Response.json(
      { erro: 'Somente proprietários e administradores podem contratar planos.' },
      { status: 403 },
    )
  }

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = checkoutSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Plano inválido.' }, { status: 400 })
  }

  try {
    const checkout = await iniciarCheckout(
      acesso.empresaId,
      dados.data.planoId,
      acesso.usuarioId,
    )
    return Response.json(
      { ok: true, ...checkout },
      { status: 201, headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (erro) {
    if (erro instanceof ErroBilling) return respostaErroBilling(erro)
    throw erro
  }
}
