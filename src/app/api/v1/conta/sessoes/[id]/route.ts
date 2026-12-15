import { and, eq } from 'drizzle-orm'

import { acessoOuErro } from '@/lib/auth/acesso'
import { extrairTokenCookie, hashTokenSessao } from '@/lib/auth/session'
import { db } from '@/lib/db/client'
import { sessoes } from '@/lib/db/schema'

/** Encerra uma sessão específica da própria conta (nunca a sessão atual). */
export async function DELETE(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado
  const { id } = await contexto.params

  if (!id || id.length > 200) {
    return Response.json({ erro: 'Sessão inválida.' }, { status: 400 })
  }
  const token = extrairTokenCookie(req)
  const atualHash = token ? hashTokenSessao(token) : null
  if (id === atualHash || id === token) {
    return Response.json(
      { erro: 'Para encerrar a sessão atual, use o botão Sair.' },
      { status: 400 },
    )
  }

  const [removida] = await db
    .delete(sessoes)
    .where(and(eq(sessoes.id, id), eq(sessoes.usuarioId, acesso.usuarioId)))
    .returning({ id: sessoes.id })

  if (!removida) {
    return Response.json({ erro: 'Sessão não encontrada.' }, { status: 404 })
  }
  return Response.json({ ok: true })
}
