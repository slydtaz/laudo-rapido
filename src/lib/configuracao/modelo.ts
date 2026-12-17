import type { ChaveTexto } from '../i18n/textos/ptbr'

export type PlanoConfig = {
  id: 'planoGratuito' | 'planoPro' | 'planoEquipe' | 'planoEmpresas'
  nome: string
  preco: string
  dica: string
  itens: string
}

export type Configuracao = {
  versao: number
  textos: Partial<Record<ChaveTexto, string>>
  planos: PlanoConfig[]
}

/** Ids do catálogo editável — distintos de `IdPlano` (catálogo de domínio). */
export const IDS_PLANO_CONFIG = [
  'planoGratuito',
  'planoPro',
  'planoEquipe',
  'planoEmpresas',
] as const satisfies readonly PlanoConfig['id'][]

/** Cada leitura devolve um objeto novo: nenhum chamador pode mutar o padrão. */
export function configuracaoPadrao(): Configuracao {
  return { versao: 1, textos: {}, planos: [] }
}
