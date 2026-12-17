import { z } from 'zod'

import { ptBR } from '../i18n/textos/ptbr'
import { IDS_PLANO_CONFIG } from './modelo'

const chavesTexto = new Set<string>(Object.keys(ptBR))

const planoConfigSchema = z.object({
  id: z.enum(IDS_PLANO_CONFIG),
  nome: z.string(),
  preco: z.string(),
  dica: z.string(),
  itens: z.string(),
})

/**
 * Contrato da API de configuração (validação no servidor): textos só com
 * chaves do dicionário e planos só com os quatro ids editáveis. Fica fora de
 * `modelo.ts` para o cliente importar tipos/padrão sem levar `zod` ao bundle.
 */
export const configuracaoSchema = z
  .object({
    versao: z.number().int(),
    textos: z.record(z.string(), z.string()),
    planos: z.array(planoConfigSchema),
  })
  .superRefine((valor, ctx) => {
    for (const chave of Object.keys(valor.textos)) {
      if (!chavesTexto.has(chave)) {
        ctx.addIssue({
          code: 'custom',
          path: ['textos', chave],
          message: `Chave de texto desconhecida: ${chave}`,
        })
      }
    }
    // Redundante com z.enum, mas explicita o contrato dos ids no superRefine.
    for (const plano of valor.planos) {
      if (!IDS_PLANO_CONFIG.includes(plano.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['planos', plano.id],
          message: `Id de plano desconhecido: ${plano.id}`,
        })
      }
    }
  })
