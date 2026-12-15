import type { Idioma } from '@/lib/config/preferencias'

import { ptBR, type DicionarioTextos } from './ptbr'

/**
 * Dicionários sob demanda: o ptBR vai no bundle inicial; en/es/fr/de viram
 * chunks separados carregados só quando o idioma é escolhido. Antes, os cinco
 * dicionários iam juntos para todas as rotas que usavam `useT`.
 */
const cache: Partial<Record<Idioma, DicionarioTextos>> = { ptBR }
const emAndamento = new Map<Idioma, Promise<void>>()
const ouvintes = new Set<() => void>()
let versao = 0

function notificar(): void {
  versao += 1
  for (const ouvinte of ouvintes) ouvinte()
}

export function textosDoIdioma(idioma: Idioma): DicionarioTextos {
  return cache[idioma] ?? ptBR
}

export function assinarTextos(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}

export function versaoTextos(): number {
  return versao
}

export function carregarTextos(idioma: Idioma): Promise<void> {
  if (idioma === 'ptBR' || cache[idioma]) return Promise.resolve()
  const existente = emAndamento.get(idioma)
  if (existente) return existente

  const promessa = (async () => {
    try {
      switch (idioma) {
        case 'en':
          cache.en = (await import('./en')).en
          break
        case 'es':
          cache.es = (await import('./es')).es
          break
        case 'fr':
          cache.fr = (await import('./fr')).fr
          break
        case 'de':
          cache.de = (await import('./de')).de
          break
        default:
          return
      }
      notificar()
    } catch {
      // Falha de rede no chunk: mantém o fallback ptBR sem quebrar a tela.
    }
  })().finally(() => {
    emAndamento.delete(idioma)
  })

  emAndamento.set(idioma, promessa)
  return promessa
}
