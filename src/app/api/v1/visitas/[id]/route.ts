import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import { moverVisitaParaPasta, PastaNaoEncontrada } from '@/lib/pastas/service'

const moverVisitaSchema = z
  .object({
    pastaId: z.uuid().nullable(),
  })
  .strict()

export async function PATCH(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id } = await contexto.params

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = moverVisitaSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Dados da visita inválidos.' }, { status: 400 })
  }

  try {
    await moverVisitaParaPasta(id, dados.data.pastaId, resultado.acesso.empresaId)
    return Response.json({ ok: true })
  } catch (erro) {
    if (erro instanceof PastaNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    throw erro
  }
}
