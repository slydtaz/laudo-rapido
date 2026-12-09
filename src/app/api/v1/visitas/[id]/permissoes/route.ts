import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import {
  concederPermissao,
  listarPermissoes,
  PermissaoInvalida,
  SemPermissaoVisita,
  UsuarioNaoMembro,
} from '@/lib/visita/permissoes'

const permissaoSchema = z
  .object({
    usuarioId: z.uuid(),
    nivel: z.enum(['leitura', 'edicao']),
  })
  .strict()

function erroDePermissao(erro: unknown): Response | null {
  if (erro instanceof SemPermissaoVisita) {
    return Response.json({ erro: erro.message }, { status: 403 })
  }
  if (erro instanceof UsuarioNaoMembro) {
    return Response.json({ erro: erro.message }, { status: 400 })
  }
  if (erro instanceof PermissaoInvalida) {
    return Response.json({ erro: erro.message }, { status: 404 })
  }
  return null
}

export async function GET(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id } = await contexto.params

  try {
    const permissoes = await listarPermissoes(
      id,
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
    )
    return Response.json({ permissoes })
  } catch (erro) {
    const resposta = erroDePermissao(erro)
    if (resposta) return resposta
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

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = permissaoSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Permissão inválida.' }, { status: 400 })
  }

  try {
    const permissao = await concederPermissao(
      id,
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
      dados.data.usuarioId,
      dados.data.nivel,
    )
    return Response.json({ permissao }, { status: 201 })
  } catch (erro) {
    const resposta = erroDePermissao(erro)
    if (resposta) return resposta
    throw erro
  }
}
