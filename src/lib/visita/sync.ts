import { randomBytes } from 'node:crypto'

import { and, eq } from 'drizzle-orm'

import { db, type Banco } from '../db/client'
import { assinaturas, fotos, visitas } from '../db/schema'
import type { VisitaLocal } from '../offline/queue'
import { registrarEvento } from '../organizacao/eventos'
import { papelDoUsuario } from '../organizacao/service'
import { enfileirarAlertaLaudo } from './alertas'
import { registrarVersao } from './historico'
import { SemPermissaoCriarVisita, validarModeloDaEmpresa } from './service'
import {
  normalizarAssinatura,
  salvarAssinatura,
  salvarFoto,
  validarMimeFoto,
  validarTamanhoAssinatura,
  validarTamanhoFoto,
} from '../storage/client'

export type EntregaSync = { clientId: string; visitaId: string; token: string }

export type ResultadoLote = {
  criadas: number
  duplicadas: number
  entregas: EntregaSync[]
}

/**
 * Cada item roda em uma transação: insert da visita e toda a mídia são
 * atômicos. O servidor valida tamanho, formato real e dimensões antes de
 * persistir fotos/assinaturas; falhas preservam a pendência offline.
 */
export async function sincronizarLote(
  itens: VisitaLocal[],
  empresaId: string,
  autorId?: string | null,
): Promise<ResultadoLote> {
  if (autorId) {
    const papel = await papelDoUsuario(autorId, empresaId)
    if (!papel || papel === 'leitor') throw new SemPermissaoCriarVisita()
  }

  let criadas = 0
  let duplicadas = 0
  const entregas: EntregaSync[] = []

  for (const item of itens) {
    const resultado = await db.transaction(async (tx) => {
      await validarModeloDaEmpresa(item.modeloId, empresaId, tx)
      const token = randomBytes(24).toString('base64url')
      const inseridas = await tx
        .insert(visitas)
        .values({
          empresaId,
          clientId: item.clientId,
          modeloId: item.modeloId ?? null,
          status: 'sincronizada',
          dados: item.dados,
          token,
          criadoPor: autorId ?? null,
          capturadoEm: item.capturadoEm,
        })
        .onConflictDoNothing({ target: [visitas.empresaId, visitas.clientId] })
        .returning()

      if (inseridas.length === 0) {
        const [existente] = await tx
          .select({ id: visitas.id, token: visitas.token, criadoPor: visitas.criadoPor })
          .from(visitas)
          .where(and(eq(visitas.empresaId, empresaId), eq(visitas.clientId, item.clientId)))
          .limit(1)
        // Não entrega o token de um laudo de outro autor; o clientId pode ser
        // conhecido a partir de um DTO lido anteriormente.
        const token =
          !autorId || existente?.criadoPor === autorId ? existente?.token ?? null : null
        return { criou: false, visitaId: existente?.id ?? null, token }
      }

      await salvarMidia(tx, inseridas[0].id, item)
      await registrarVersao(inseridas[0], autorId, tx)
      await registrarEvento(
        {
          empresaId,
          tipo: 'laudo.criado',
          atorId: autorId ?? null,
          entidadeId: inseridas[0].id,
          titulo: `Laudo de ${typeof item.dados.cliente === 'string' ? item.dados.cliente : 'cliente'}`,
          detalhe: `${typeof item.dados.tipo === 'string' ? item.dados.tipo : 'Visita técnica'} · sincronizada`,
        },
        tx,
      )
      await enfileirarAlertaLaudo(inseridas[0], 'criado', tx)
      return { criou: true, visitaId: inseridas[0].id, token }
    })

    if (resultado.criou) criadas++
    else duplicadas++

    if (resultado.visitaId && resultado.token) {
      entregas.push({
        clientId: item.clientId,
        visitaId: resultado.visitaId,
        token: resultado.token,
      })
    }
  }

  return { criadas, duplicadas, entregas }
}

async function salvarMidia(tx: Banco, visitaId: string, item: VisitaLocal): Promise<void> {
  for (const foto of item.fotos) {
    validarTamanhoFoto(foto.blob.size)
    validarMimeFoto(foto.blob.type)
    const buffer = Buffer.from(await foto.blob.arrayBuffer())
    const url = await salvarFoto(visitaId, buffer, foto.blob.type)
    await tx.insert(fotos).values({ visitaId, url, capturadoEm: foto.capturadoEm })
  }

  if (item.assinatura) {
    validarTamanhoAssinatura(item.assinatura.size)
    const mime = item.assinatura.type || 'image/png'
    validarMimeFoto(mime)
    const bytes = Buffer.from(await item.assinatura.arrayBuffer())
    const dataUrl = `data:${mime};base64,${bytes.toString('base64')}`
    const png = await normalizarAssinatura(dataUrl)
    const url = await salvarAssinatura(visitaId, png)
    await tx.insert(assinaturas).values({ visitaId, url })
  }
}
