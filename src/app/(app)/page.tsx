'use client'

import Link from 'next/link'
import Icon, { type IconName } from '@/components/Icon'
import { useEffect, useMemo, useState } from 'react'

import AdminEntryCard from '@/components/AdminEntryCard'
import Skeleton from '@/components/Skeleton'
import { usePreferencias } from '@/components/ProvedorPreferencias'
import type { Idioma } from '@/lib/config/preferencias'
import { useT } from '@/lib/i18n/useT'

type EstadoResumo = 'carregando' | 'pronto' | 'erro'
type ResumoLocal = { pendentes: number; entregues: number }

const LOCAIS: Record<Idioma, string> = {
  ptBR: 'pt-BR',
  en: 'en',
  es: 'es',
  fr: 'fr',
  de: 'de',
}

const ICONES_HOME: Record<'visitas' | 'pendentes' | 'entregues', IconName> = {
  visitas: 'file-check',
  pendentes: 'clock-3',
  entregues: 'check-circle',
}

function Icone({ tipo, size = 20 }: { tipo: keyof typeof ICONES_HOME; size?: number }) {
  return <Icon name={ICONES_HOME[tipo]} size={size} />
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

        // Dexie/fila offline só depois da sessão: tira ~30 kB (gzip) do JS inicial.
        const filaPromise = import('@/lib/offline/queue')
        const [pendentes, entregas, nome] = await Promise.all([
          filaPromise.then(({ pendenciasRestantes }) => pendenciasRestantes(sessao.empresaId!)),
          filaPromise.then(({ entregasSalvas }) => entregasSalvas(sessao.empresaId!)),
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
          <Icon name="arrow-right" size={16} />
        </Link>
      </section>

      <AdminEntryCard />

      <section className="home-summary-section" aria-labelledby="home-summary-title">
        <div className="home-section-heading">
          <div>
            <h2 id="home-summary-title">{t('homeResumo')}</h2>
            <p>{t('homeResumoLocal')}</p>
          </div>
          <Link href="/visitas" className="home-section-link">
            {t('historicoHome')}
            <Icon name="arrow-right" size={16} />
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

      <section className="home-quick-section" aria-labelledby="home-quick-title">
        <div className="home-section-heading">
          <div>
            <h2 id="home-quick-title">{t('homeAtalhos')}</h2>
            <p>{t('homeAtalhosDica')}</p>
          </div>
        </div>
        <div className="home-quick-grid">
          <Link href="/visitas/nova" className="home-quick-card">
            <span className="home-quick-icon"><Icon name="plus" size={18} /></span>
            <span className="home-quick-copy">
              <strong>{t('homeAcao')}</strong>
              <small>{t('homeAtalhoNovaDica')}</small>
            </span>
            <Icon name="arrow-right" size={16} className="home-quick-arrow" />
          </Link>
          <Link href="/visitas" className="home-quick-card">
            <span className="home-quick-icon"><Icon name="history" size={18} /></span>
            <span className="home-quick-copy">
              <strong>{t('historicoHome')}</strong>
              <small>{t('homeAtalhoLaudosDica')}</small>
            </span>
            <Icon name="arrow-right" size={16} className="home-quick-arrow" />
          </Link>
          <Link href="/organizacao" className="home-quick-card">
            <span className="home-quick-icon"><Icon name="users" size={18} /></span>
            <span className="home-quick-copy">
              <strong>{t('navVisaoGeral')}</strong>
              <small>{t('homeAtalhoOrganizacaoDica')}</small>
            </span>
            <Icon name="arrow-right" size={16} className="home-quick-arrow" />
          </Link>
        </div>
      </section>
    </main>
  )
}
