import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import { db } from '@/lib/db/client'
import { assinaturas } from '@/lib/db/schema'
import {
  ImagemInvalida,
  normalizarAssinatura,
  salvarAssinatura,
  TamanhoMidiaExcedido,
} from '@/lib/storage/client'
import { visitaComAcesso } from '@/lib/visita/acesso'

const assinaturaSchema = z.object({
  dataUrl: z.string().min(1),
})

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const { id } = await params
  if (!(await visitaComAcesso(id, acesso.empresaId, acesso.usuarioId, 'editar'))) {
    return Response.json({ erro: 'Visita não encontrada.' }, { status: 404 })
  }

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }

  const dados = assinaturaSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Dados da assinatura inválidos.' }, { status: 400 })
  }

  let png: Buffer
  try {
    png = await normalizarAssinatura(dados.data.dataUrl)
  } catch (erro) {
    if (erro instanceof TamanhoMidiaExcedido) {
      return Response.json({ erro: erro.message }, { status: 413 })
    }
    if (erro instanceof ImagemInvalida) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    return Response.json({ erro: 'Imagem inválida.' }, { status: 400 })
  }

  let url: string
  try {
    url = await salvarAssinatura(id, png)
  } catch (erro) {
    if (erro instanceof TamanhoMidiaExcedido) {
      return Response.json({ erro: erro.message }, { status: 413 })
    }
    if (erro instanceof ImagemInvalida) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    return Response.json(
      { erro: 'Falha ao salvar a assinatura.' },
      { status: 502 },
    )
  }

  await db
    .insert(assinaturas)
    .values({ visitaId: id, url })
    .onConflictDoUpdate({ target: assinaturas.visitaId, set: { url } })

  return Response.json({ assinatura: { url } }, { status: 201 })
}
