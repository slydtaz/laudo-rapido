'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

import Skeleton from '@/components/Skeleton'
import { useToast } from '@/components/ToastProvider'
import { usePreferencias } from '@/components/ProvedorPreferencias'
import type { Idioma } from '@/lib/config/preferencias'
import { useT, type Tradutor } from '@/lib/i18n/useT'
import { executarOtimista } from '@/lib/ui/acao-otimista'
import { filtrarVisitas, type StatusHistorico, type VisitaHistorico } from '@/lib/visita/filtro'
import { useVisitas } from '@/lib/visita/useVisitas'

const LOCAIS: Record<Idioma, string> = {
  ptBR: 'pt-BR',
  en: 'en',
  es: 'es',
  fr: 'fr',
  de: 'de',
}

const FILTROS: StatusHistorico[] = ['todos', 'sincronizada', 'entregue', 'rascunho']

function rotuloStatus(status: string, t: Tradutor): string {
  if (status === 'entregue') return t('historicoEntregue')
  if (status === 'rascunho') return t('historicoRascunho')
  return t('historicoSincronizada')
}

function classeStatus(status: string): string {
  if (status === 'entregue') return 'history-status is-delivered'
  if (status === 'rascunho') return 'history-status is-draft'
  return 'history-status is-synced'
}

function textoCampo(valor: unknown): string {
  return typeof valor === 'string' && valor.trim() ? valor : ''
}

function IconeRelatorio() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 3.8h7l4 4V20a1.2 1.2 0 0 1-1.2 1.2H7.2A1.2 1.2 0 0 1 6 20V5a1.2 1.2 0 0 1 1-1.2Z" />
      <path d="M14 4v4h4M9 13h6M9 16.5h6" />
    </svg>
  )
}

function IconeAcao({ tipo }: { tipo: 'abrir' | 'pdf' | 'copiar' }) {
  const comum = {
    width: 16,
    height: 16,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  }
  if (tipo === 'abrir') {
    return <svg {...comum}><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" /></svg>
  }
  if (tipo === 'pdf') {
    return <svg {...comum}><path d="M12 3v12m-4-4 4 4 4-4" /><path d="M5 17v3h14v-3" /></svg>
  }
  return <svg {...comum}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></svg>
}

export default function HistoricoPage() {
  const t = useT()
  const { avisar } = useToast()
  const { preferencias } = usePreferencias()
  const { visitas, carregando, falhou, atualizadoEm, recarregar } = useVisitas()
  const [termo, setTermo] = useState('')
  const [status, setStatus] = useState<StatusHistorico>('todos')

  const visiveis = useMemo(
    () => filtrarVisitas(visitas, termo, status),
    [visitas, termo, status],
  )

  const totais = useMemo(
    () => ({
      todos: visitas.length,
      entregues: visitas.filter((visita) => visita.status === 'entregue').length,
      rascunhos: visitas.filter((visita) => visita.status === 'rascunho').length,
    }),
    [visitas],
  )

  async function copiarLink(visita: VisitaHistorico) {
    await executarOtimista({
      aplicar: () => undefined,
      executar: async () => {
        await navigator.clipboard.writeText(`${window.location.origin}/o/${visita.token}`)
      },
      aoSucesso: () => avisar(t('historicoCopiado')),
      aoErro: () => avisar(t('historicoErroCopiar'), 'erro'),
    })
  }

  const formatoData = new Intl.DateTimeFormat(LOCAIS[preferencias.idioma], {
    dateStyle: 'medium',
  })
  const formatoHora = new Intl.DateTimeFormat(LOCAIS[preferencias.idioma], {
    timeStyle: 'short',
  })
  const formatoNumeros = new Intl.NumberFormat(LOCAIS[preferencias.idioma])

  return (
    <main className="history-page">
      <header className="history-page-header">
        <div>
          <p className="eyebrow">{t('homeEyebrow')}</p>
          <h1>{t('historicoTitulo')}</h1>
          <p className="history-page-subtitle">{t('historicoSubtitulo')}</p>
        </div>
        <Link href="/visitas/nova" className="btn btn-primary history-new-button">
          <span aria-hidden="true">＋</span>
          {t('homeAcao')}
        </Link>
      </header>

      <section className="history-metrics" aria-label={t('historicoTitulo')} aria-busy={carregando}>
        {carregando ? (
          [0, 1, 2].map((item) => (
            <article className="history-metric" key={item}>
              <Skeleton linhas={2} />
            </article>
          ))
        ) : falhou ? (
          <article className="history-metric history-metric-error">
            <span>{t('historicoErro')}</span>
          </article>
        ) : (
          <>
            <article className="history-metric">
              <span>{t('historicoColCliente')}</span>
              <strong>{formatoNumeros.format(totais.todos)}</strong>
            </article>
            <article className="history-metric">
              <span>{t('historicoEntregue')}</span>
              <strong>{formatoNumeros.format(totais.entregues)}</strong>
            </article>
            <article className="history-metric">
              <span>{t('historicoRascunho')}</span>
              <strong>{formatoNumeros.format(totais.rascunhos)}</strong>
            </article>
          </>
        )}
      </section>

      <section className="history-workspace" aria-label={t('historicoBusca')}>
        <div className="history-toolbar">
          <label className="history-search">
            <span className="history-search-icon" aria-hidden="true">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 5 5" />
              </svg>
            </span>
            <span className="sr-only">{t('historicoBusca')}</span>
            <input
              id="busca-historico"
              type="search"
              value={termo}
              placeholder={t('historicoBuscaPlaceholder')}
              onChange={(evento) => setTermo(evento.target.value)}
            />
          </label>

          <div className="history-filters" role="group" aria-label={t('historicoFiltro')}>
            {FILTROS.map((filtro) => (
              <button
                key={filtro}
                type="button"
                aria-pressed={status === filtro}
                onClick={() => setStatus(filtro)}
                className={status === filtro ? 'history-filter is-active' : 'history-filter'}
              >
                {filtro === 'todos' ? t('historicoTodos') : rotuloStatus(filtro, t)}
              </button>
            ))}
          </div>
        </div>

        {carregando ? (
          <div className="history-loading">
            <Skeleton linhas={6} label={t('carregando')} />
          </div>
        ) : falhou ? (
          <div className="history-state" role="alert">
            <p>{t('historicoErro')}</p>
            <button type="button" className="btn btn-primary" onClick={recarregar}>
              {t('historicoTentar')}
            </button>
          </div>
        ) : visiveis.length === 0 ? (
          <div className="history-state">
            <span className="history-empty-icon"><IconeRelatorio /></span>
            <h2>{t('historicoVazio')}</h2>
          </div>
        ) : (
          <>
            <div className="history-results-line">
              <p>{t('historicoResultados', { n: formatoNumeros.format(visiveis.length) })}</p>
              {atualizadoEm && (
                <p aria-live="polite">
                  {t('histAtualizado', { hora: formatoHora.format(atualizadoEm) })}
                </p>
              )}
            </div>

            <div className="history-table-scroll">
              <table className="history-table">
                <thead>
                  <tr>
                    <th scope="col">{t('historicoColCliente')}</th>
                    <th scope="col">{t('historicoColData')}</th>
                    <th scope="col">{t('historicoColStatus')}</th>
                    <th scope="col">{t('historicoColAcoes')}</th>
                  </tr>
                </thead>
                <tbody>
                  {visiveis.map((visita) => {
                    const cliente = textoCampo(visita.dados?.cliente) || t('historicoSemCliente')
                    const tipo = textoCampo(visita.dados?.tipo)
                    const data = new Date(visita.capturadoEm)
                    const dataValida = !Number.isNaN(data.getTime())

                    return (
                      <tr key={visita.id}>
                        <td>
                          <div className="history-client-cell">
                            <span className="history-client-icon"><IconeRelatorio /></span>
                            <span className="history-client-copy">
                              <strong>{cliente}</strong>
                              {tipo && <small>{tipo}</small>}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className="history-date">
                            {dataValida ? formatoData.format(data) : t('historicoSemData')}
                          </span>
                          {dataValida && <small className="history-date-time">{formatoHora.format(data)}</small>}
                        </td>
                        <td>
                          <span className={classeStatus(visita.status)}>
                            <span aria-hidden="true" />
                            {rotuloStatus(visita.status, t)}
                          </span>
                        </td>
                        <td>
                          <div className="history-actions">
                            <a href={`/o/${visita.token}`} target="_blank" rel="noreferrer" className="history-action-link">
                              <IconeAcao tipo="abrir" />
                              <span>{t('historicoAbrir')}</span>
                            </a>
                            <a href={`/api/v1/visitas/${visita.id}/pdf`} className="history-action-link">
                              <IconeAcao tipo="pdf" />
                              <span>{t('historicoBaixar')}</span>
                            </a>
                            <button type="button" onClick={() => void copiarLink(visita)} className="history-action-link">
                              <IconeAcao tipo="copiar" />
                              <span>{t('historicoCopiar')}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </main>
  )
}
