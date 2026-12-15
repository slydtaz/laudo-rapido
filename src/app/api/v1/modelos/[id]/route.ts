import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import { db } from '@/lib/db/client'
import { modelosVisita, visitas } from '@/lib/db/schema'
import { normalizarCamposModelo } from '@/lib/modelos/tipos'
import { papelDoUsuario } from '@/lib/organizacao/service'
import { bloqueioRecursoPlano } from '@/lib/saas/guardas'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const modeloSchema = z.object({
  nome: z.string().trim().min(1).max(120),
  descricao: z.string().trim().max(300).optional(),
  categoria: z.string().trim().min(1).max(60).optional(),
  campos: z.array(z.record(z.string(), z.unknown())).max(80),
})

type Contexto = { params: Promise<{ id: string }> }

export async function GET(req: Request, { params }: Contexto) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado
  const bloqueio = await bloqueioRecursoPlano(acesso.empresaId, 'modelosPersonalizados')
  if (bloqueio) return bloqueio
  const { id } = await params
  if (!UUID.test(id)) return Response.json({ erro: 'Modelo não encontrado.' }, { status: 404 })

  const [modelo] = await db
    .select()
    .from(modelosVisita)
    .where(and(eq(modelosVisita.id, id), eq(modelosVisita.empresaId, acesso.empresaId)))
    .limit(1)
  if (!modelo) return Response.json({ erro: 'Modelo não encontrado.' }, { status: 404 })
  return Response.json({ modelo })
}

export async function PATCH(req: Request, { params }: Contexto) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const papel = await papelDoUsuario(acesso.usuarioId, acesso.empresaId)
  if (!papel || papel === 'leitor') {
    return Response.json({ erro: 'Seu papel atual não permite editar modelos.' }, { status: 403 })
  }

  const bloqueio = await bloqueioRecursoPlano(acesso.empresaId, 'modelosPersonalizados')
  if (bloqueio) return bloqueio

  const { id } = await params
  if (!UUID.test(id)) return Response.json({ erro: 'Modelo não encontrado.' }, { status: 404 })

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = modeloSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Dados do modelo inválidos.' }, { status: 400 })
  }

  const [modelo] = await db
    .update(modelosVisita)
    .set({
      nome: dados.data.nome,
      descricao: dados.data.descricao || null,
      categoria: dados.data.categoria || 'Personalizado',
      campos: normalizarCamposModelo(dados.data.campos),
      atualizadoEm: new Date(),
    })
    .where(and(eq(modelosVisita.id, id), eq(modelosVisita.empresaId, acesso.empresaId)))
    .returning()
  if (!modelo) return Response.json({ erro: 'Modelo não encontrado.' }, { status: 404 })
  return Response.json({ modelo })
}

export async function DELETE(req: Request, { params }: Contexto) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const papel = await papelDoUsuario(acesso.usuarioId, acesso.empresaId)
  if (!papel || papel === 'leitor') {
    return Response.json({ erro: 'Seu papel atual não permite excluir modelos.' }, { status: 403 })
  }

  const bloqueio = await bloqueioRecursoPlano(acesso.empresaId, 'modelosPersonalizados')
  if (bloqueio) return bloqueio

  const { id } = await params
  if (!UUID.test(id)) return Response.json({ erro: 'Modelo não encontrado.' }, { status: 404 })

  // Laudos já emitidos mantêm sua cópia dos campos; apenas soltam a referência.
  await db
    .update(visitas)
    .set({ modeloId: null })
    .where(and(eq(visitas.modeloId, id), eq(visitas.empresaId, acesso.empresaId)))

  const [apagado] = await db
    .delete(modelosVisita)
    .where(and(eq(modelosVisita.id, id), eq(modelosVisita.empresaId, acesso.empresaId)))
    .returning({ id: modelosVisita.id })
  if (!apagado) return Response.json({ erro: 'Modelo não encontrado.' }, { status: 404 })
  return Response.json({ ok: true })
}
