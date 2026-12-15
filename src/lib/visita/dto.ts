import { z } from 'zod'

import type { Visita } from '../db/schema'
import { TIPOS_CAMPO_MODELO } from '../modelos/tipos'

export const campoExtraLaudoSchema = z
  .object({
    id: z.number().int().min(0),
    rotulo: z.string().trim().min(1).max(160),
    tipo: z.enum(TIPOS_CAMPO_MODELO),
    valor: z.union([z.string().max(5000), z.number().finite(), z.boolean(), z.null()]),
  })
  .strict()

export const dadosVisitaSchema = z
  .object({
    cliente: z.string().min(1).max(200),
    tipo: z.string().min(1).max(120),
    observacoes: z.string().max(2000),
    camposExtras: z.array(campoExtraLaudoSchema).max(100).optional(),
  })
  .strict()

/**
 * Contrato de entrada compartilhado pelas rotas de visita e sincronização.
 * `clientId` é um UUIDv4 gerado no cliente: é a única chave de idempotência.
 */
export const criarVisitaSchema = z
  .object({
    clientId: z.uuid(),
    // UUID de modelo da organização ou `pronto:<id>` da biblioteca oficial.
    modeloId: z
      .union([z.uuid(), z.string().regex(/^pronto:[a-z0-9-]{1,120}$/)])
      .optional(),
    // `strict()` também aqui: um `assinatura` dentro de dados não é campo
    // da visita e deve ser rejeitado, não silenciosamente descartado.
    dados: dadosVisitaSchema,
    // Aceita tanto um Date (serviço) quanto uma string ISO (corpo JSON da rota).
    capturadoEm: z.coerce.date(),
  })
  .strict()

export type CriarVisita = z.infer<typeof criarVisitaSchema>

/**
 * Serialização para JSON: datas viram ISO 8601. `empresaId` fica de fora
 * porque o tenant é implícito na sessão autenticada (RF-08).
 */
export function visitaDto(visita: Visita) {
  return {
    id: visita.id,
    clientId: visita.clientId,
    modeloId: visita.modeloId,
    status: visita.status,
    dados: visita.dados,
    token: visita.token,
    pastaId: visita.pastaId,
    capturadoEm: visita.capturadoEm.toISOString(),
    criadoEm: visita.criadoEm?.toISOString() ?? null,
  }
}
