'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

import Icon from '@/components/Icon'
import { useT } from '@/lib/i18n/useT'

/** Rotas públicas não precisam de polling de banco nem da fila offline. */
function rotaPublica(pathname: string | null): boolean {
  if (!pathname) return false
  return (
    pathname === '/apresentacao' ||
    pathname === '/manutencao' ||
    pathname === '/login' ||
    pathname === '/registro' ||
    pathname === '/offline' ||
    pathname === '/em-desenvolvimento' ||
    pathname === '/privacidade' ||
    pathname === '/termos' ||
    pathname === '/cookies' ||
    pathname.startsWith('/documentos') ||
    pathname.startsWith('/m/') ||
    pathname.startsWith('/o/') ||
    pathname.startsWith('/convite') ||
    pathname.startsWith('/verificar-email') ||
    pathname.startsWith('/esqueci-senha') ||
    pathname.startsWith('/redefinir-senha')
  )
}

type Estado = 'verificando' | 'online' | 'offline' | 'sincronizando' | 'sincronizado'

/**
 * Monitor global do banco. Quando o health check falha, o banner avisa que as
 * mudanças ficam locais; ao voltar, dispara a fila offline do IndexedDB.
 */
export default function StatusBanco() {
  const t = useT()
  const pathname = usePathname()
  const [estado, setEstado] = useState<Estado>('verificando')
  const [mensagem, setMensagem] = useState('')
  const [fechado, setFechado] = useState(false)
  const [aviso, setAviso] = useState(false)
  const estadoRef = useRef<Estado>('verificando')
  const sincronizandoRef = useRef(false)
  const autoTentarRef = useRef(true)

  useEffect(() => {
    estadoRef.current = estado
  }, [estado])

  const sincronizar = useCallback(async () => {
    if (sincronizandoRef.current) return
    sincronizandoRef.current = true
    setEstado('sincronizando')

    try {
      const sessao = await fetch('/api/v1/sessao', { cache: 'no-store' })
      if (!sessao.ok) {
        setEstado('online')
        return
      }
      const corpo = (await sessao.json().catch(() => ({}))) as { empresaId?: string }
      if (!corpo.empresaId) {
        setEstado('online')
        return
      }

      // Carrega Dexie/fila offline sob demanda: não vai no bundle inicial de todas as páginas.
      const { sincronizarFila } = await import('@/lib/offline/queue')
      const resultado = await sincronizarFila(corpo.empresaId)
      setMensagem(
        resultado.enviadas > 0
          ? `${resultado.enviadas} laudo(s) sincronizado(s).`
          : t('dbSincronizado'),
      )
      setEstado('sincronizado')
      window.setTimeout(() => setEstado('online'), 5000)
    } catch {
      setEstado('online')
    } finally {
      sincronizandoRef.current = false
    }
  }, [t])

  const verificar = useCallback(async () => {
    if (!autoTentarRef.current) return
    try {
      const resposta = await fetch('/api/health', { cache: 'no-store' })
      const corpo = (await resposta.json().catch(() => ({}))) as { db?: string }
      if (corpo.db === 'up') {
        if (estadoRef.current === 'offline') {
          void sincronizar()
        } else if (estadoRef.current !== 'sincronizando' && estadoRef.current !== 'sincronizado') {
          setEstado('online')
        }
      } else {
        setEstado('offline')
      }
    } catch {
      setEstado('offline')
    }
  }, [sincronizar])

  useEffect(() => {
    if (rotaPublica(pathname)) return
    if (pathname === '/' && document.querySelector('.lp-page')) return
    void verificar()
    const intervalo = window.setInterval(() => {
      void verificar()
    }, 30000)
    const aoVoltar = () => void verificar()
    window.addEventListener('online', aoVoltar)
    return () => {
      window.clearInterval(intervalo)
      window.removeEventListener('online', aoVoltar)
    }
  }, [verificar, pathname])

  if (estado === 'online' || estado === 'verificando') return null

  const offline = estado === 'offline'

  if (offline && fechado && aviso) {
    return (
      <aside className="db-banner is-aviso" role="alert" aria-live="assertive">
        <span className="db-banner-icone">
          <Icon name="refresh-cw" size={18} />
        </span>
        <div className="db-banner-copia">
          <strong>{t('dbOfflineAutoTitulo')}</strong>
          <small>{t('dbOfflineAutoTexto')}</small>
        </div>
        <div className="db-banner-acoes">
          <button type="button" onClick={() => setAviso(false)}>
            {t('dbOfflineIgnorar')}
          </button>
          <button
            type="button"
            onClick={() => {
              autoTentarRef.current = false
              setAviso(false)
            }}
          >
            {t('dbOfflineCancelar')}
          </button>
        </div>
      </aside>
    )
  }

  if (fechado && offline) return null

  return (
    <aside
      className={`db-banner ${offline ? 'is-offline' : 'is-online'}`}
      role="status"
      aria-live="polite"
    >
      <span className="db-banner-icone">
        <Icon name={offline ? 'wifi-off' : 'check-circle'} size={18} />
      </span>
      <div className="db-banner-copia">
        <strong>{offline ? t('dbOfflineTitulo') : t('dbOnlineTitulo')}</strong>
        <small>
          {offline
            ? t('dbOfflineTexto')
            : estado === 'sincronizando'
              ? t('dbOnlineTexto')
              : mensagem || t('dbSincronizado')}
        </small>
      </div>
      {offline ? (
        <Link href="/manutencao" className="db-banner-acao">
          {t('dbOfflineAcao')}
        </Link>
      ) : estado === 'sincronizando' ? (
        <Icon name="loader-circle" size={16} className="auth-loading-icon" />
      ) : null}
      <button
        type="button"
        className="db-banner-fechar"
        aria-label={t('dbOfflineFechar')}
        onClick={() => {
          setFechado(true)
          if (offline) setAviso(true)
        }}
      >
        <Icon name="x" size={16} />
      </button>
    </aside>
  )
}
