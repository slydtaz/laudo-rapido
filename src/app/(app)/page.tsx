'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'

import Skeleton from '@/components/Skeleton'
import { usePreferencias } from '@/components/ProvedorPreferencias'
import type { Idioma } from '@/lib/config/preferencias'
import { useT } from '@/lib/i18n/useT'
import { entregasSalvas, pendenciasRestantes } from '@/lib/offline/queue'

type EstadoResumo = 'carregando' | 'pronto' | 'erro'
type ResumoLocal = { pendentes: number; entregues: number }

const LOCAIS: Record<Idioma, string> = {
  ptBR: 'pt-BR',
  en: 'en',
  es: 'es',
  fr: 'fr',
  de: 'de',
}

function Icone({
  tipo,
  size = 20,
}: {
  tipo: 'visitas' | 'historico' | 'configuracoes' | 'planos' | 'pendentes' | 'entregues'
  size?: number
}) {
  const comum = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  }

  switch (tipo) {
    case 'visitas':
      return <svg {...comum}><path d="M7 3.8h7l4 4V20a1.2 1.2 0 0 1-1.2 1.2H7.2A1.2 1.2 0 0 1 6 20V5a1.2 1.2 0 0 1 1-1.2Z" /><path d="M14 4v4h4M9 14l2 2 4-4" /></svg>
    case 'historico':
      return <svg {...comum}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
    case 'configuracoes':
      return <svg {...comum}><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
    case 'planos':
      return <svg {...comum}><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.8 7.5 4.3 7.5-4.3M12 12.1V21" /></svg>
    case 'pendentes':
      return <svg {...comum}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
    case 'entregues':
      return <svg {...comum}><path d="m5 12 4.5 4.5L19 7" /></svg>
  }
}

export default function HomePage() {
  const t = useT()
  const { preferencias } = usePreferencias()
  const [online, setOnline] = useState(true)
  const [dataAtual, setDataAtual] = useState<Date | null>(null)
  const [nomeTecnico, setNomeTecnico] = useState('')
  const [resumo, setResumo] = useState<ResumoLocal>({ pendentes: 0, entregues: 0 })
  const [estadoResumo, setEstadoResumo] = useState<EstadoResumo>('carregando')
  const [tentativa, setTentativa] = useState(0)

  const locale = LOCAIS[preferencias.idioma]
  const dataFormatada = useMemo(
    () => dataAtual ? new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(dataAtual) : '',
    [dataAtual, locale],
  )

  useEffect(() => {
    setDataAtual(new Date())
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
    setEstadoResumo('carregando')

    void (async () => {
      try {
        const respostaSessao = await fetch('/api/v1/sessao')
        if (!respostaSessao.ok) throw new Error('A sessão não pôde ser consultada.')
        const sessao = (await respostaSessao.json()) as { empresaId?: string }
        if (!sessao.empresaId) throw new Error('A sessão não retornou uma empresa válida.')

        const perfilPromise = fetch('/api/v1/conta')
          .then(async (resposta) => {
            if (!resposta.ok) return ''
            const perfil = (await resposta.json()) as { nome?: unknown }
            return typeof perfil.nome === 'string' ? perfil.nome.trim() : ''
          })
          .catch(() => '')

        const [pendentes, entregas, nome] = await Promise.all([
          pendenciasRestantes(sessao.empresaId),
          entregasSalvas(sessao.empresaId),
          perfilPromise,
        ])

        if (!ativo) return
        setResumo({ pendentes, entregues: entregas.length })
        setNomeTecnico(nome)
        setEstadoResumo('pronto')
      } catch {
        if (ativo) setEstadoResumo('erro')
      }
    })()

    return () => {
      ativo = false
    }
  }, [tentativa])

  const primeiroNome = nomeTecnico.split(/\s+/).filter(Boolean)[0]
  const titulo = primeiroNome
    ? t('homeSaudacao', { nome: primeiroNome })
    : t('homeTitulo')

  return (
    <main className="home-dashboard" aria-busy={estadoResumo === 'carregando'}>
      <header className="home-dashboard-heading">
        <div className="home-dashboard-heading-copy">
          <p className="eyebrow">{dataFormatada || t('homeEyebrow')}</p>
          <h1>{titulo}</h1>
          <p className="home-dashboard-subtitle">{t('homeSubtitulo')}</p>
        </div>
        <div
          className={online ? 'home-connection is-online' : 'home-connection is-offline'}
          role="status"
        >
          <span className="status-dot" aria-hidden="true" />
          <span>{online ? t('homeOnline') : t('homeOffline')}</span>
        </div>
      </header>

      <section className="home-hero-panel" aria-labelledby="home-hero-title">
        <div className="home-hero-copy">
          <p className="home-section-kicker">{t('homeEyebrow')}</p>
          <h2 id="home-hero-title">{t('homeTitulo')}</h2>
          <p>{t('homeSubtitulo')}</p>
          <span className="home-hero-footnote">
            <Icone tipo="visitas" size={15} />
            {t('homeResumoLocal')}
          </span>
        </div>
        <Link href="/visitas/nova" className="btn btn-primary home-hero-action">
          {t('homeAcao')}
          <span aria-hidden="true">→</span>
        </Link>
      </section>

      <section className="home-summary-section" aria-labelledby="home-summary-title">
        <div className="home-section-heading">
          <div>
            <h2 id="home-summary-title">{t('homeResumo')}</h2>
            <p>{t('homeResumoLocal')}</p>
          </div>
          <Link href="/visitas" className="home-section-link">
            {t('historicoHome')}
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        {estadoResumo === 'carregando' ? (
          <div className="home-metric-grid" aria-label={t('carregando')}>
            {[0, 1].map((item) => (
              <section className="home-metric-card" key={item}>
                <Skeleton linhas={2} />
              </section>
            ))}
          </div>
        ) : estadoResumo === 'erro' ? (
          <section className="home-summary-error" role="alert">
            <div>
              <strong>{t('homeResumoErro')}</strong>
              <p>{t('homeResumoLocal')}</p>
            </div>
            <button
              type="button"
              className="btn btn-soft"
              onClick={() => setTentativa((atual) => atual + 1)}
            >
              {t('homeResumoTentar')}
            </button>
          </section>
        ) : (
          <div className="home-metric-grid">
            <article className="home-metric-card">
              <span className="home-metric-icon is-pending"><Icone tipo="pendentes" /></span>
              <div className="home-metric-copy">
                <strong>{new Intl.NumberFormat(locale).format(resumo.pendentes)}</strong>
                <span>{t('homePendentes')}</span>
              </div>
            </article>
            <article className="home-metric-card">
              <span className="home-metric-icon is-delivered"><Icone tipo="entregues" /></span>
              <div className="home-metric-copy">
                <strong>{new Intl.NumberFormat(locale).format(resumo.entregues)}</strong>
                <span>{t('homeEntregas')}</span>
              </div>
            </article>
          </div>
        )}
      </section>

      <section className="home-shortcuts-section" aria-labelledby="home-shortcuts-title">
        <div className="home-section-heading">
          <div>
            <h2 id="home-shortcuts-title">{t('homeMaisTarde')}</h2>
          </div>
        </div>
        <div className="home-shortcuts-grid">
          <Link href="/visitas" className="home-shortcut-card">
            <span className="home-shortcut-icon"><Icone tipo="historico" /></span>
            <span className="home-shortcut-title">{t('historicoHome')}</span>
            <span className="home-shortcut-description">{t('historicoHomeDica')}</span>
            <span className="home-shortcut-arrow" aria-hidden="true">↗</span>
          </Link>
          <Link href="/configuracoes" className="home-shortcut-card">
            <span className="home-shortcut-icon"><Icone tipo="configuracoes" /></span>
            <span className="home-shortcut-title">{t('configuracoes')}</span>
            <span className="home-shortcut-description">{t('configSubtitulo')}</span>
            <span className="home-shortcut-arrow" aria-hidden="true">↗</span>
          </Link>
          <Link href="/planos" className="home-shortcut-card">
            <span className="home-shortcut-icon"><Icone tipo="planos" /></span>
            <span className="home-shortcut-title">{t('planos')}</span>
            <span className="home-shortcut-description">{t('planosSubtitulo')}</span>
            <span className="home-shortcut-arrow" aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
    </main>
  )
}
