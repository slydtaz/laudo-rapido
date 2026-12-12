import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import {
  CicloPasta,
  excluirPasta,
  LimiteProfundidade,
  moverPasta,
  PastaDuplicada,
  PastaInvalida,
  PastaNaoEncontrada,
  PastaNaoVazia,
  renomearPasta,
  SemPermissaoPasta,
} from '@/lib/pastas/service'

const atualizarPastaSchema = z
  .object({
    nome: z.string().trim().min(1).max(80).optional(),
    parentId: z.uuid().nullable().optional(),
  })
  .strict()
  .refine((dados) => dados.nome !== undefined || dados.parentId !== undefined, {
    message: 'Informe nome ou parentId.',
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
  const dados = atualizarPastaSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Dados da pasta inválidos.' }, { status: 400 })
  }

  try {
    const { parentId, nome } = dados.data
    let pasta
    if (parentId !== undefined) {
      pasta = await moverPasta(
        id,
        parentId,
        resultado.acesso.empresaId,
        resultado.acesso.usuarioId,
      )
      if (nome !== undefined) {
        pasta = await renomearPasta(
          id,
          nome,
          resultado.acesso.empresaId,
          resultado.acesso.usuarioId,
        )
      }
    } else if (nome !== undefined) {
      pasta = await renomearPasta(
        id,
        nome,
        resultado.acesso.empresaId,
        resultado.acesso.usuarioId,
      )
    } else {
      return Response.json({ erro: 'Dados da pasta inválidos.' }, { status: 400 })
    }
    return Response.json({
      pasta: {
        id: pasta.id,
        nome: pasta.nome,
        parentId: pasta.parentId,
        escopo: pasta.escopo,
        criadoEm: pasta.criadoEm?.toISOString() ?? null,
        atualizadoEm: pasta.atualizadoEm?.toISOString() ?? null,
      },
    })
  } catch (erro) {
    if (erro instanceof LimiteProfundidade || erro instanceof CicloPasta || erro instanceof PastaInvalida) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    if (erro instanceof PastaDuplicada) {
      return Response.json({ erro: erro.message }, { status: 409 })
    }
    if (erro instanceof PastaNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    if (erro instanceof SemPermissaoPasta) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    throw erro
  }
}

export async function DELETE(
  req: Request,
  contexto: { params: Promise<{ id: string }> },
) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { id } = await contexto.params
  try {
    await excluirPasta(id, resultado.acesso.empresaId, resultado.acesso.usuarioId)
    return Response.json({ ok: true })
  } catch (erro) {
    if (erro instanceof PastaNaoVazia) {
      return Response.json({ erro: erro.message }, { status: 409 })
    }
    if (erro instanceof PastaNaoEncontrada) {
      return Response.json({ erro: erro.message }, { status: 404 })
    }
    if (erro instanceof SemPermissaoPasta) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    throw erro
  }
}
