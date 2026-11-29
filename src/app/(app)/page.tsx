'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { useT } from '@/lib/i18n/useT'
import { entregasSalvas, pendenciasRestantes } from '@/lib/offline/queue'

export default function HomePage() {
  const t = useT()
  const [online, setOnline] = useState(true)
  const [resumo, setResumo] = useState({ pendentes: 0, entregues: 0 })

  useEffect(() => {
    const atualizar = () => setOnline(navigator.onLine)
    atualizar()
    window.addEventListener('online', atualizar)
    window.addEventListener('offline', atualizar)
    return () => {
      window.removeEventListener('online', atualizar)
      window.removeEventListener('offline', atualizar)
    }
  }, [])

  useEffect(() => {
    let ativo = true

    void (async () => {
      try {
        const resposta = await fetch('/api/v1/sessao')
        if (!resposta.ok) return
        const { empresaId } = (await resposta.json()) as { empresaId?: string }
        if (!empresaId || !ativo) return

        const [pendentes, entregas] = await Promise.all([
          pendenciasRestantes(empresaId),
          entregasSalvas(empresaId),
        ])
        if (ativo) setResumo({ pendentes, entregues: entregas.length })
      } catch {
        // Sem sessão ou sem IndexedDB, o resumo permanece em zero.
      }
    })()

    return () => {
      ativo = false
    }
  }, [])

  return (
    <main className="space-y-6 sm:space-y-8">
      <section className="card home-hero reveal p-6 sm:p-10">
        <div className="home-hero-status mb-5 flex justify-end">
          <span className="chip max-w-full text-right">
            <span aria-hidden="true" className={`status-dot ${online ? 'online' : 'offline'}`} />
            <span className="truncate">{online ? t('homeOnline') : t('homeOffline')}</span>
          </span>
        </div>
        <h1 className="max-w-xl">{t('homeTitulo')}</h1>
        <p className="reveal-2 mt-4 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
          {t('homeSubtitulo')}
        </p>
        <Link href="/visitas/nova" className="btn btn-primary reveal-3 mt-8">
          {t('homeAcao')}
          <span aria-hidden="true">→</span>
        </Link>
      </section>

      <section className="home-summary space-y-3" aria-label={t('homeResumo')}>
        <h2 className="reveal-2 text-sm font-medium text-muted">{t('homeResumo')}</h2>
        <div className="home-summary-panel card reveal-3 grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
          <div className="home-summary-item">
            <span className="home-stat-value grid size-12 shrink-0 place-items-center rounded-xl font-display text-2xl font-semibold text-accent">
              {resumo.pendentes}
            </span>
            <p className="text-sm leading-snug text-muted">{t('homePendentes')}</p>
          </div>
          <div className="home-summary-item">
            <span className="home-stat-value grid size-12 shrink-0 place-items-center rounded-xl font-display text-2xl font-semibold text-success">
              {resumo.entregues}
            </span>
            <p className="text-sm leading-snug text-muted">{t('homeEntregas')}</p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="reveal-2 text-sm font-medium text-muted">{t('homeMaisTarde')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Link href="/configuracoes" className="card card-lift home-shortcut reveal-3 block p-6">
            <span
              aria-hidden="true"
              className="home-shortcut-icon mb-4 grid place-items-center text-brand-strong"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
            </span>
            <h3>{t('configuracoes')}</h3>
            <p className="mt-1 text-sm text-muted">{t('configSubtitulo')}</p>
          </Link>
          <Link href="/visitas" className="card card-lift home-shortcut reveal-3 block p-6">
            <span
              aria-hidden="true"
              className="home-shortcut-icon mb-4 grid place-items-center text-brand-strong"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
            </span>
            <h3>{t('historicoHome')}</h3>
            <p className="mt-1 text-sm text-muted">{t('historicoHomeDica')}</p>
          </Link>
          <Link href="/planos" className="card card-lift home-shortcut reveal-4 block p-6">
            <span
              aria-hidden="true"
              className="home-shortcut-icon mb-4 grid place-items-center text-brand-strong"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.8 7.5 4.3 7.5-4.3M12 12.1V21" /></svg>
            </span>
            <h3>{t('planos')}</h3>
            <p className="mt-1 text-sm text-muted">{t('planosSubtitulo')}</p>
          </Link>
        </div>
      </section>
    </main>
  )
}
