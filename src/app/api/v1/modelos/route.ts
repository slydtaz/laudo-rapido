import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import { db } from '@/lib/db/client'
import { modelosVisita } from '@/lib/db/schema'
import { MODELOS_PRONTOS } from '@/lib/modelos/prontos'
import { normalizarCamposModelo } from '@/lib/modelos/tipos'
import { papelDoUsuario } from '@/lib/organizacao/service'
import { obterPlanoEfetivo } from '@/lib/saas/assinatura'
import { bloqueioRecursoPlano } from '@/lib/saas/guardas'

const criarModeloSchema = z.object({
  nome: z.string().trim().min(1).max(120),
  descricao: z.string().trim().max(300).optional(),
  categoria: z.string().trim().min(1).max(60).optional(),
  campos: z.array(z.record(z.string(), z.unknown())).max(80),
})

export async function GET(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const plano = await obterPlanoEfetivo(acesso.empresaId)
  const podePersonalizar = plano.recursos.modelosPersonalizados
  const modelos = await db
    .select()
    .from(modelosVisita)
    .where(eq(modelosVisita.empresaId, acesso.empresaId))
    .orderBy(desc(modelosVisita.criadoEm))
  return Response.json(
    {
      // No plano Gratuito os modelos da organização ficam bloqueados; só a
      // biblioteca oficial (prontos) é retornada para uso.
      modelos: podePersonalizar ? modelos : [],
      prontos: MODELOS_PRONTOS,
      podePersonalizar,
      totalPersonalizados: modelos.length,
      plano: plano.id,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

export async function POST(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const papel = await papelDoUsuario(acesso.usuarioId, acesso.empresaId)
  if (!papel || papel === 'leitor') {
    return Response.json(
      { erro: 'Seu papel atual não permite criar modelos.' },
      { status: 403 },
    )
  }

  const bloqueio = await bloqueioRecursoPlano(acesso.empresaId, 'modelosPersonalizados')
  if (bloqueio) return bloqueio

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }

  const dados = criarModeloSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Dados do modelo inválidos.' }, { status: 400 })
  }

  // RF-08: o tenant vem da sessão; qualquer empresaId no corpo é ignorado.
  const [modelo] = await db
    .insert(modelosVisita)
    .values({
      empresaId: acesso.empresaId,
      nome: dados.data.nome,
      descricao: dados.data.descricao || null,
      categoria: dados.data.categoria || 'Personalizado',
      campos: normalizarCamposModelo(dados.data.campos),
      criadoPor: acesso.usuarioId,
    })
    .returning()

  return Response.json({ modelo }, { status: 201 })
}
