'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

import { usePreferencias } from '@/components/ProvedorPreferencias'
import { useT } from '@/lib/i18n/useT'
import { entregasSalvas, pendenciasRestantes } from '@/lib/offline/queue'

type EstadoResumo = 'carregando' | 'pronto' | 'erro'

const LOCALES: Record<string, string> = {
  ptBR: 'pt-BR',
  en: 'en-US',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
}

function IconeResumo({ tipo }: { tipo: 'pendentes' | 'entregues' }) {
  const props = {
    width: 19,
    height: 19,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  }

  if (tipo === 'pendentes') {
    return <svg {...props}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
  }

  return <svg {...props}><path d="M20 7 10 17l-5-5" /><path d="M12 3a9 9 0 1 0 9 9" /></svg>
}

export default function HomePage() {
  const t = useT()
  const { preferencias } = usePreferencias()
  const [online, setOnline] = useState(true)
  const [resumo, setResumo] = useState({ pendentes: 0, entregues: 0 })
  const [estadoResumo, setEstadoResumo] = useState<EstadoResumo>('carregando')

  const carregarResumo = useCallback(async () => {
    setEstadoResumo('carregando')

    try {
      const resposta = await fetch('/api/v1/sessao')
      if (!resposta.ok) throw new Error('Não foi possível validar a sessão atual.')

      const sessao = (await resposta.json()) as { empresaId?: unknown }
      if (typeof sessao.empresaId !== 'string' || !sessao.empresaId.trim()) {
        throw new Error('A sessão não informou uma empresa válida.')
      }

      const empresaId = sessao.empresaId.trim()
      const [pendentes, entregas] = await Promise.all([
        pendenciasRestantes(empresaId),
        entregasSalvas(empresaId),
      ])

      setResumo({ pendentes, entregues: entregas.length })
      setEstadoResumo('pronto')
    } catch {
      // Sem tenant verificável ou sem IndexedDB, não apresentamos zeros falsos.
      setEstadoResumo('erro')
    }
  }, [])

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
    void carregarResumo()
  }, [carregarResumo])

  const locale = LOCALES[preferencias.idioma] ?? 'pt-BR'
  const formatarNumero = (valor: number) => new Intl.NumberFormat(locale).format(valor)

  return (
    <main className="home-dashboard space-y-7 sm:space-y-9">
      <section className="card home-hero reveal">
        <div className="home-hero-top">
          <p className="eyebrow">{t('homeEyebrow')}</p>
          <span className="chip home-connection-chip">
            <span aria-hidden="true" className={`status-dot ${online ? 'online' : 'offline'}`} />
            <span>{online ? t('homeOnline') : t('homeOffline')}</span>
          </span>
        </div>

        <div className="home-hero-content">
          <div className="home-hero-copy">
            <h1>{t('homeTitulo')}</h1>
            <p>{t('homeSubtitulo')}</p>
          </div>
          <Link href="/visitas/nova" className="btn btn-primary home-primary-action">
            {t('homeAcao')}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <section
        className="home-summary space-y-4"
        aria-label={t('homeResumo')}
        aria-busy={estadoResumo === 'carregando'}
      >
        <div className="home-section-heading">
          <div>
            <h2>{t('homeResumo')}</h2>
            <p>{t('homeResumoDescricao')}</p>
          </div>
        </div>

        {estadoResumo === 'carregando' && (
          <div
            className="home-summary-grid"
            role="status"
            aria-label={t('homeResumoCarregando')}
            aria-busy="true"
          >
            {[0, 1].map((item) => (
              <div key={item} className="card home-metric home-metric-skeleton" aria-hidden="true">
                <span className="skeleton h-4 w-36" />
                <span className="skeleton mt-5 h-9 w-20" />
                <span className="skeleton mt-3 h-3 w-28" />
              </div>
            ))}
          </div>
        )}

        {estadoResumo === 'erro' && (
          <div className="card home-summary-error" role="status">
            <span className="home-summary-error-icon" aria-hidden="true">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3 2.8 19h18.4L12 3Z" />
                <path d="M12 9v4m0 3h.01" />
              </svg>
            </span>
            <div className="home-summary-error-copy">
              <p className="font-semibold">{t('homeResumoErro')}</p>
              <p>{t('homeResumoErroDica')}</p>
            </div>
            <button type="button" className="btn btn-ghost home-retry-button" onClick={() => void carregarResumo()}>
              {t('homeTentarNovamente')}
            </button>
          </div>
        )}

        {estadoResumo === 'pronto' && (
          <div className="home-summary-grid">
            <article className="card home-metric home-metric-pending">
              <div className="home-metric-heading">
                <span className="home-metric-icon" aria-hidden="true">
                  <IconeResumo tipo="pendentes" />
                </span>
                <h3>{t('homePendentes')}</h3>
              </div>
              <p className="home-metric-value tabular-nums">{formatarNumero(resumo.pendentes)}</p>
            </article>

            <article className="card home-metric home-metric-delivered">
              <div className="home-metric-heading">
                <span className="home-metric-icon" aria-hidden="true">
                  <IconeResumo tipo="entregues" />
                </span>
                <h3>{t('homeEntregas')}</h3>
              </div>
              <p className="home-metric-value tabular-nums">{formatarNumero(resumo.entregues)}</p>
            </article>
          </div>
        )}
      </section>
    </main>
  )
}
