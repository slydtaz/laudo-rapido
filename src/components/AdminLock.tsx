'use client'

import { useEffect } from 'react'

/**
 * Painel é de uso exclusivo enquanto a aba está ativa. Ao trocar de aba ou
 * minimizar, a sessão é apagada no servidor; ao voltar, cai para a home e
 * precisa entrar de novo. Fechar o navegador também apaga (cookie de sessão).
 */
export default function AdminLock() {
  useEffect(() => {
    let bloqueado = false
    let armado = document.visibilityState === 'visible'

    function aoMudar() {
      if (document.visibilityState === 'hidden') {
        if (!armado) return
        bloqueado = true
        try {
          navigator.sendBeacon?.('/api/v1/admin/auth/lock')
        } catch {
          // segue para o fetch
        }
        try {
          void fetch('/api/v1/admin/auth/lock', { method: 'POST', keepalive: true })
        } catch {
          // Se o envio falhar, o middleware ainda apaga o cookie ao sair do admin.
        }
      } else {
        armado = true
        if (bloqueado) window.location.assign('/')
      }
    }

    document.addEventListener('visibilitychange', aoMudar)
    return () => document.removeEventListener('visibilitychange', aoMudar)
  }, [])

  return null
}
