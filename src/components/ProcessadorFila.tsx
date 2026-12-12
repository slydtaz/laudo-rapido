'use client'

import { useEffect } from 'react'

import { useToast } from '@/components/ToastProvider'
import { processarFila, tamanhoFila } from '@/lib/fila/acoes'
import { useT } from '@/lib/i18n/useT'

/**
 * Processa a fila local em segundo plano. Fica montado no shell do app para
 * que qualquer ação enfileirada (comentário, ajuste) saia quando a rede volta,
 * sem prender o clique do usuário.
 */
export default function ProcessadorFila() {
  const { avisar } = useToast()
  const t = useT()

  useEffect(() => {
    let vivo = true

    const rodar = async () => {
      if (!navigator.onLine || tamanhoFila() === 0) return
      const resultado = await processarFila()
      if (vivo && resultado.enviadas > 0) avisar(t('filaSincronizada'))
    }

    void rodar()
    const intervalo = window.setInterval(() => void rodar(), 30_000)
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') void rodar()
    }

    window.addEventListener('online', rodar)
    window.addEventListener('fila:alterada', rodar)
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      vivo = false
      window.clearInterval(intervalo)
      window.removeEventListener('online', rodar)
      window.removeEventListener('fila:alterada', rodar)
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }, [avisar, t])

  return null
}
