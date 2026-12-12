import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import { atualizarAvatar, removerAvatar } from '@/lib/auth/conta'
import { ImagemInvalida, TamanhoMidiaExcedido } from '@/lib/storage/client'

const avatarSchema = z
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
  const dados = avatarSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Imagem do perfil inválida.' }, { status: 400 })
  }

  try {
    const avatarUrl = await atualizarAvatar(resultado.acesso.usuarioId, dados.data.dataUrl)
    return Response.json({ avatarUrl })
  } catch (erro) {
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

  await removerAvatar(resultado.acesso.usuarioId)
  return Response.json({ ok: true })
}
