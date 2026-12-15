'use client'

import { useState } from 'react'

export type DiaAtividade = { rotulo: string; visitas: number; assinaturas: number }

const PERIODOS = [7, 14, 30] as const
type Periodo = (typeof PERIODOS)[number]

function normalizarPeriodo(valor: number): Periodo {
  return valor === 7 || valor === 30 ? valor : 14
}

/**
 * Gráfico de atividade com troca de período 100% no cliente: os 30 dias já
 * vêm do servidor, então trocar 7d/14d/30d não recarrega a página nem o banco.
 */
export default function AtividadeChart({
  serie,
  periodoInicial,
}: {
  serie: DiaAtividade[]
  periodoInicial: number
}) {
  const [dias, setDias] = useState<Periodo>(() => normalizarPeriodo(periodoInicial))
  const visiveis = serie.slice(-dias)
  const maximo = Math.max(
    1,
    ...visiveis.map((dia) => Math.max(dia.visitas, dia.assinaturas)),
  )
  const temAtividade = visiveis.some((dia) => dia.visitas > 0 || dia.assinaturas > 0)

  function trocar(periodo: Periodo) {
    setDias(periodo)
    try {
      const url = new URL(window.location.href)
      if (periodo === 14) url.searchParams.delete('periodo')
      else url.searchParams.set('periodo', String(periodo))
      window.history.replaceState(window.history.state, '', url)
    } catch {
      // A troca visual do período não depende da URL.
    }
  }

  return (
    <section className="admin-card">
      <header>
        <div>
          <h2>Atividade nos últimos {dias} dias</h2>
          <span>Visitas e assinaturas por dia</span>
        </div>
        <div className="admin-periodo" role="group" aria-label="Período do gráfico">
          {PERIODOS.map((periodo) => (
            <button
              key={periodo}
              type="button"
              className={dias === periodo ? 'is-active' : undefined}
              aria-pressed={dias === periodo}
              onClick={() => trocar(periodo)}
            >
              {periodo}d
            </button>
          ))}
        </div>
      </header>
      {temAtividade ? (
        <>
          <div
            className="admin-chart"
            style={{ gridTemplateColumns: `repeat(${dias}, minmax(0, 1fr))` }}
            role="img"
            aria-label={`Visitas e assinaturas por dia nos últimos ${dias} dias`}
          >
            {visiveis.map((dia, indice) => (
              <div
                className="admin-chart-col"
                key={`${dia.rotulo}-${indice}`}
                title={`${dia.rotulo}: ${dia.visitas} visita(s), ${dia.assinaturas} assinatura(s)`}
              >
                <div className="admin-chart-bars">
                  <span
                    className="admin-chart-bar is-visita"
                    style={{ height: `${Math.max(2, (dia.visitas / maximo) * 100)}%` }}
                  />
                  <span
                    className="admin-chart-bar is-assinatura"
                    style={{ height: `${Math.max(2, (dia.assinaturas / maximo) * 100)}%` }}
                  />
                </div>
                {(dias <= 14 || indice % 3 === 0 || indice === visiveis.length - 1) && (
                  <small>{dia.rotulo}</small>
                )}
              </div>
            ))}
          </div>
          <div className="admin-chart-legend">
            <span><i className="is-visita" /> Visitas</span>
            <span><i className="is-assinatura" /> Assinaturas</span>
          </div>
        </>
      ) : (
        <p className="admin-vazio">Ainda não há atividade nos últimos {dias} dias.</p>
      )}
    </section>
  )
}
