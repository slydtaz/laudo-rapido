import { and, eq, sql } from 'drizzle-orm'
import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import { db } from '@/lib/db/client'
import { anuncioEventos, anuncios } from '@/lib/db/schema'
import { obterPlanoEfetivo } from '@/lib/saas/assinatura'

const eventoSchema = z
  .object({
    anuncioId: z.string().uuid(),
    tipo: z.enum(['impressao', 'clique']),
  })
  .strict()

/**
 * Medição first-party, sem IP nem dado pessoal. Planos pagos não têm anúncios,
 * então o evento é ignorado; o cliente nunca informa o plano.
 */
export async function POST(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  const { acesso } = resultado
  const plano = await obterPlanoEfetivo(acesso.empresaId)
  if (!plano.recursos.anuncios) return new Response(null, { status: 204 })

  const corpo = await req.json().catch(() => null)
  const dados = eventoSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Evento de anúncio inválido.' }, { status: 400 })
  }

  const [anuncio] = await db
    .select({ id: anuncios.id })
    .from(anuncios)
    .where(and(eq(anuncios.id, dados.data.anuncioId), eq(anuncios.ativo, true)))
    .limit(1)

  if (!anuncio) {
    return Response.json({ erro: 'Anúncio indisponível.' }, { status: 404 })
  }

  await db.transaction(async (tx) => {
    await tx.insert(anuncioEventos).values({
      anuncioId: anuncio.id,
      empresaId: acesso.empresaId,
      tipo: dados.data.tipo,
    })

    await tx
      .update(anuncios)
      .set(
        dados.data.tipo === 'clique'
          ? { cliques: sql`${anuncios.cliques} + 1` }
          : { impressoes: sql`${anuncios.impressoes} + 1` },
      )
      .where(eq(anuncios.id, anuncio.id))
  })

  return new Response(null, { status: 204 })
}
