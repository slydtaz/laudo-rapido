import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import { moverVisitaParaPasta, PastaNaoEncontrada, SemPermissaoPasta } from '@/lib/pastas/service'
import { visitaComAcesso } from '@/lib/visita/acesso'
import { visitaDto } from '@/lib/visita/dto'
import {
  atualizarVisita,
  VisitaConcluida,
  VisitaNaoEncontrada,
} from '@/lib/visita/service'

const dadosSchema = z
  .object({
    cliente: z.string().trim().min(1).max(200),
    tipo: z.string().trim().min(1).max(100),
    observacoes: z.string().max(2000),
  })
  .strict()

const atualizarVisitaSchema = z
  .object({
    pastaId: z.uuid().nullable().optional(),
    dados: dadosSchema.optional(),
  })
  .strict()
  .refine((dados) => dados.pastaId !== undefined || dados.dados !== undefined, {
    message: 'Informe pastaId ou dados.',
  })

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
  const dados = atualizarVisitaSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Dados da visita inválidos.' }, { status: 400 })
  }

  const acesso = await visitaComAcesso(
    id,
    resultado.acesso.empresaId,
    resultado.acesso.usuarioId,
    'editar',
  )
  if (!acesso) {
    return Response.json({ erro: 'Laudo não encontrado.' }, { status: 404 })
  }

  try {
    let atualizada
    if (dados.data.dados) {
      atualizada = await atualizarVisita(
        id,
        resultado.acesso.empresaId,
        dados.data.dados,
        resultado.acesso.usuarioId,
      )
    }
    if (dados.data.pastaId !== undefined) {
      await moverVisitaParaPasta(
        id,
        dados.data.pastaId,
        resultado.acesso.empresaId,
        resultado.acesso.usuarioId,
      )
      if (atualizada) atualizada.pastaId = dados.data.pastaId
    }
    return Response.json(
      atualizada ? { visita: visitaDto(atualizada) } : { ok: true },
    )
  } catch (erro) {
    if (erro instanceof VisitaNaoEncontrada || erro instanceof PastaNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    if (erro instanceof VisitaConcluida) {
      return Response.json({ erro: erro.message }, { status: 409 })
    }
    if (erro instanceof SemPermissaoPasta) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    throw erro
  }
}
