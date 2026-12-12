'use client'

import { useCallback, useEffect, useState } from 'react'

export type PastaHistorico = {
  id: string
  nome: string
  parentId: string | null
  escopo: string
}

export function usePastas() {
  const [pastas, setPastas] = useState<PastaHistorico[]>([])
  const [carregando, setCarregando] = useState(true)
  const [falhou, setFalhou] = useState(false)
  const [tentativa, setTentativa] = useState(0)

  const carregar = useCallback(async (signal: AbortSignal) => {
    try {
      const resposta = await fetch('/api/v1/pastas', { signal })
      if (!resposta.ok) throw new Error('pastas indisponíveis')
      const corpo = (await resposta.json()) as { pastas?: PastaHistorico[] }
      setPastas(Array.isArray(corpo.pastas) ? corpo.pastas : [])
      setFalhou(false)
    } catch (erro) {
      if ((erro as Error).name === 'AbortError' || signal.aborted) return
      setFalhou(true)
    } finally {
      if (!signal.aborted) setCarregando(false)
    }
  }, [])

  useEffect(() => {
    const controle = new AbortController()
    setCarregando(true)
    void carregar(controle.signal)
    return () => controle.abort()
  }, [carregar, tentativa])

  const recarregar = useCallback(() => setTentativa((atual) => atual + 1), [])

  return { pastas, carregando, falhou, recarregar }
}
