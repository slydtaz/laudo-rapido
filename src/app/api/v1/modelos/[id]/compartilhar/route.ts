import { randomBytes } from 'node:crypto'

import { and, eq } from 'drizzle-orm'

import { acessoOuErro } from '@/lib/auth/acesso'
import { db } from '@/lib/db/client'
import { modelosVisita } from '@/lib/db/schema'
import { papelDoUsuario } from '@/lib/organizacao/service'
import { bloqueioRecursoPlano } from '@/lib/saas/guardas'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Contexto = { params: Promise<{ id: string }> }

/** Gera (ou devolve) o link público que permite importar o modelo para outra conta. */
export async function POST(req: Request, { params }: Contexto) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const papel = await papelDoUsuario(acesso.usuarioId, acesso.empresaId)
  if (!papel || papel === 'leitor') {
    return Response.json({ erro: 'Seu papel atual não permite compartilhar modelos.' }, { status: 403 })
  }

  const bloqueio = await bloqueioRecursoPlano(acesso.empresaId, 'modelosPersonalizados')
  if (bloqueio) return bloqueio

  const { id } = await params
  if (!UUID.test(id)) return Response.json({ erro: 'Modelo não encontrado.' }, { status: 404 })

  const [modelo] = await db
    .select({ id: modelosVisita.id, token: modelosVisita.tokenCompartilhamento })
    .from(modelosVisita)
    .where(and(eq(modelosVisita.id, id), eq(modelosVisita.empresaId, acesso.empresaId)))
    .limit(1)
  if (!modelo) return Response.json({ erro: 'Modelo não encontrado.' }, { status: 404 })

  const token = modelo.token || randomBytes(18).toString('base64url')
  if (!modelo.token) {
    await db
      .update(modelosVisita)
      .set({ tokenCompartilhamento: token, atualizadoEm: new Date() })
      .where(and(eq(modelosVisita.id, id), eq(modelosVisita.empresaId, acesso.empresaId)))
  }

  return Response.json({ ok: true, token, caminho: `/m/${token}` })
}

/** Revoga o link público atual (um novo pode ser gerado depois). */
export async function DELETE(req: Request, { params }: Contexto) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const papel = await papelDoUsuario(acesso.usuarioId, acesso.empresaId)
  if (!papel || papel === 'leitor') {
    return Response.json({ erro: 'Seu papel atual não permite alterar o compartilhamento.' }, { status: 403 })
  }

  const bloqueio = await bloqueioRecursoPlano(acesso.empresaId, 'modelosPersonalizados')
  if (bloqueio) return bloqueio

  const { id } = await params
  if (!UUID.test(id)) return Response.json({ erro: 'Modelo não encontrado.' }, { status: 404 })

  const [modelo] = await db
    .update(modelosVisita)
    .set({ tokenCompartilhamento: null, atualizadoEm: new Date() })
    .where(and(eq(modelosVisita.id, id), eq(modelosVisita.empresaId, acesso.empresaId)))
    .returning({ id: modelosVisita.id })
  if (!modelo) return Response.json({ erro: 'Modelo não encontrado.' }, { status: 404 })
  return Response.json({ ok: true })
}
