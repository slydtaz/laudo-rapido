import { and, desc, eq, gt, notInArray } from 'drizzle-orm'

import { acessoOuErro } from '@/lib/auth/acesso'
import { extrairTokenCookie, hashTokenSessao } from '@/lib/auth/session'
import { db } from '@/lib/db/client'
import { sessoes } from '@/lib/db/schema'

function sessaoAtualId(req: Request): { hash: string | null; bruto: string | null } {
  const token = extrairTokenCookie(req)
  return { hash: token ? hashTokenSessao(token) : null, bruto: token }
}

/** Lista as sessões ativas da própria conta (o id é o hash do token, não o cookie). */
export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado
  const atual = sessaoAtualId(req)

  const linhas = await db
    .select()
    .from(sessoes)
    .where(
      and(eq(sessoes.usuarioId, acesso.usuarioId), gt(sessoes.expiraEm, new Date())),
    )
    .orderBy(desc(sessoes.criadoEm))

  return Response.json({
    sessoes: linhas.map((linha) => ({
      id: linha.id,
      atual: linha.id === atual.hash || linha.id === atual.bruto,
      organizacaoAtual: linha.empresaId === acesso.empresaId,
      criadoEm: linha.criadoEm?.toISOString() ?? null,
      expiraEm: linha.expiraEm.toISOString(),
    })),
  })
}

/** Encerra todas as outras sessões da conta, mantendo a atual. */
export async function DELETE(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado
  const atual = sessaoAtualId(req)

  const manter = [atual.hash, atual.bruto].filter((valor): valor is string => Boolean(valor))
  const removidas = await db
    .delete(sessoes)
    .where(
      and(
        eq(sessoes.usuarioId, acesso.usuarioId),
        manter.length > 0 ? notInArray(sessoes.id, manter) : undefined,
      ),
    )
    .returning({ id: sessoes.id })

  return Response.json({ ok: true, encerradas: removidas.length })
}
