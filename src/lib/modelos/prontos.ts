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

/**
 * Modelos prontos não são copiados para o banco no plano Gratuito: o cliente
 * envia `pronto:<id>` e o servidor valida contra a biblioteca oficial. Assim
 * o usuário usa os modelos pré-disponíveis sem ganhar um modelo personalizado.
 */
export const PREFIXO_MODELO_PRONTO = 'pronto:'

export function idModeloPronto(id: string): string {
  return `${PREFIXO_MODELO_PRONTO}${id}`
}

export function ehIdModeloPronto(valor: string | null | undefined): valor is string {
  return typeof valor === 'string' && valor.startsWith(PREFIXO_MODELO_PRONTO)
}

export function modeloProntoPorId(valor: string): ModeloPronto | null {
  const id = ehIdModeloPronto(valor) ? valor.slice(PREFIXO_MODELO_PRONTO.length) : valor
  return MODELOS_PRONTOS.find((modelo) => modelo.id === id) ?? null
}
