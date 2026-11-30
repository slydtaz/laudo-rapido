import { and, eq } from 'drizzle-orm'

import { acessoOuErro } from '@/lib/auth/acesso'
import { db } from '@/lib/db/client'
import { assinaturas, empresas, fotos, visitas } from '@/lib/db/schema'
import { gerarPdf } from '@/lib/pdf/laudo'
import { prepararMidiaPdf } from '@/lib/pdf/preparar-midia'
import { visitaDoTenant } from '@/lib/visita/acesso'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const { id } = await params
  if (!(await visitaDoTenant(id, acesso.empresaId))) {
    return Response.json({ erro: 'Visita não encontrada.' }, { status: 404 })
  }

  // Defesa em profundidade: a leitura efetiva também é tenant-scoped; não
  // depende apenas da checagem anterior do ID.
  const [visita] = await db
    .select()
    .from(visitas)
    .where(and(eq(visitas.id, id), eq(visitas.empresaId, acesso.empresaId)))
    .limit(1)
  if (!visita) {
    return Response.json({ erro: 'Visita não encontrada.' }, { status: 404 })
  }

  const [fotosDaVisita, [assinatura], [empresa]] = await Promise.all([
    db.select().from(fotos).where(eq(fotos.visitaId, id)),
    db.select().from(assinaturas).where(eq(assinaturas.visitaId, id)).limit(1),
    db
      .select({ nome: empresas.nome })
      .from(empresas)
      .where(eq(empresas.id, acesso.empresaId))
      .limit(1),
  ])

  const laudo = await prepararMidiaPdf({
    ...visita,
    fotos: fotosDaVisita,
    assinatura: assinatura ?? null,
    nomePrestador: empresa?.nome,
  })
  const bytes = await gerarPdf(laudo)

  return new Response(bytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline',
      'Cache-Control': 'private, no-store',
    },
  })
}
