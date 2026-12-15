'use client'

import { useCallback, useSyncExternalStore } from 'react'

import { useConfiguracao } from '@/components/ProvedorConfiguracao'
import { usePreferencias } from '@/components/ProvedorPreferencias'

import { textoPlanoPermitido } from '@/lib/saas/planos'

import { assinarTextos, textosDoIdioma, versaoTextos } from './textos/indice'
import { ptBR, type ChaveTexto } from './textos/ptbr'

export type Tradutor = (
  chave: ChaveTexto,
  valores?: Record<string, string | number>,
) => string

/** Lê o idioma do provedor. Trocar de idioma muda os textos sem recarregar. */
export function useT(): Tradutor {
  const { preferencias } = usePreferencias()
  const { configuracao } = useConfiguracao()
  // Re-renderiza quando o chunk do idioma escolhido termina de carregar.
  useSyncExternalStore(assinarTextos, versaoTextos, () => 0)
  const textos = textosDoIdioma(preferencias.idioma)

  return useCallback(
    (chave, valores) => {
      const base = textos[chave] ?? ptBR[chave]
      const texto = textoPlanoPermitido(configuracao?.textos?.[chave], base)
      if (!valores) return texto
      return texto.replace(/\{(\w+)\}/g, (_, nome: string) =>
        String(valores[nome] ?? `{${nome}}`),
      )
    },
    [preferencias.idioma, configuracao, textos],
  )
}
