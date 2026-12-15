'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'

import Icon from '@/components/Icon'

type Modelo = {
  id: string
  nome: string
  campos: Array<Record<string, unknown>>
}

export default function ModelosLista() {
  const [modelos, setModelos] = useState<Modelo[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    setErro(null)
    try {
      const resposta = await fetch('/api/v1/modelos', { cache: 'no-store' })
      const corpo = (await resposta.json().catch(() => ({}))) as {
        modelos?: Modelo[]
        erro?: string
      }
      if (!resposta.ok) throw new Error(corpo.erro ?? 'Não foi possível carregar os modelos.')
      setModelos(Array.isArray(corpo.modelos) ? corpo.modelos : [])
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível carregar os modelos.')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const totalCampos = useMemo(
    () =>
      modelos.reduce(
        (soma, modelo) =>
          soma + (Array.isArray(modelo.campos) ? modelo.campos.filter((campo) => campo.tipo !== 'secao').length : 0),
        0,
      ),
    [modelos],
  )

  return (
    <main className="product-page">
      <header className="product-page-header">
        <div>
          <p className="product-eyebrow">Biblioteca de estrutura</p>
          <h1>Modelos de laudo</h1>
          <p>Padronize documentos com campos reutilizáveis salvos na sua organização.</p>
        </div>
        <div className="product-actions">
          <Link href="/modelos/novo" className="product-button product-button-primary">
            <Icon name="plus" size={16} /> Criar modelo
          </Link>
        </div>
      </header>

      {erro && (
        <p className="product-disabled-note" role="alert">
          {erro}{' '}
          <button type="button" className="product-button" onClick={() => void carregar()}>
            Tentar novamente
          </button>
        </p>
      )}

      {carregando ? (
        <section className="product-card" aria-busy="true"><p>Carregando modelos…</p></section>
      ) : (
        <>
          <section className="product-stats" aria-label="Resumo dos modelos">
            <div className="product-stat"><strong>{String(modelos.length).padStart(2, '0')}</strong><span>Modelos salvos</span></div>
            <div className="product-stat"><strong>{totalCampos}</strong><span>Campos configurados</span></div>
          </section>

          {modelos.length === 0 ? (
            <section className="product-card">
              <p className="product-help">Nenhum modelo cadastrado ainda.</p>
              <div className="product-actions" style={{ marginTop: 12 }}>
                <Link href="/modelos/novo" className="product-button product-button-primary">
                  <Icon name="plus" size={16} /> Criar o primeiro modelo
                </Link>
              </div>
            </section>
          ) : (
            <section className="product-list" aria-label="Modelos de laudo">
              {modelos.map((modelo) => {
                const campos = Array.isArray(modelo.campos) ? modelo.campos : []
                const rotulos = campos
                  .map((campo) => (typeof campo.rotulo === 'string' ? campo.rotulo : typeof campo.label === 'string' ? campo.label : ''))
                  .filter(Boolean)
                return (
                  <article className="product-report-row" key={modelo.id}>
                    <div className="product-report-main">
                      <span className="product-report-icon"><Icon name="blocks" size={19} /></span>
                      <div>
                        <h2>{modelo.nome}</h2>
                        <p>{campos.length} campo(s){rotulos.length > 0 ? ` · ${rotulos.slice(0, 3).join(', ')}${rotulos.length > 3 ? '…' : ''}` : ''}</p>
                        <div className="product-report-meta"><span>{modelo.id.slice(0, 8)}</span></div>
                      </div>
                    </div>
                    <Link className="product-button" href="/modelos/novo">
                      Novo modelo <Icon name="arrow-right" size={14} />
                    </Link>
                  </article>
                )
              })}
            </section>
          )}
        </>
      )}
    </main>
  )
}
