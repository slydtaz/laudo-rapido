import { MODELOS_PRONTOS_SAUDE } from './prontos-saude'
import { MODELOS_PRONTOS_SERVICOS } from './prontos-servicos'
import { MODELOS_PRONTOS_TECNICOS } from './prontos-tecnicos'
import type { ModeloPronto } from './tipos'

export type { ModeloPronto }

/** Biblioteca de modelos prontos que o usuário pode salvar na própria conta. */
export const MODELOS_PRONTOS: ModeloPronto[] = [
  ...MODELOS_PRONTOS_TECNICOS,
  ...MODELOS_PRONTOS_SAUDE,
  ...MODELOS_PRONTOS_SERVICOS,
]

export const CATEGORIAS_MODELOS_PRONTOS = ['Técnico', 'Saúde', 'Serviços'] as const
