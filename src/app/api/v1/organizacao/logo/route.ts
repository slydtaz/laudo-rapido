import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import {
  atualizarLogo,
  removerLogo,
  SemPermissaoOrganizacao,
} from '@/lib/organizacao/service'
import { ImagemInvalida, TamanhoMidiaExcedido } from '@/lib/storage/client'

const logoSchema = z
  .object({
    dataUrl: z.string().min(1),
  })
  .strict()

export async function PATCH(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }
  const dados = logoSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Logo da organização inválida.' }, { status: 400 })
  }

  try {
    const logoUrl = await atualizarLogo(
      resultado.acesso.empresaId,
      resultado.acesso.usuarioId,
      dados.data.dataUrl,
    )
    return Response.json({ logoUrl })
  } catch (erro) {
    if (erro instanceof SemPermissaoOrganizacao) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    if (erro instanceof TamanhoMidiaExcedido) {
      return Response.json({ erro: erro.message }, { status: 413 })
    }
    if (erro instanceof ImagemInvalida) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    throw erro
  }
}

export async function DELETE(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta

  try {
    await removerLogo(resultado.acesso.empresaId, resultado.acesso.usuarioId)
    return Response.json({ ok: true })
  } catch (erro) {
    if (erro instanceof SemPermissaoOrganizacao) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    throw erro
  }
}
