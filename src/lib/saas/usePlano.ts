'use client'

import { useCallback, useEffect, useState } from 'react'

import type { RespostaPlano } from './anuncios-tipos'

/**
 * Plano + anúncios da organização. Uma requisição por página; erro mantém o
 * estado `erro` e o componente não exibe anúncio (protege assinantes).
 *
 * A promessa é construída com `Promise.resolve().then(...)` para tolerar
 * ambientes de teste que substituem `fetch` por um mock síncrono.
 */
export function usePlano() {
  const [dados, setDados] = useState<RespostaPlano | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const [versao, setVersao] = useState(0)

  const recarregar = useCallback(() => {
    setVersao((atual) => atual + 1)
  }, [])

  useEffect(() => {
    let vivo = true
    const controller = new AbortController()

    Promise.resolve()
      .then(() => {
        if (typeof fetch !== 'function') throw new Error('fetch indisponível')
        return fetch('/api/v1/plano', {
          signal: controller.signal,
          headers: { accept: 'application/json' },
        })
      })
      .then((resposta) => {
        if (!resposta || !resposta.ok) throw new Error('plano indisponível')
        return resposta.json() as Promise<RespostaPlano | null>
      })
      .then((resposta) => {
        if (
          !resposta ||
          typeof resposta.plano !== 'object' ||
          resposta.plano === null ||
          typeof resposta.plano.id !== 'string' ||
          typeof resposta.plano.recursos !== 'object' ||
          resposta.plano.recursos === null ||
          typeof resposta.plano.recursos.anuncios !== 'boolean'
        ) {
          throw new Error('resposta de plano inválida')
        }
        if (!vivo) return
        setDados(resposta)
        setErro(false)
      })
      .catch((falha: unknown) => {
        if (!vivo) return
        if (falha instanceof DOMException && falha.name === 'AbortError') return
        setErro(true)
      })
      .finally(() => {
        if (vivo) setCarregando(false)
      })

    return () => {
      vivo = false
      controller.abort()
    }
  }, [versao])

  return { dados, carregando, erro, recarregar }
}
