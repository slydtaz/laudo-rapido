import { count, eq } from 'drizzle-orm'
import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import { db } from '@/lib/db/client'
import { fotos } from '@/lib/db/schema'
import {
  extrairDataUrl,
  ImagemInvalida,
  salvarFoto,
  TAMANHO_MAXIMO_FOTO_DATA_URL_BYTES,
  TamanhoMidiaExcedido,
} from '@/lib/storage/client'
import { visitaComAcesso } from '@/lib/visita/acesso'

const fotoSchema = z.object({
  dataUrl: z.string().min(1),
  capturadoEm: z.coerce.date().optional(),
})

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  const { id } = await params
  if (!(await visitaComAcesso(id, acesso.empresaId, acesso.usuarioId, 'editar'))) {
    return Response.json({ erro: 'Visita não encontrada.' }, { status: 404 })
  }

  const [total] = await db
    .select({ total: count() })
    .from(fotos)
    .where(eq(fotos.visitaId, id))
  if (Number(total?.total ?? 0) >= 30) {
    return Response.json(
      { erro: 'Limite de 30 fotos por laudo.' },
      { status: 429 },
    )
  }

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ erro: 'Corpo da requisição inválido.' }, { status: 400 })
  }

  const dados = fotoSchema.safeParse(corpo)
  if (!dados.success) {
    return Response.json({ erro: 'Dados da foto inválidos.' }, { status: 400 })
  }

  let imagem: { mime: string; buffer: Buffer }
  try {
    imagem = extrairDataUrl(dados.data.dataUrl, TAMANHO_MAXIMO_FOTO_DATA_URL_BYTES)
  } catch (erro) {
    if (erro instanceof TamanhoMidiaExcedido) {
      return Response.json({ erro: erro.message }, { status: 413 })
    }
    return Response.json({ erro: 'Imagem inválida.' }, { status: 400 })
  }

  let url: string
  try {
    url = await salvarFoto(id, imagem.buffer, imagem.mime)
  } catch (erro) {
    if (erro instanceof TamanhoMidiaExcedido) {
      return Response.json({ erro: erro.message }, { status: 413 })
    }
    if (erro instanceof ImagemInvalida) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    return Response.json(
      { erro: 'Falha ao enviar a foto para o armazenamento.' },
      { status: 502 },
    )
  }

  const [foto] = await db
    .insert(fotos)
    .values({ visitaId: id, url, capturadoEm: dados.data.capturadoEm ?? new Date() })
    .returning()

  return Response.json(
    { foto: { id: foto.id, url, capturadoEm: foto.capturadoEm.toISOString() } },
    { status: 201 },
  )
}
