import { z } from 'zod'

import { acessoOuErro } from '@/lib/auth/acesso'
import type { VisitaLocal } from '@/lib/offline/queue'
import { RecursoPlanoLimitado, respostaRecursoPlanoLimitado } from '@/lib/saas/guardas'
import { LimiteLaudosPlano, respostaLimiteLaudos } from '@/lib/saas/limites'
import {
  ImagemInvalida,
  TAMANHO_MAXIMO_SYNC_BYTES,
  TamanhoMidiaExcedido,
  validarMimeFoto,
  validarTamanhoAssinatura,
  validarTamanhoFoto,
} from '@/lib/storage/client'
import { criarVisitaSchema, ModeloNaoEncontrado, SemPermissaoCriarVisita } from '@/lib/visita/service'
import { sincronizarLote } from '@/lib/visita/sync'

const itemMultipartSchema = criarVisitaSchema.extend({
  fotos: z
    .array(z.object({ campo: z.string().min(1), capturadoEm: z.coerce.date() }))
    .default([]),
  assinaturaCampo: z.string().optional(),
})

const loteMultipartSchema = z.array(itemMultipartSchema)

function blobDoCampo(form: FormData, campo: string): Blob {
  const valores = form.getAll(campo)
  if (valores.length !== 1 || typeof valores[0] === 'string') {
    throw new ImagemInvalida(`Arquivo ausente ou duplicado no campo ${campo}.`)
  }
  return valores[0] as Blob
}

async function itensDoJson(req: Request): Promise<VisitaLocal[]> {
  const lote = z.array(criarVisitaSchema).parse(await req.json())
  return lote.map((item) => ({ ...item, fotos: [] }))
}

async function itensDoMultipart(req: Request): Promise<VisitaLocal[]> {
  const form = await req.formData()
  const campoLote = form.get('lote')
  if (typeof campoLote !== 'string') {
    throw new ImagemInvalida('Campo "lote" ausente.')
  }

  const lote = loteMultipartSchema.parse(JSON.parse(campoLote))
  const camposReferenciados = lote.flatMap((item) => [
    ...item.fotos.map((foto) => foto.campo),
    ...(item.assinaturaCampo ? [item.assinaturaCampo] : []),
  ])
  const camposUnicos = new Set(camposReferenciados)
  if (camposUnicos.size !== camposReferenciados.length) {
    throw new ImagemInvalida('Cada campo de arquivo deve ser referenciado uma única vez.')
  }

  const arquivos = Array.from(form.entries()).filter(
    (entrada): entrada is [string, File] =>
      entrada[0] !== 'lote' && typeof entrada[1] !== 'string',
  )
  if (arquivos.length !== camposUnicos.size || arquivos.some(([campo]) => !camposUnicos.has(campo))) {
    throw new ImagemInvalida('O formulário contém arquivos ausentes, duplicados ou não referenciados.')
  }

  const totalBytes = arquivos.reduce((total, [, arquivo]) => total + arquivo.size, 0)
  if (totalBytes > TAMANHO_MAXIMO_SYNC_BYTES) {
    throw new TamanhoMidiaExcedido('O lote de mídia deve ter até 4 MiB no total.')
  }

  return lote.map((item) => ({
    clientId: item.clientId,
    modeloId: item.modeloId,
    dados: item.dados,
    capturadoEm: item.capturadoEm,
    fotos: item.fotos.map((foto) => {
      const blob = blobDoCampo(form, foto.campo)
      validarTamanhoFoto(blob.size)
      validarMimeFoto(blob.type)
      return { blob, capturadoEm: foto.capturadoEm }
    }),
    assinatura: item.assinaturaCampo
      ? (() => {
          const blob = blobDoCampo(form, item.assinaturaCampo!)
          validarTamanhoAssinatura(blob.size)
          validarMimeFoto(blob.type || 'image/png')
          return blob
        })()
      : undefined,
  }))
}

export async function POST(req: Request) {
  const resultado = await acessoOuErro(req)
  if ('resposta' in resultado) return resultado.resposta
  const { acesso } = resultado

  let itens: VisitaLocal[]
  try {
    itens = (req.headers.get('content-type') ?? '').includes('multipart/form-data')
      ? await itensDoMultipart(req)
      : await itensDoJson(req)
  } catch (erro) {
    if (erro instanceof TamanhoMidiaExcedido) {
      return Response.json({ erro: erro.message }, { status: 413 })
    }
    return Response.json({ erro: 'Lote de visitas inválido.' }, { status: 400 })
  }

  if (itens.length === 0 || itens.length > 20) {
    return Response.json(
      { erro: 'Envie de 1 a 20 visitas por lote.' },
      { status: 400 },
    )
  }

  let sincronizacao: Awaited<ReturnType<typeof sincronizarLote>>
  try {
    sincronizacao = await sincronizarLote(itens, acesso.empresaId, acesso.usuarioId)
  } catch (erro) {
    if (erro instanceof ModeloNaoEncontrado) {
      return Response.json({ erro: 'Modelo de visita não encontrado.' }, { status: 404 })
    }
    if (erro instanceof SemPermissaoCriarVisita) {
      return Response.json({ erro: erro.message }, { status: 403 })
    }
    if (erro instanceof TamanhoMidiaExcedido) {
      return Response.json({ erro: erro.message }, { status: 413 })
    }
    if (erro instanceof ImagemInvalida) {
      return Response.json({ erro: erro.message }, { status: 400 })
    }
    if (erro instanceof LimiteLaudosPlano) {
      return respostaLimiteLaudos(erro)
    }
    if (erro instanceof RecursoPlanoLimitado) {
      return respostaRecursoPlanoLimitado(erro)
    }
    return Response.json({ erro: 'Falha ao sincronizar o lote de visitas.' }, { status: 502 })
  }

  return Response.json(sincronizacao)
}
