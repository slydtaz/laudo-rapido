import { eq } from 'drizzle-orm'

import { acessoOuErro } from '@/lib/auth/acesso'
import { db } from '@/lib/db/client'
import { modelosVisita } from '@/lib/db/schema'
import { normalizarCamposModelo } from '@/lib/modelos/tipos'
import { papelDoUsuario } from '@/lib/organizacao/service'
import { bloqueioRecursoPlano } from '@/lib/saas/guardas'

type Contexto = { params: Promise<{ token: string }> }

/** Salva uma cópia do modelo compartilhado na organização de quem está logado. */
export async function POST(req: Request, { params }: Contexto) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const papel = await papelDoUsuario(acesso.usuarioId, acesso.empresaId)
  if (!papel || papel === 'leitor') {
    return Response.json({ erro: 'Seu papel atual não permite salvar modelos.' }, { status: 403 })
  }

  const bloqueio = await bloqueioRecursoPlano(acesso.empresaId, 'modelosPersonalizados')
  if (bloqueio) return bloqueio

  const { token } = await params
  if (!token || token.length < 8 || token.length > 120) {
    return Response.json({ erro: 'Link de modelo inválido.' }, { status: 404 })
  }

  const [origem] = await db
    .select()
    .from(modelosVisita)
    .where(eq(modelosVisita.tokenCompartilhamento, token))
    .limit(1)
  if (!origem) return Response.json({ erro: 'Link de modelo inválido ou revogado.' }, { status: 404 })

  if (origem.empresaId === acesso.empresaId) {
    return Response.json(
      { erro: 'Este modelo já está na sua organização.', modeloId: origem.id },
      { status: 409 },
    )
  }

  const [modelo] = await db
    .insert(modelosVisita)
    .values({
      empresaId: acesso.empresaId,
      nome: origem.nome.slice(0, 120),
      descricao: origem.descricao,
      categoria: origem.categoria,
      campos: normalizarCamposModelo(origem.campos),
      criadoPor: acesso.usuarioId,
    })
    .returning()

  return Response.json({ ok: true, modelo }, { status: 201 })
}
