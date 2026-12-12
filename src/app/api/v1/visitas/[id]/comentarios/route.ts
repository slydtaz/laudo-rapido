import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import {
  ComentarioInvalido,
  criarComentario,
  listarComentarios,
  VisitaDoComentarioNaoEncontrada,
} from '@/lib/comentarios/service'
import { visitaComAcesso } from '@/lib/visita/acesso'

const comentarioSchema = z
  .object({
    corpo: z.string().trim().min(1).max(2000),
    clientId: z.string().uuid().optional(),
  })
  .strict()

export async function GET(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id } = await contexto.params
  if (
    !(await visitaComAcesso(
      id,
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
      'ler',
    ))
  ) {
    return Response.json({ erro: 'Laudo não encontrado.' }, { status: 404 })
  }
  try {
    const comentarios = await listarComentarios(id, resultado.acesso.empresaId)
    return Response.json({ comentarios })
  } catch (erro) {
    if (erro instanceof VisitaDoComentarioNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    throw erro
  }
}

export async function POST(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id } = await contexto.params
  if (
    !(await visitaComAcesso(
      id,
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
      'ler',
    ))
  ) {
    return Response.json({ erro: 'Laudo não encontrado.' }, { status: 404 })
  }

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = comentarioSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Comentário inválido.' }, { status: 400 })
  }

  try {
    const comentario = await criarComentario(
      id,
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
      dados.data.corpo,
      dados.data.clientId,
    )
    return Response.json({ comentario }, { status: 201 })
  } catch (erro) {
    if (erro instanceof ComentarioInvalido) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    if (erro instanceof VisitaDoComentarioNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    throw erro
  }
}
